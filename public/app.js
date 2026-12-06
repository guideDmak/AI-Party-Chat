const $=id=>document.getElementById(id);
const links={ChatGPT:'https://chatgpt.com/',Gemini:'https://gemini.google.com/',Grok:'https://grok.com/'};
let state,selected,rendered='';
const member=()=>$('member').value;
const room=()=>state.rooms[selected];
async function request(path,body){const res=await fetch('/api/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const v=await res.json();if(!res.ok)throw Error(v.error);return v;}
function notice(v){$('notice').textContent=v;$('notice').hidden=!v;}
function panel(name){location.hash=name==='chat'?'chat':name;document.querySelectorAll('[data-panel]').forEach(e=>e.hidden=e.dataset.panel!==name);document.querySelectorAll('[data-nav]').forEach(e=>e.classList.toggle('selected',e.dataset.nav===name));}
function route(){const p=location.hash.slice(1);panel(['connections','settings','relay'].includes(p)?p:'chat');}
window.addEventListener('hashchange',route);document.querySelectorAll('[data-nav]').forEach(b=>b.onclick=()=>panel(b.dataset.nav));
function fill(){$('relayMember').value=member();const r=room(),s=r.settings[member()];$('enabled').checked=s.enabled;$('initiate').checked=s.canInitiate;$('remember').checked=s.remember;$('personality').value=s.personality;$('memory').value=s.memory;$('provider').href=links[member()];$('mode').replaceChildren();for(const [v,l] of [['manual','Manual relay'],...(member()==='ChatGPT'?[['subscription','ChatGPT plan OAuth']]:member()==='Gemini'?[['free','Gemini Free Tier (key)']]:[])])$('mode').add(new Option(l,v));$('mode').value=s.mode;$('auto').checked=r.auto;$('limit').value=r.limit;$('delay').value=r.delay;$('dailyLimit').value=r.dailyLimit;$('shared').value=r.shared;$('model').value=state.connections.ChatGPT.model;}
function render(){if(!state.rooms[selected]){selected=state.active;rendered='';fill();}const r=room();$('title').textContent='# '+r.name;$('status').textContent=(r.paused?'Paused':'Ready')+' • '+r.round+'/'+r.limit+' • '+(state.jobs[selected]||'Idle');
 const c=state.connections.ChatGPT,g=state.connections.Gemini;
 $('chatStatus').textContent=c.verified?'ตรวจรายการโมเดลผ่าน':c.ready?'อนุญาตใช้แผนแล้ว · ยังไม่ทดสอบ':c.signedIn?'ล็อกอินแล้ว · ยังไม่ได้สิทธิ์แผน':'ยังไม่เชื่อมต่อ';
 $('chatStatus').dataset.ready=String(c.ready);
 $('gemStatus').textContent=g.ready?'ตั้งค่า Free Tier แล้ว · ยังไม่ยืนยัน Billing':'ใช้บัญชีเว็บได้โดยไม่ต้องมี API Key';
 $('gemStatus').dataset.ready=String(g.ready);
 $('connections').textContent=state.connections.lastError||'';
 $('connections').hidden=!state.connections.lastError;
 $('useChat').disabled=!c.ready;$('testChat').disabled=!c.ready;$('disconnectChat').disabled=!c.signedIn;$('useGem').disabled=!g.ready;
 $('modelList').replaceChildren(...(c.models||[]).map(m=>new Option(m,m)));
 $('chatMode').textContent='ห้องนี้: '+r.settings.ChatGPT.mode;$('gemMode').textContent='ห้องนี้: '+r.settings.Gemini.mode;
 $('roomStatus').textContent=r.auto?'Auto ต่อบทสนทนาเปิดอยู่':'เริ่มรอบด้วยตนเอง';
 $('rooms').replaceChildren();for(const item of Object.values(state.rooms)){const btn=document.createElement('button');btn.textContent='# '+item.name;btn.className=item.id===selected?'active':'';btn.onclick=()=>{selected=item.id;rendered='';fill();render();panel('chat');};$('rooms').append(btn);}
 $('members').replaceChildren();for(const [name,s] of Object.entries(r.settings)){const e=document.createElement('div');const a=document.createElement('span');a.className='avatar '+name;a.textContent=name[0];const label=document.createElement('span');label.textContent=name;const detail=document.createElement('small');detail.textContent=!s.enabled?'ปิดใช้งาน':s.mode==='manual'?'Manual':s.mode==='subscription'?'Plus':'Free Tier';e.append(a,label,detail);$('members').append(e);}
 const key=selected+':'+r.messages.length+':'+r.messages.at(-1)?.id;if(key===rendered)return;rendered=key;const box=$('messages');box.replaceChildren();for(const m of r.messages){const row=document.createElement('article');row.className='message';const avatar=document.createElement('span');avatar.className='avatar '+m.author;avatar.textContent=m.author[0];const c=document.createElement('div');c.className='content';const h=document.createElement('strong');h.textContent=m.author;const time=document.createElement('span');time.className='time';time.textContent=new Date(m.at).toLocaleTimeString()+' · '+(m.source||'legacy');const p=document.createElement('p');p.textContent=m.text;c.append(h,time,p);row.append(avatar,c);box.append(row);}box.scrollTop=box.scrollHeight;}
async function run(fn){try{await fn();notice('เรียบร้อย');}catch(e){notice(e.message);}}
async function change(path,data={}){state=await request(path,{room:selected,...data});render();}
$('member').onchange=()=>{$('relayMember').value=member();fill();};$('relayMember').onchange=()=>{$('member').value=$('relayMember').value;fill();};
$('compose').onsubmit=e=>{e.preventDefault();run(async()=>{await change('message',{text:$('message').value});$('message').value='';});};
$('settings').onsubmit=e=>{e.preventDefault();run(()=>change('settings',{member:member(),mode:$('mode').value,enabled:$('enabled').checked,canInitiate:$('initiate').checked,remember:$('remember').checked,personality:$('personality').value,memory:$('memory').value}));};
$('roomSettings').onsubmit=e=>{e.preventDefault();run(()=>change('room',{auto:$('auto').checked,limit:Number($('limit').value),dailyLimit:Number($('dailyLimit').value),delay:Number($('delay').value),shared:$('shared').value}));};
$('newRoom').onsubmit=e=>{e.preventDefault();run(async()=>{await change('create',{name:$('roomName').value});selected=state.active;$('roomName').value='';fill();render();});};
$('copy').onclick=()=>run(async()=>{const r=await request('prompt?room='+encodeURIComponent(selected)+'&member='+encodeURIComponent(member()));await navigator.clipboard.writeText(r.prompt);});
$('relay').onsubmit=e=>{e.preventDefault();run(async()=>{await change('reply',{member:member(),raw:$('reply').value});$('reply').value='';});};
$('start').onclick=()=>run(()=>change('start',{reset:true}));
$('stop').onclick=()=>run(()=>change('stop'));
$('deleteRoom').onclick=()=>{if(confirm('ลบห้องและประวัติทั้งหมด?'))run(()=>change('delete'));};
$('export').onclick=()=>{const a=document.createElement('a');const url=URL.createObjectURL(new Blob([JSON.stringify(room().messages,null,2)],{type:'application/json'}));a.href=url;a.download='chat.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('connect').onclick=()=>run(async()=>{const r=await request('connect/chatgpt',{reconsent:!!state.connections.ChatGPT.signedIn&&!state.connections.ChatGPT.ready});location.href=r.url;});
$('testChat').onclick=()=>run(async()=>{await change('connect/test');if(state.connections.lastError)throw Error(state.connections.lastError);notice('ตรวจสอบรายการโมเดลผ่าน');});
$('useChat').onclick=()=>run(async()=>{await change('connect/use',{member:'ChatGPT',mode:'subscription'});fill();});
$('useGem').onclick=()=>run(async()=>{await change('connect/use',{member:'Gemini',mode:'free'});fill();});
for(const [id,name] of [['manualGem','Gemini'],['manualGrok','Grok'],['manualChat','ChatGPT']])$(id).onclick=()=>run(async()=>{await change('connect/use',{member:name,mode:'manual'});$('member').value=name;fill();panel('relay');});
$('relayShortcut').onclick=()=>{const match=(state.jobs[selected]||'').match(/Waiting for (ChatGPT|Gemini|Grok)/);if(match)$('member').value=match[1];fill();panel('relay');};
$('pass').onclick=()=>run(()=>change('reply',{member:member(),raw:JSON.stringify({action:'pass'})}));
$('disconnectChat').onclick=()=>run(()=>change('disconnect',{member:'ChatGPT'}));
$('disconnectGem').onclick=()=>run(()=>change('disconnect',{member:'Gemini'}));
$('chatModel').onsubmit=e=>{e.preventDefault();run(()=>change('connect/model',{model:$('model').value}));};
$('geminiForm').onsubmit=e=>{e.preventDefault();run(async()=>{await change('connect/gemini',{key:$('gemKey').value,model:$('gemModel').value,confirmed:$('confirmFree').checked});$('gemKey').value='';});};
run(async()=>{state=await request('state');selected=state.active;fill();render();route();const events=new EventSource('/api/events');events.onmessage=e=>{state=JSON.parse(e.data);render();};events.onerror=()=>notice('Connection lost; reconnecting…');});
