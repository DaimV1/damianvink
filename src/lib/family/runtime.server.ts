import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { emailOTP } from 'better-auth/plugins';
import { createHmac } from 'node:crypto';

export type Query = <T>(sql: string, params?: unknown[]) => Promise<T[]>;
export type Config = { origin: string; secret: string; adminEmail: string; secure: boolean };
export type Mailer = (email: string, otp: string) => Promise<void>;
export type RequestNotifier = (member: {id:string;email:string;name:string}) => Promise<void>;
type Member = { id: string; email: string; name: string; status: string; decided_at?: string };
const ASSETS = /^(?:index\.html|app\.js|data\.js|style\.css|experience\.js|mapdata\.js|artifacts\.js|museum\.js|onderzoek\.js|artifacts\/[a-zA-Z0-9-]+\.jpg)$/;
const PRIVATE_HEADERS = { 'Cache-Control':'private, no-store, max-age=0', 'Pragma':'no-cache', 'X-Robots-Tag':'noindex, nofollow, noarchive', 'Referrer-Policy':'no-referrer', 'X-Content-Type-Options':'nosniff', 'X-Frame-Options':'DENY' };
const json = (body: unknown, status=200) => Response.json(body,{status,headers:PRIVATE_HEADERS});
function wrapResponse(r: Response) { const h=new Headers(r.headers); for(const [k,v] of Object.entries(PRIVATE_HEADERS))h.set(k,v); return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h}); }
function isEmail(e:unknown):e is string { return typeof e==='string' && e.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
function safeRequest(req:Request, origin:string) { const site=req.headers.get('sec-fetch-site'); if(site && !['same-origin','none'].includes(site))return false; return req.method==='GET' || req.headers.get('origin')===origin; }
export function createFamilyRuntime(db: Query, database: BetterAuthOptions['database'], config:Config, send:Mailer, notify?:RequestNotifier) {
 const adminEmail=config.adminEmail.toLowerCase();
 const digest=(v:string)=>createHmac('sha256',config.secret).update(v).digest('hex');
 const auth=betterAuth({database,baseURL:config.origin,basePath:'/api/family-auth',secret:config.secret,trustedOrigins:[config.origin],
   advanced:{cookiePrefix:'family-portal',useSecureCookies:config.secure,defaultCookieAttributes:{httpOnly:true,secure:config.secure,sameSite:'lax',path:'/'}},
   emailAndPassword:{enabled:true,requireEmailVerification:true,minPasswordLength:12,maxPasswordLength:128,revokeSessionsOnPasswordReset:true},
   session:{expiresIn:60*60*24*7,updateAge:60*60*24,cookieCache:{enabled:false}},
   rateLimit:{enabled:true,window:60,max:30,customRules:{'/sign-in/email':{window:60,max:8}}},
   plugins:[emailOTP({otpLength:8,expiresIn:300,allowedAttempts:3,storeOTP:{hash:async otp=>digest('otp:'+otp)},rateLimit:{window:60,max:6},
     sendVerificationOTP:async ({email,otp,type})=>{if(type!=='sign-in'&&type!=='forget-password')throw Error('Unsupported request');await send(email,otp);}})]});
 async function count(key:string,max:number,windowSeconds:number) {
   const bucket=Math.floor(Date.now()/1000/windowSeconds);
   const r=await db<{count:number}>(`INSERT INTO family_rate(key,bucket,count) VALUES ($1,$2,1) ON CONFLICT(key) DO UPDATE SET bucket=EXCLUDED.bucket,count=CASE WHEN family_rate.bucket=EXCLUDED.bucket THEN family_rate.count+1 ELSE 1 END RETURNING count`,[digest(key),bucket]);
   return Number(r[0]?.count)<=max;
 }
 async function actor(req:Request) {
   const s=await auth.api.getSession({headers:req.headers,query:{disableCookieCache:true}});
   if(!s?.user?.emailVerified)return null;
   const email=s.user.email.toLowerCase();
   const admin=email===adminEmail;
   const rows=admin?[]:await db<{status:string}>(`SELECT status FROM family_access WHERE user_id=$1 AND email=$2`,[s.user.id,email]);
   const pass=await db<{has_password:boolean}>(`SELECT EXISTS(SELECT 1 FROM "account" WHERE "userId"=$1 AND "providerId"='credential' AND password IS NOT NULL) AS has_password`,[s.user.id]);
   return {id:s.user.id,email,admin,status:admin?'approved':rows[0]?.status??'pending',hasPassword:pass[0]?.has_password===true};
 }
 async function authHandler(req:Request) {
   if(!safeRequest(req,config.origin))return json({error:'Verboden'},403);
   const p=new URL(req.url).pathname;
   if(req.method!=='POST' || !['/api/family-auth/email-otp/send-verification-otp','/api/family-auth/sign-in/email-otp','/api/family-auth/sign-in/email','/api/family-auth/email-otp/request-password-reset','/api/family-auth/email-otp/reset-password','/api/family-auth/sign-out'].includes(p))return json({error:'Niet gevonden'},404);
   if(p.endsWith('/sign-out'))return wrapResponse(await auth.handler(req));
   if(!req.headers.get('content-type')?.includes('application/json'))return json({error:'Ongeldig verzoek'},400);
   const raw=await req.text(); if(raw.length>1500)return json({error:'Ongeldig verzoek'},400);
   let b:Record<string,unknown>;try{b=JSON.parse(raw);if(!b||typeof b!=='object'||Array.isArray(b))throw Error();}catch{return json({error:'Ongeldig verzoek'},400);}
   if(!isEmail(b.email))return json({error:'Ongeldig e-mailadres'},400);
   const email=b.email.trim().toLowerCase();
   const sendOtp=p.endsWith('/send-verification-otp'),requestReset=p.endsWith('/request-password-reset'),sendOnly=sendOtp||requestReset,passwordLogin=p.endsWith('/sign-in/email'),resetPassword=p.endsWith('/reset-password');
   const allowed=sendOnly?await count('send:'+email,3,900)&&await count('send-global',60,900):passwordLogin?await count('password:'+email,8,900):await count('verify:'+email,12,900);
   if(!allowed)return json({error:'Te veel pogingen, probeer het later opnieuw.'},429);
   if(!sendOnly&&!passwordLogin&&(typeof b.otp!=='string'||!/^\d{8}$/.test(b.otp)))return json({error:'Ongeldige code'},400);
   if((passwordLogin||resetPassword)&&(typeof b.password!=='string'||b.password.length>128||b.password.length<(resetPassword?12:1)))return json({error:resetPassword?'Kies een wachtwoord van minimaal 12 tekens.':'Ongeldige inloggegevens.'},400);
   const clean=sendOtp?{email,type:'sign-in'}:requestReset?{email}:passwordLogin?{email,password:b.password}:resetPassword?{email,otp:b.otp,password:b.password}:{email,otp:b.otp,name:typeof b.name==='string'?b.name.slice(0,100):''};
   const h=new Headers(req.headers); h.delete('content-length');
   const r=await auth.handler(new Request(req.url,{method:'POST',headers:h,body:JSON.stringify(clean)}));
   // Notify the owner only after genuine email verification, once per pending account.
   if(r.ok&&!sendOnly&&notify) {
     try {
       const body=await r.clone().json() as {user?:{id:string;email:string;name:string;emailVerified:boolean}};
       const u=body.user;
       if(u?.emailVerified&&u.email.toLowerCase()!==adminEmail) {
         const claim=await db<{user_id:string}>(`INSERT INTO family_request_notification(user_id) SELECT id FROM "user" WHERE id=$1 AND "emailVerified"=true AND NOT EXISTS(SELECT 1 FROM family_access WHERE user_id=$1) ON CONFLICT(user_id) DO UPDATE SET claim_at=now() WHERE family_request_notification.sent_at IS NULL AND family_request_notification.claim_at < now() - interval '5 minutes' RETURNING user_id`,[u.id]);
         if(claim.length) {
           try{await notify({id:u.id,email:u.email,name:u.name});await db(`UPDATE family_request_notification SET sent_at=now() WHERE user_id=$1`,[u.id]);}
           catch{await db(`UPDATE family_request_notification SET claim_at=now()-interval '10 minutes' WHERE user_id=$1 AND sent_at IS NULL`,[u.id]);}
         }
       }
     } catch { /* A notification outage must not open the archive or interrupt login. */ }
   }
   // Only retain the session cookie: no bearer tokens or identifiers in the response.
   if(r.ok){const headers=new Headers(r.headers);for(const [k,v] of Object.entries(PRIVATE_HEADERS))headers.set(k,v);headers.delete('content-length');return new Response(JSON.stringify({ok:true}),{status:200,headers});}
   return json({error:sendOnly?'Versturen mislukt. Probeer het later opnieuw.':passwordLogin?'E-mailadres of wachtwoord onjuist.':'Ongeldige of verlopen code.'},r.status);
 }
 async function handler(req:Request) {
   if(!safeRequest(req,config.origin))return json({error:'Verboden'},403);
   const path=new URL(req.url).pathname.replace(/^\/api\/family\//,'');
   const user=await actor(req);
   if(path==='me'&&req.method==='GET')return json(user?{email:user.email,admin:user.admin,status:user.status,hasPassword:user.hasPassword}:{status:'signed-out'});
   if(!user)return json({error:'Inloggen vereist'},401);
   if(path==='password'&&req.method==='POST'){
     if(user.hasPassword)return json({error:'Je hebt al een wachtwoord. Gebruik wachtwoord vergeten om het te wijzigen.'},409);
     if(!await count('set-password:'+user.id,3,900))return json({error:'Te veel pogingen.'},429);
     const raw=await req.text();if(raw.length>1500)return json({error:'Ongeldige invoer'},400);
     let b:{password?:unknown};try{b=JSON.parse(raw);}catch{return json({error:'Ongeldige invoer'},400);}
     if(!b||typeof b.password!=='string'||b.password.length<12||b.password.length>128)return json({error:'Kies een wachtwoord van 12 tot 128 tekens.'},400);
     try { await auth.api.setPassword({headers:req.headers,body:{newPassword:b.password}});return json({ok:true}); }
     catch {return json({error:'Wachtwoord instellen mislukt. Log zo nodig opnieuw in met een code.'},400);}
   }
   if(path.startsWith('admin/')) {
     if(!user.admin)return json({error:'Alleen beheerder'},403);
     if(path==='admin/members'&&req.method==='GET'){
       const members=await db<Member>(`SELECT u.id,u.email,u.name,COALESCE(a.status,'pending') status,a.decided_at FROM "user" u LEFT JOIN family_access a ON a.user_id=u.id AND a.email=u.email WHERE u."emailVerified"=true AND lower(u.email)<>$1 ORDER BY CASE WHEN a.status IS NULL THEN 0 ELSE 1 END,u."createdAt" DESC LIMIT 1000`,[adminEmail]);return json({members});
     }
     if(path==='admin/decision'&&req.method==='POST'){
       const raw=await req.text();if(raw.length>1500)return json({error:'Ongeldig'},400);
       let b:{id?:unknown,status?:unknown};try{b=JSON.parse(raw);}catch{return json({error:'Ongeldig'},400);}
       if(!b||typeof b.id!=='string'||b.id.length>200||!['approved','rejected','revoked'].includes(String(b.status)))return json({error:'Ongeldig'},400);
       // Single atomic statement: update only verified member, record the decision; cannot edit the administrator.
       const rows=await db<{user_id:string}>(`WITH changed AS (INSERT INTO family_access(user_id,email,status,decided_by) SELECT id,lower(email),$2,$3 FROM "user" WHERE id=$1 AND "emailVerified"=true AND lower(email)<>$4 ON CONFLICT(user_id) DO UPDATE SET email=EXCLUDED.email,status=EXCLUDED.status,decided_by=EXCLUDED.decided_by,decided_at=now() RETURNING user_id,email,status,decided_by,decided_at) INSERT INTO family_access_audit(user_id,email,status,decided_by,decided_at) SELECT * FROM changed RETURNING user_id`,[b.id,b.status,user.id,adminEmail]);
       return rows.length?json({ok:true}):json({error:'Lid niet gevonden'},404);
     }
     return json({error:'Niet gevonden'},404);
   }
   if(user.status!=='approved')return json({error:'Wacht op goedkeuring'},403);
   if(req.method==='GET'&&path.startsWith('tree/')){
     const asset=path.slice(5); if(!ASSETS.test(asset))return json({error:'Niet gevonden'},404);
     const rows=await db<{content:Uint8Array,content_type:string}>(`SELECT a.content,a.content_type FROM family_asset a JOIN family_release r ON r.active_release=a.release WHERE a.path=$1`,[asset]);
     if(!rows.length)return json({error:'Bestand niet gevonden'},404);
     const headers={...PRIVATE_HEADERS,'Content-Type':rows[0].content_type,'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"};
     return new Response(new Uint8Array(rows[0].content),{headers});
   }
   return json({error:'Niet gevonden'},404);
 }
 return {auth,authHandler,handler};
}
