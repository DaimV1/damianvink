// Run only with a dedicated private FAMILY_DATABASE_URL after approval.
// This imports a verified source snapshot; no family data is committed to Git.
import {readFile,readdir} from 'node:fs/promises';import {resolve,join} from 'node:path';import {Pool} from 'pg';
const dir=process.argv[2];const release=process.argv[3];
if(!process.env.FAMILY_DATABASE_URL||!dir||!release||!/^[-a-zA-Z0-9._]+$/.test(release))throw Error('Requires FAMILY_DATABASE_URL, private dist path and verified release ID.');
if(process.env.DATABASE_URL&&process.env.DATABASE_URL===process.env.FAMILY_DATABASE_URL)throw Error('Use a dedicated family database, not the public app database.');
const root=resolve(dir);const files=['index.html','app.js','data.js','style.css','experience.js','mapdata.js','artifacts.js','museum.js'];
for(const f of await readdir(join(root,'artifacts')))if(/^[a-zA-Z0-9-]+\.jpg$/.test(f))files.push('artifacts/'+f);
const pool=new Pool({connectionString:process.env.FAMILY_DATABASE_URL});const c=await pool.connect();
try{await c.query('BEGIN');await c.query(await readFile(new URL('../migrations/family/0001_auth.sql',import.meta.url),'utf8'));await c.query(await readFile(new URL('../migrations/family/0002_family.sql',import.meta.url),'utf8'));await c.query(await readFile(new URL('../migrations/family/0003_notifications.sql',import.meta.url),'utf8'));
 for(const path of files){let data=await readFile(join(root,path));if(path==='index.html'){let html=data.toString('utf8');if(!html.includes('</body>'))throw Error('Invalid tree index');html=html.replace('</body>','<a style="position:fixed;right:10px;bottom:10px;z-index:10000;padding:8px;background:#fff;color:#203a2b;border:1px solid #879a83;border-radius:8px" href="/stamboom">Mijn toegang</a><script src="/family-portal/session.js"></script></body>');data=Buffer.from(html);}
 const mime=path.endsWith('.html')?'text/html; charset=utf-8':path.endsWith('.js')?'application/javascript; charset=utf-8':path.endsWith('.css')?'text/css; charset=utf-8':'image/jpeg';await c.query('INSERT INTO family_asset(release,path,content_type,content) VALUES ($1,$2,$3,$4) ON CONFLICT(release,path) DO UPDATE SET content=EXCLUDED.content,content_type=EXCLUDED.content_type',[release,path,mime,data]);}
 await c.query('INSERT INTO family_release(singleton,active_release) VALUES (true,$1) ON CONFLICT(singleton) DO UPDATE SET active_release=EXCLUDED.active_release,activated_at=now()',[release]);await c.query('COMMIT');console.log(`Activated ${release}: ${files.length} private files.`);
}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();await pool.end();}
