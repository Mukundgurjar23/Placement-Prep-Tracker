/* Placement Prep Tracker: Claude-powered candidate coach.
   Reads tracker progress from pt1. It never writes to or changes candidate progress. */
(function(){
'use strict';
if(window.__placementMiniAI)return;window.__placementMiniAI=true;
const HISTORY='pt_mini_ai_history',MAX_HISTORY=16;
const $=s=>document.querySelector(s);
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function progressContext(){
 let d={};try{const raw=JSON.parse(localStorage.getItem('pt1')||'{}');if(raw&&typeof raw==='object'&&!Array.isArray(raw))d=raw}catch(e){}
 const mean=a=>{const v=a.filter(x=>x!=null&&Number.isFinite(x));return v.length?Math.round(v.reduce((x,y)=>x+y,0)/v.length):null};
 const num=v=>{if(v===''||v==null)return null;const n=Number(v);return Number.isFinite(n)?n:null};
 const configs=[
 {id:'apt',name:'Aptitude',score:e=>{const a=num(e.att),c=num(e.cor);return a!=null&&a>0&&c!=null?Math.round(c/a*100):num(e.accuracy)},detail:e=>({topic:e.topic||e.sub||'',attempted:e.att??null,correct:e.cor??null,weak:e.weak||'',nextPractice:e.next||''})},
 {id:'ver',name:'Versant',score:e=>mean(['fluency','grammar','listen'].map(k=>num(e[k]))),detail:e=>({skill:e.skill||'',activity:e.act||'',fluency:e.fluency??null,grammar:e.grammar??null,listening:e.listen??null,mistakes:e.mist||'',goal:e.goal||''})},
 {id:'gd',name:'Group Discussion',score:e=>mean(['clarity','comm','team','rel'].map(k=>num(e[k])).filter(x=>x!=null).map(x=>x*20)),detail:e=>({topic:e.topic||'',clarity:e.clarity??null,communication:e.comm??null,teamwork:e.team??null,relevance:e.rel??null,feedback:e.fb||''})},
 {id:'ga',name:'General Awareness',score:e=>num(e.quiz),detail:e=>({topic:e.topic||'',event:e.event||'',quiz:e.quiz??null,revision:e.rev||''})},
 {id:'int',name:'Personal Interview',score:e=>mean(['cf','clar'].map(k=>num(e[k])).filter(x=>x!=null).map(x=>x*20)),detail:e=>({question:e.q||'',category:e.cat||'',confidence:e.cf??null,clarity:e.clar??null,improvement:e.imp||''})},
 {id:'erp',name:'ERP',score:e=>mean([num(e.score),num(e.und)==null?null:num(e.und)*20]),detail:e=>({module:e.mod||'',topic:e.topic||'',process:e.proc||'',understanding:e.und??null,quizScore:e.score??null})}
 ];
 const sections=configs.map(s=>{const entries=Array.isArray(d[s.id])?d[s.id]:[],scores=entries.map(s.score).filter(x=>x!=null&&x>=0&&x<=100);return {section:s.name,entries:entries.length,completed:entries.filter(e=>e.status==='Completed').length,averageScore:mean(scores),recent:entries.slice(-5).map(s.detail)}});
 const bank=d.bankProgress&&typeof d.bankProgress==='object'?Object.values(d.bankProgress):[];
 return {sections,practiceBank:bank.map(x=>({section:x.label||'Practice section',total:Number(x.total)||0,answered:Array.isArray(x.answered)?x.answered.length:0})),note:'Read-only snapshot. Missing data means not recorded, not zero performance. Never modify tracker progress.'};
}

function loadHistory(){try{const a=JSON.parse(sessionStorage.getItem(HISTORY)||'[]');return Array.isArray(a)?a.slice(-MAX_HISTORY):[]}catch(e){return []}}
function saveHistory(a){try{sessionStorage.setItem(HISTORY,JSON.stringify(a.slice(-MAX_HISTORY)))}catch(e){}}
function init(){
 if(!document.body||$('#pt-mini-ai-launch'))return;
 const style=document.createElement('style');style.textContent=`
#pt-mini-ai-launch{position:fixed;right:18px;bottom:18px;z-index:50;border:0;border-radius:999px;padding:12px 17px;background:linear-gradient(115deg,#5146d8,#287fd1,#0d9eaa);color:white;font:650 14px system-ui;box-shadow:0 8px 25px #0003;cursor:pointer}
#pt-mini-ai{position:fixed;right:18px;bottom:76px;z-index:51;width:min(420px,calc(100vw - 24px));height:min(640px,calc(100dvh - 110px));background:var(--sf,rgba(255,255,255,.94));color:var(--tx,#182238);border:1px solid var(--bd,#ddd);border-radius:18px;box-shadow:0 18px 55px #0003;display:none;overflow:hidden;font:14px/1.5 system-ui;backdrop-filter:blur(24px) saturate(170%);-webkit-backdrop-filter:blur(24px) saturate(170%)}
#pt-mini-ai.open{display:flex;flex-direction:column}#pt-mini-ai header{padding:13px 15px;background:var(--ac2,#efedff);display:flex;align-items:center;justify-content:space-between;gap:8px}
#pt-mini-ai header strong{font-size:14px}#pt-mini-ai header small{display:block;color:var(--mu,#68758e);font-size:11px}
#pt-mini-ai .close{border:0;background:transparent;color:inherit;font-size:22px;cursor:pointer}
#pt-mini-ai .msgs{padding:12px;overflow:auto;flex:1;display:flex;flex-direction:column;gap:9px}
#pt-mini-ai .msg{padding:10px 12px;border-radius:12px;background:var(--bg,#f4f6fc);white-space:pre-wrap;max-width:95%;overflow-wrap:anywhere}
#pt-mini-ai .msg.user{align-self:flex-end;background:var(--ac2,#efedff)}
#pt-mini-ai .quick{display:flex;gap:6px;overflow:auto;padding:7px 11px;border-top:1px solid var(--bd,#ddd)}
#pt-mini-ai .quick button{white-space:nowrap;border:1px solid var(--bd,#ddd);background:transparent;color:inherit;border-radius:20px;padding:6px 9px;font:12px system-ui;cursor:pointer}
#pt-mini-ai form{display:flex;gap:7px;padding:10px;border-top:1px solid var(--bd,#ddd)}
#pt-mini-ai input{min-width:0;flex:1;padding:10px;border:1px solid var(--bd,#ddd);border-radius:9px;background:var(--bg,#fff);color:inherit;font:14px system-ui}
#pt-mini-ai form button,#pt-mini-ai .voice-btn{border:0;border-radius:9px;padding:0 12px;background:var(--ac,#5146c8);color:white;font-weight:650;cursor:pointer}
#pt-mini-ai .voice-btn{padding:7px 10px;background:transparent;border:1px solid var(--bd,#ddd);color:inherit}
#pt-mini-ai .voice-btn.listening{background:#fee2e2;color:#b91c1c;border-color:#ef4444}
#pt-mini-ai .voice-status{padding:0 12px 7px;color:var(--mu,#68758e);font-size:11px;min-height:18px}
#pt-mini-ai form button:disabled{opacity:.55;cursor:wait}
@media(max-width:520px){#pt-mini-ai{right:8px;bottom:68px;width:calc(100vw - 16px);height:min(72dvh,650px)}#pt-mini-ai-launch{right:12px;bottom:12px}}
`;document.head.appendChild(style);
 const panel=document.createElement('section');panel.id='pt-mini-ai';panel.setAttribute('aria-label','Claude-powered tracker assistant');
 panel.innerHTML='<header><div><strong>✦ Tracker AI · Claude</strong><small>AI coach · Uses your saved progress as read-only context</small></div><div><button class="voice-btn" type="button" data-speak>🔊 Voice off</button> <button class="close" aria-label="Close">×</button></div></header><div class="msgs" aria-live="polite"><div class="msg">Jai Hind! I am your Claude-powered placement coach. I can review your tracker progress, explain concepts, create practice plans and help with Aptitude, Versant, GD, interviews and ERP. What shall we work on?</div></div><div class="quick"><button data-q="Analyse my current preparation progress and identify my priority areas.">Analyse my progress</button><button data-q="Create a focused study plan for my next 7 days using my progress.">7-day study plan</button><button data-q="Help me prepare for an SAP FICO interview.">SAP FICO prep</button><button data-q="Give me one aptitude practice question and evaluate my answer.">Aptitude practice</button></div><div class="voice-status" aria-live="polite">Claude AI is ready when the server connection is configured.</div><form><button class="voice-btn" type="button" data-mic aria-label="Start voice input">🎙️</button><input aria-label="Ask Tracker AI" placeholder="Ask Claude about your preparation…" autocomplete="off"><button type="submit">Send</button></form>';
 document.body.appendChild(panel);const launch=document.createElement('button');launch.id='pt-mini-ai-launch';launch.textContent='✦ Tracker AI';document.body.appendChild(launch);
 const msgs=panel.querySelector('.msgs'),input=panel.querySelector('input'),form=panel.querySelector('form'),sendBtn=form.querySelector('button[type="submit"]'),status=panel.querySelector('.voice-status'),mic=panel.querySelector('[data-mic]'),speakBtn=panel.querySelector('[data-speak]');
 let history=loadHistory(),busy=false,speakReplies=false,recognition=null,listening=false;
 function add(text,who){const el=document.createElement('div');el.className='msg'+(who?' user':'');el.textContent=text;msgs.appendChild(el);msgs.scrollTop=msgs.scrollHeight;return el}
 function speak(text){if(!speakReplies||!('speechSynthesis'in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='en-IN';window.speechSynthesis.speak(u)}
 async function send(q){q=String(q||'').trim();if(!q||busy)return;add(q,true);input.value='';busy=true;sendBtn.disabled=true;sendBtn.textContent='…';status.textContent='Claude is thinking…';const answerEl=add('Connecting to Claude…',false);
 const context=progressContext();
 const system='You are the built-in Claude AI placement coach for the user. Be practical, encouraging, accurate and conversational. Help with aptitude, English/VERSANT, GD, interviews, general awareness and SAP/ERP. Use the candidate progress snapshot as context to personalise recommendations. Do not claim that a missing metric is zero. Clearly distinguish recorded facts from suggestions. Never tell the user to reset, delete or overwrite tracker records. You may recommend updating records through the tracker UI, but do not claim to change them yourself. Ask one question at a time when essential. Explain concepts step by step and give one practice question at a time when requested. Candidate progress snapshot (read-only): '+JSON.stringify(context);
 const messages=[{role:'user',content:'Use this candidate progress context: '+JSON.stringify(context)+'\n\nMy request: '+q},...history];
 try{
   if(!window.claude||typeof window.claude.use!=='function')throw new Error('Claude connector script did not load. Refresh the tracker and try again.');
   const service=await window.claude.use('sample');if(!service)throw new Error('Claude service is unavailable.');
   const result=await service([{role:'user',content:system+'\n\n'+messages.map(m=>(m.role==='assistant'?'Assistant: ':'Candidate: ')+m.content).join('\n\n')}]);
   const answer=String(result&&result.text||'').trim();if(!answer)throw new Error('Claude returned an empty response.');
   answerEl.textContent=answer;history.push({role:'user',content:q},{role:'assistant',content:answer});history=history.slice(-MAX_HISTORY);saveHistory(history);speak(answer);status.textContent='Answered by Claude.';
 }catch(e){answerEl.textContent='I could not connect to Claude. '+(e&&e.message||'Please try again.');status.textContent='Connection error. Check the Claude API configuration in Vercel.'}
 finally{busy=false;sendBtn.disabled=false;sendBtn.textContent='Send';msgs.scrollTop=msgs.scrollHeight}
 }
 function stopListening(){if(recognition&&listening){try{recognition.stop()}catch(e){}}listening=false;mic.classList.remove('listening');mic.textContent='🎙️';mic.setAttribute('aria-label','Start voice input')}
 function startListening(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){status.textContent='Voice input is not supported in this browser. Try Chrome or Edge.';return}if(listening){stopListening();return}recognition=new SR();recognition.lang='en-IN';recognition.interimResults=true;recognition.continuous=false;recognition.onstart=()=>{listening=true;mic.classList.add('listening');mic.textContent='⏹';status.textContent='Listening… speak now.'};recognition.onresult=e=>{let finalText='',interim='';for(let i=e.resultIndex;i<e.results.length;i++){const phrase=e.results[i][0].transcript;if(e.results[i].isFinal)finalText+=phrase;else interim+=phrase}input.value=(finalText||interim).trim();if(finalText)send(finalText)};recognition.onerror=e=>{status.textContent=e.error==='not-allowed'?'Microphone permission denied. Allow microphone access.':'Voice input error: '+e.error;stopListening()};recognition.onend=()=>{listening=false;mic.classList.remove('listening');mic.textContent='🎙️';if(status.textContent==='Listening… speak now.')status.textContent='Tap the microphone to speak.'};try{recognition.start()}catch(e){status.textContent='Could not start microphone. Try again.'}}
 mic.onclick=startListening;speakBtn.onclick=()=>{speakReplies=!speakReplies;speakBtn.textContent=speakReplies?'🔊 Voice on':'🔊 Voice off';status.textContent=speakReplies?'Spoken replies enabled.':'Spoken replies disabled.';if(!speakReplies&&'speechSynthesis'in window)window.speechSynthesis.cancel()};
 launch.onclick=()=>{panel.classList.toggle('open');if(panel.classList.contains('open'))input.focus()};panel.querySelector('.close').onclick=()=>panel.classList.remove('open');form.onsubmit=e=>{e.preventDefault();send(input.value)};panel.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>send(b.dataset.q));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();