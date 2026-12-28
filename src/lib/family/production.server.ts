import { Pool } from 'pg';
import { createFamilyRuntime, type Query } from './runtime.server';
let runtime:ReturnType<typeof createFamilyRuntime>|undefined;
export function familyRuntime() {
 if(runtime)return runtime;
 // Never use the main site's dev user, PGLite fallback, or a public dataset.
 const dbURL=process.env.FAMILY_DATABASE_URL?.trim();
 const secret=process.env.FAMILY_AUTH_SECRET?.trim();
 const origin=process.env.FAMILY_ORIGIN?.trim();
 const adminEmail=process.env.FAMILY_ADMIN_EMAIL?.trim();
 const mailKey=(process.env.FAMILY_MAIL_API_KEY || process.env.FAMILY_RESEND_API_KEY)?.trim();
 const from=process.env.FAMILY_FROM_EMAIL?.trim();
 if(!dbURL||dbURL===process.env.DATABASE_URL||!secret||secret.length<32||!origin||!adminEmail||!mailKey||!from)return null;
 if(!/^https:\/\/(?:www\.)?damianvink\.nl$/.test(origin))return null;
 const pool=new Pool({connectionString:dbURL,max:3});
 const query:Query=async <T>(sql:string,params:unknown[]=[])=> (await pool.query(sql,params)).rows as T[];
 runtime=createFamilyRuntime(query,pool,{origin,secret,adminEmail,secure:true},async(email,otp)=>{
  const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${mailKey}`,'Content-Type':'application/json'},body:JSON.stringify({from,to:[email],subject:'Je inlogcode voor het familiearchief',text:`Je eenmalige code is ${otp}. Deze verloopt over 5 minuten. Deel deze code met niemand. Als je geen code hebt aangevraagd, kun je dit bericht negeren.`}),signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('E-mail niet verzonden');
 },async member=>{
  const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${mailKey}`,'Content-Type':'application/json','Idempotency-Key':`family-request/${member.id}`},body:JSON.stringify({from,to:[adminEmail],subject:'Nieuwe toegangsaanvraag familiearchief',text:`${member.name ? member.name+' ('+member.email+')' : member.email} heeft het e-mailadres geverifieerd en vraagt toegang tot het familiearchief. Log in op ${origin}/stamboom om de aanvraag goed te keuren of af te wijzen. Er is nog geen toegang verleend.`}),signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('Melding niet verzonden');
 });return runtime;
}
export async function serveFamily(req:Request,auth=false) {
 try { const r=familyRuntime();if(!r)return Response.json({status:'unavailable',error:'Het portaal is nog niet geactiveerd.'},{status:503,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}});return await (auth?r.authHandler(req):r.handler(req)); }
 catch { return Response.json({error:'Het portaal is tijdelijk niet beschikbaar.'},{status:503,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}}); }
}
