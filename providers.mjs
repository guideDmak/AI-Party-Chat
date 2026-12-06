import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {createRemoteJWKSet,jwtVerify} from 'jose';
const auth='https://auth.openai.com',resource='https://api.openai.com/v1',scope='openid profile email offline_access resource.invoke chatgpt.tokens.use.direct';
const jwks=createRemoteJWKSet(new URL(auth+'/.well-known/jwks.json'));
const tokenUrl=auth+'/api/accounts/oauth/token';
const rnd=()=>randomBytes(32).toString('base64url');
export class Providers{
 constructor(dir,port){this.dir=dir;this.redirect='http://127.0.0.1:'+port+'/auth/callback';this.pending=null;this.account=null;this.gemini=null;this.model='gpt-6.2-sol';this.lastError='';this.verified=false;this.models=[];}
 async read(name){try{return JSON.parse(await readFile(new URL(name,this.dir),'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
 async write(name,obj){const tmp=new URL(name+'.tmp',this.dir);await writeFile(tmp,JSON.stringify(obj),{mode:0o600});await rename(tmp,new URL(name,this.dir));}
 async init(){let host=await this.read('host.json');if(!host){host={id:'urn:uuid:'+randomUUID()};await this.write('host.json',host);}this.host=host.id;this.account=await this.read('chatgpt.json');this.gemini=await this.read('gemini.json');this.model=this.account?.model||this.model;}
 status(){return {ChatGPT:{ready:!!this.account?.scopes?.includes('chatgpt.tokens.use.direct'),signedIn:!!this.account,verified:this.verified,models:this.models,mode:'subscription',model:this.model},Gemini:{ready:!!this.gemini,mode:'free-tier opt-in',model:this.gemini?.model||''},Grok:{ready:false,mode:'manual only'},lastError:this.lastError};}
 begin(reconsent=false){
 this.lastError='';this.verified=false;
 const p={state:rnd(),nonce:rnd(),verifier:rnd(),expires:Date.now()+600000,client:this.account?.client_id||'dynamic_agent_client',subject:this.account?.subject};
 this.pending=p;
 const q=new URLSearchParams({client_id:p.client,ext_agent_host_id:this.host,response_type:'code',redirect_uri:this.redirect,scope,resource,state:p.state,nonce:p.nonce,code_challenge_method:'S256',code_challenge:createHash('sha256').update(p.verifier).digest('base64url')});
 if(p.client==='dynamic_agent_client')q.set('agent_name_hint','AI Party Chat');else if(reconsent)q.set('prompt','consent');
 return auth+'/api/accounts/authorize?'+q;
 }
 async exchange(params){const res=await fetch(tokenUrl,{method:'POST',body:new URLSearchParams(params),signal:AbortSignal.timeout(30000),redirect:'error'});if(!res.ok){const j=await res.json().catch(()=>({}));throw Error('OAuth exchange HTTP '+res.status+' '+(typeof j.error==='string'?j.error:''));}return res.json();}
 async callback(q){
 const p=this.pending;if(!p||p.state!==q.get('state')||Date.now()>p.expires)throw Error('Invalid or expired OAuth state');
 this.pending=null;if(q.has('error'))throw Error('Authorization declined');
 const returned=q.get('client_id'),client=p.client==='dynamic_agent_client'?returned:p.client;
 if(!client||client==='dynamic_agent_client'||(returned&&returned!==client)||!q.get('code'))throw Error('Invalid registration callback');
 const t=await this.exchange({grant_type:'authorization_code',client_id:client,code:q.get('code'),code_verifier:p.verifier,redirect_uri:this.redirect,resource});
 const {payload}=await jwtVerify(t.id_token,jwks,{issuer:auth,audience:client,requiredClaims:['exp','sub','nonce']});
 if(payload.nonce!==p.nonce||(p.subject&&p.subject!==payload.sub))throw Error('Account validation failed');
 const account={client_id:client,subject:payload.sub,access_token:t.access_token,refresh_token:t.refresh_token,scopes:(t.scope||'').split(/\s+/),expires:Date.now()+Number(t.expires_in||0)*1000,model:this.model};
 await this.write('chatgpt.json',account);this.account=account;this.verified=false;this.models=[];return account.scopes.includes('chatgpt.tokens.use.direct');
 }
 async disconnect(name){const file=name==='ChatGPT'?'chatgpt.json':'gemini.json';if(name==='ChatGPT'){this.account=null;this.pending=null;this.verified=false;this.models=[];this.lastError='';}else this.gemini=null;await unlink(new URL(file,this.dir)).catch(e=>{if(e.code!=='ENOENT')throw e;});}
 async setGemini(key,model,confirmed){if(confirmed!==true||typeof key!=='string'||!key.trim()||!/^gemini-[a-z0-9.-]+$/.test(model))throw Error('Confirm an unbilled Free Tier project and enter a model/key');const g={key:key.trim(),model};await this.write('gemini.json',g);this.gemini=g;}
 async setModel(model){if(!/^[a-zA-Z0-9._-]{1,100}$/.test(model))throw Error('Invalid model');this.model=model;if(this.account){this.account.model=model;await this.write('chatgpt.json',this.account);}}
 async access(){let a=this.account;if(!a?.scopes?.includes('chatgpt.tokens.use.direct'))throw Error('ChatGPT plan usage not authorized');
 if(a.expires<Date.now()+60000){if(!a.refresh_token)throw Error('Please reconnect ChatGPT');const t=await this.exchange({grant_type:'refresh_token',client_id:a.client_id,refresh_token:a.refresh_token,resource});a={...a,access_token:t.access_token,refresh_token:t.refresh_token||a.refresh_token,scopes:t.scope?t.scope.split(/\s+/):a.scopes,expires:Date.now()+Number(t.expires_in||0)*1000};await this.write('chatgpt.json',a);this.account=a;}
 if(!a.scopes.includes('chatgpt.tokens.use.direct'))throw Error('ChatGPT plan usage revoked');return a.access_token;
 }
 async testChatGPT(){
 this.verified=false;this.models=[];
 const token=await this.access();
 const res=await fetch(resource+'/models',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(30000),redirect:'error'});
 if(!res.ok)throw Error('Model list HTTP '+res.status+' (request '+(res.headers.get('x-request-id')||'unavailable')+')');
 const j=await res.json();this.models=(j.data||[]).map(m=>m.id).filter(x=>typeof x==='string').sort();
 this.verified=true;return this.models;
 }
 async generate(member,mode,prompt,signal){
 if(mode==='subscription'&&member==='ChatGPT'){
 const token=await this.access();const res=await fetch(resource+'/responses',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({model:this.model,input:[{role:'user',content:prompt}],store:false,stream:true}),signal,redirect:'error'});
 if(!res.ok)throw Error('ChatGPT HTTP '+res.status+'; stopped without paid fallback');
 return readResponseStream(res);
 }
 if(mode==='free'&&member==='Gemini'&&this.gemini){const g=this.gemini;const res=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(g.model)+':generateContent',{method:'POST',headers:{'x-goog-api-key':g.key,'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json'}}),signal,redirect:'error'});if(!res.ok)throw Error('Gemini HTTP '+res.status+'; stopped');const j=await res.json();return j.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('')||'';}
 throw Error('No automatic provider for '+member+'; use manual relay');
 }
}
export async function readResponseStream(res){
 let buffer='',text='',completed=false;
 const decoder=new TextDecoder();
 function event(block){const data=block.split('\n').filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trim()).join('\n');if(!data||data==='[DONE]')return;const e=JSON.parse(data);if(e.type==='response.output_text.delta')text+=e.delta;if(e.type==='response.completed')completed=true;if(['response.failed','response.incomplete','error'].includes(e.type))throw Error('ChatGPT response did not complete');if(text.length>64000)throw Error('Response too large');}
 for await(const chunk of res.body){buffer+=decoder.decode(chunk,{stream:true});buffer=buffer.replace(/\r\n/g,'\n');let idx;while((idx=buffer.indexOf('\n\n'))>=0){event(buffer.slice(0,idx));buffer=buffer.slice(idx+2);}if(buffer.length>1000000)throw Error('Stream too large');}
 buffer+=decoder.decode();if(buffer.trim())event(buffer);if(!completed)throw Error('Incomplete stream');return text;
}
