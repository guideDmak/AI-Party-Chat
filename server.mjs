import http from 'node:http';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {initialState, members, defaults, promptFor, parseReply, append} from './engine.mjs';
const port=Number(process.env.PORT||8787);
const data=new URL('./data/',import.meta.url), db=new URL('room.json',data);
await mkdir(data,{recursive:true,mode:0o700});
let state;
try{state=JSON.parse(await readFile(db,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;state=initialState();}
let queue=Promise.resolve();
async function save(next){const tmp=new URL('room.tmp',data);await writeFile(tmp,JSON.stringify(next,null,2),{mode:0o600});await rename(tmp,db);state=next;}
const mutate=fn=>{const task=queue.then(async()=>{const next=structuredClone(state);fn(next);await save(next);return next;});queue=task.catch(()=>{});return task;};
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
async function body(req){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>64000)throw new Error('Payload too large');}return JSON.parse(raw);}
const staticFiles={'/':'index.html','/app.js':'app.js','/style.css':'style.css'};
http.createServer(async(req,res)=>{
 try{
 const host=req.headers.host;
 if(!['localhost:'+port,'127.0.0.1:'+port].includes(host))return json(res,403,{error:'Local access only'});
 if(req.method==='POST'&&req.headers.origin!=='http://'+host)return json(res,403,{error:'Same-origin requests only'});
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 const url=new URL(req.url,'http://'+host);
 if(req.method==='GET'&&staticFiles[url.pathname]){
 const f=staticFiles[url.pathname];res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html; charset=utf-8');return res.end(await readFile(new URL('./public/'+f,import.meta.url)));
 }
 if(req.method==='GET'&&url.pathname==='/api/state')return json(res,200,state);
 if(req.method==='GET'&&url.pathname==='/api/prompt'){const member=url.searchParams.get('member');return json(res,200,{prompt:promptFor(state,member)});}
 if(req.method!=='POST')return json(res,404,{error:'Not found'});
 const b=await body(req);
 const next=await mutate(s=>{
 switch(url.pathname){
 case '/api/message':append(s,'You',b.text);break;
 case '/api/reply':{if(!members.includes(b.member))throw new Error('Unknown member');if(s.paused||!s.settings[b.member].enabled||s.round>=s.limit)throw new Error('Room unavailable');const r=parseReply(b.raw);if(r.action==='speak')append(s,b.member,r.text);else s.round++;break;}
 case '/api/settings':{if(!members.includes(b.member))throw new Error('Unknown member');const prev=s.settings[b.member];for(const k of ['enabled','canInitiate'])if(typeof b[k]==='boolean')prev[k]=b[k];for(const k of ['personality','memory'])if(typeof b[k]==='string'&&b[k].length<=8000)prev[k]=b[k];break;}
 case '/api/room':if(typeof b.paused==='boolean')s.paused=b.paused;if(Number.isInteger(b.limit)&&b.limit>=1&&b.limit<=30)s.limit=b.limit;if(b.resetRound===true)s.round=0;break;
 default:throw new Error('Unknown endpoint');
 }});
 return json(res,200,next);
 }catch(e){json(res,400,{error:e.message});}
}).listen(port,'127.0.0.1',()=>console.log('AI Party Chat: http://localhost:'+port));
