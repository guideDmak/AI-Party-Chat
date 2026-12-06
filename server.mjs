import http from 'node:http';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {initialState,migrate,makeRoom,members,promptFor,parseReply,append,canRun,choose,reserve,apply,daily} from './engine.mjs';
import {Providers} from './providers.mjs';
const port=Number(process.env.PORT||8787),dir=new URL('./data/',import.meta.url),db=new URL('room.json',dir);
await mkdir(dir,{recursive:true,mode:0o700});
let state;try{state=migrate(JSON.parse(await readFile(db,'utf8')));}catch(e){if(e.code!=='ENOENT')throw e;state=initialState();}
const providers=new Providers(dir,port);await providers.init();
const jobs=new Map(), statuses=new Map(), clients=new Set();
let queue=Promise.resolve();
const publicState=()=>({ ...state,connections:providers.status(),jobs:Object.fromEntries(statuses)});
function notify(){const msg='data: '+JSON.stringify(publicState())+'\n\n';for(const r of clients)r.write(msg);}
function mutate(fn){const task=queue.then(async()=>{const next=structuredClone(state);fn(next);const tmp=new URL('room.tmp',dir);await writeFile(tmp,JSON.stringify(next,null,2),{mode:0o600});await rename(tmp,db);state=next;notify();return publicState();});queue=task.catch(()=>{});return task;}
function stop(id){jobs.get(id)?.abort();jobs.delete(id);statuses.set(id,'Stopped');notify();}
function schedule(id){
 if(jobs.has(id))return;const controller=new AbortController();jobs.set(id,controller);
 (async()=>{try{
 while(!controller.signal.aborted){
 const room=state.rooms[id];if(!room||!canRun(structuredClone(room)))break;
 const member=choose(room),mode=room.settings[member].mode;
 if(mode==='manual'){statuses.set(id,'Waiting for '+member+' • Manual relay');return;}
 const revision=room.revision,prompt=promptFor(room,member);
 await mutate(s=>reserve(s.rooms[id]));
 statuses.set(id,member+' is thinking…');notify();
 const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(120000)]);
 const raw=await providers.generate(member,mode,prompt,signal);
 if(controller.signal.aborted)break;
 const reply=parseReply(raw);
 await mutate(s=>{const r=s.rooms[id];if(!r||r.revision!==revision||r.paused||controller.signal.aborted)throw Error('Turn interrupted');apply(r,member,reply,mode);});
 await new Promise(resolve=>{const timer=setTimeout(resolve,room.delay*1000);controller.signal.addEventListener('abort',()=>{clearTimeout(timer);resolve();},{once:true});});
 }
 statuses.set(id,'Round complete / paused / limit reached');
 }catch(e){if(!controller.signal.aborted)statuses.set(id,'Stopped: '+(e.message||'Provider error'));}finally{if(jobs.get(id)===controller){jobs.delete(id);notify();}}})();
}
function json(res,status,v){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(v));}
async function body(req){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>64000)throw Error('Payload too large');}return JSON.parse(raw);}
const staticFiles={'/':'index.html','/app.js':'app.js','/style.css':'style.css'};
const server=http.createServer(async(req,res)=>{
 try{
 const host=req.headers.host;if(!['localhost:'+port,'127.0.0.1:'+port].includes(host))return json(res,403,{error:'Local access only'});
 if(req.method==='POST'&&req.headers.origin!=='http://'+host)return json(res,403,{error:'Same-origin requests only'});
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 const url=new URL(req.url,'http://'+host),p=url.pathname;
 if(req.method==='GET'&&staticFiles[p]){const f=staticFiles[p];res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html; charset=utf-8');return res.end(await readFile(new URL('./public/'+f,import.meta.url)));}
 if(req.method==='GET'&&p==='/auth/callback'){try{const granted=await providers.callback(url.searchParams);providers.lastError=granted?'':'Signed in, but ChatGPT plan permission was not granted. Enable plan usage in Connections.';}catch(e){providers.lastError=e.message;console.error('ChatGPT sign-in:',e.message);}notify();res.writeHead(303,{Location:'/#connections'});return res.end();}
 if(req.method==='GET'&&p==='/api/state')return json(res,200,publicState());
 if(req.method==='GET'&&p==='/api/events'){res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache',Connection:'keep-alive'});clients.add(res);res.write('data: '+JSON.stringify(publicState())+'\n\n');req.on('close',()=>clients.delete(res));return;}
 if(req.method==='GET'&&p==='/api/prompt'){const r=state.rooms[url.searchParams.get('room')];if(!r)throw Error('Unknown room');return json(res,200,{prompt:promptFor(r,url.searchParams.get('member'))});}
 if(req.method!=='POST')return json(res,404,{error:'Not found'});
 const b=await body(req),id=b.room,room=state.rooms[id];
 if(p==='/api/connect/chatgpt')return json(res,200,{url:providers.begin(b.reconsent===true)});
 if(p==='/api/connect/test'){try{await providers.testChatGPT();providers.lastError='';}catch(e){providers.lastError=e.message;}notify();return json(res,200,publicState());}
 if(p==='/api/connect/use'){if(!room)throw Error('Unknown room');const name=b.member;if(!['ChatGPT','Gemini','Grok'].includes(name))throw Error('Unknown member');const mode=b.mode;if(mode!=='manual'&&!(name==='ChatGPT'&&mode==='subscription'&&providers.status().ChatGPT.ready)&&!(name==='Gemini'&&mode==='free'&&providers.status().Gemini.ready))throw Error('Connect this provider first');stop(id);return json(res,200,await mutate(s=>{s.rooms[id].settings[name].mode=mode;s.rooms[id].settings[name].enabled=true;}));}
 if(p==='/api/connect/gemini'){await providers.setGemini(b.key,b.model,b.confirmed);notify();return json(res,200,publicState());}
 if(p==='/api/connect/model'){await providers.setModel(b.model);notify();return json(res,200,publicState());}
 if(p==='/api/disconnect'){if(!['ChatGPT','Gemini'].includes(b.member))throw Error('Unknown provider');for(const key of jobs.keys())stop(key);await providers.disconnect(b.member);notify();return json(res,200,publicState());}
 if(p==='/api/create'){const name=String(b.name||'').trim().slice(0,60);if(!name)throw Error('Room name required');return json(res,200,await mutate(s=>{const r=makeRoom(name);s.rooms[r.id]=r;s.active=r.id;}));}
 if(!room)throw Error('Unknown room');
 if(['/api/message','/api/settings','/api/room','/api/stop','/api/delete'].includes(p))stop(id);
 if(p==='/api/stop')return json(res,200,await mutate(s=>{s.rooms[id].paused=true;}));
 if(p==='/api/start'){await mutate(s=>{const r=s.rooms[id];r.paused=false;if(b.reset===true){r.round=0;r.passes=0;}});schedule(id);return json(res,200,publicState());}
 if(p==='/api/reply'&&jobs.has(id))throw Error('Automatic turn in progress');
 const next=await mutate(s=>{const r=s.rooms[id];
 switch(p){
 case '/api/message':append(r,'You',b.text);r.paused=false;break;
 case '/api/reply':if(!members.includes(b.member)||!r.settings[b.member].enabled)throw Error('Invalid member');if(choose(r)!==b.member&&r.auto)throw Error('Relay the current member first');{const reply=parseReply(b.raw);reserve(r);apply(r,b.member,reply,'manual');}break;
 case '/api/settings':{if(!members.includes(b.member))throw Error('Unknown member');const a=r.settings[b.member];for(const k of ['enabled','canInitiate','remember'])if(typeof b[k]==='boolean')a[k]=b[k];for(const k of ['personality','memory'])if(typeof b[k]==='string'&&b[k].length<=8000)a[k]=b[k];if(b.mode==='manual'||(b.member==='ChatGPT'&&b.mode==='subscription')||(b.member==='Gemini'&&b.mode==='free'))a.mode=b.mode;break;}
 case '/api/room':for(const [k,min,max] of [['limit',1,30],['delay',1,60],['dailyLimit',1,200]])if(Number.isInteger(b[k])&&b[k]>=min&&b[k]<=max)r[k]=b[k];if(typeof b.auto==='boolean')r.auto=b.auto;if(typeof b.shared==='string'&&b.shared.length<=8000)r.shared=b.shared;if(b.reset===true){r.round=0;r.passes=0;}break;
 case '/api/select':s.active=id;break;
 case '/api/delete':if(Object.keys(s.rooms).length===1)throw Error('Keep at least one room');delete s.rooms[id];if(s.active===id)s.active=Object.keys(s.rooms)[0];break;
 default:throw Error('Unknown endpoint');
 }});
 if((p==='/api/message'||p==='/api/reply')&&state.rooms[id]?.auto)schedule(id);
 return json(res,200,next);
 }catch(e){json(res,400,{error:e.message});}
});
server.listen(port,'127.0.0.1',()=>console.log('AI Party Chat: http://127.0.0.1:'+port));
setInterval(()=>{for(const c of clients)c.write(': heartbeat\n\n');},15000).unref();
