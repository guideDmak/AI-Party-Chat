const $=id=>document.getElementById(id);
const links={ChatGPT:'https://chatgpt.com/',Gemini:'https://gemini.google.com/',Grok:'https://grok.com/'};
let state;
async function request(path,body){const res=await fetch('/api/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const result=await res.json();if(!res.ok)throw new Error(result.error);return result;}
const member=()=>$('member').value;
function notice(text){$('notice').textContent=text;}
function settings(){const s=state.settings[member()];$('enabled').checked=s.enabled;$('initiate').checked=s.canInitiate;$('personality').value=s.personality;$('memory').value=s.memory;$('provider').href=links[member()];$('limit').value=state.limit;}
function render(){const box=$('messages');box.replaceChildren();for(const m of state.messages){const row=document.createElement('article');row.className='message';const avatar=document.createElement('span');avatar.className='avatar '+m.author;avatar.textContent=m.author[0];const content=document.createElement('div');content.className='content';const title=document.createElement('strong');title.textContent=m.author;const time=document.createElement('span');time.className='time';time.textContent=new Date(m.at).toLocaleTimeString();const p=document.createElement('p');p.textContent=m.text;content.append(title,time,p);row.append(avatar,content);box.append(row);}box.scrollTop=box.scrollHeight;$('status').textContent=(state.paused?'Paused':'Ready')+' • '+state.round+'/'+state.limit+' • Manual relay';$('pause').textContent=state.paused?'เริ่มต่อ':'หยุด';$('members').replaceChildren();for(const [n,s] of Object.entries(state.settings)){const el=document.createElement('div');el.textContent=(s.enabled?'● ':'○ ')+n;$('members').append(el);}}
async function run(fn){try{await fn();notice('เรียบร้อย');}catch(e){notice(e.message);}}
async function change(path,data){state=await request(path,data);render();}
$('member').onchange=settings;
$('compose').onsubmit=e=>{e.preventDefault();run(async()=>{await change('message',{text:$('message').value});$('message').value='';});};
$('settings').onsubmit=e=>{e.preventDefault();run(()=>change('settings',{member:member(),enabled:$('enabled').checked,canInitiate:$('initiate').checked,personality:$('personality').value,memory:$('memory').value}));};
$('copy').onclick=()=>run(async()=>{const r=await request('prompt?member='+encodeURIComponent(member()));await navigator.clipboard.writeText(r.prompt);});
$('relay').onsubmit=e=>{e.preventDefault();run(async()=>{await change('reply',{member:member(),raw:$('reply').value});$('reply').value='';});};
$('pause').onclick=()=>run(()=>change('room',{paused:!state.paused}));
$('reset').onclick=()=>run(()=>change('room',{resetRound:true}));
$('saveLimit').onclick=()=>run(()=>change('room',{limit:Number($('limit').value)}));
run(async()=>{state=await request('state');render();settings();});
