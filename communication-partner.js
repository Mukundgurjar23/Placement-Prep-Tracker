/* Natural one-to-one communication practice for Placement Prep Tracker.
   Voice capture and playback are browser-native; conversation text is sent to the protected server route. */
(function(){
'use strict';
if(window.__placementCommunicationPartner)return;window.__placementCommunicationPartner=true;
const $=s=>document.querySelector(s);
function init(){
 if(!document.body||$('#pt-communication-launch'))return;
 const style=document.createElement('style');
 style.textContent=`
#pt-communication-launch{position:fixed;right:18px;bottom:76px;z-index:52;border:0;border-radius:999px;padding:12px 16px;background:#087f72;color:#fff;font:650 14px system-ui;box-shadow:0 8px 24px #0003;cursor:pointer}
#pt-communication{position:fixed;right:18px;bottom:132px;z-index:53;width:min(430px,calc(100vw - 24px));height:min(680px,calc(100dvh - 155px));display:none;flex-direction:column;background:var(--sf,#fff);color:var(--tx,#182238);border:1px solid var(--bd,#ddd);border-radius:17px;box-shadow:0 18px 55px #0004;overflow:hidden;font:14px/1.5 system-ui}
#pt-communication.open{display:flex}#pt-communication header{padding:14px 15px;background:#e5f5f1;display:flex;justify-content:space-between;align-items:center;gap:10px;color:#123b36}
#pt-communication header strong{font-size:15px}#pt-communication header small{display:block;font-size:11px;color:#426b64}
#pt-communication .cp-close{border:0;background:transparent;font-size:23px;color:inherit;cursor:pointer}
#pt-communication .cp-controls{display:flex;gap:7px;padding:10px;border-bottom:1px solid var(--bd,#ddd);align-items:center;flex-wrap:wrap}
#pt-communication select{flex:1;min-width:150px;padding:8px;border:1px solid var(--bd,#ddd);border-radius:9px;background:var(--sf,#fff);color:inherit}
#pt-communication button{cursor:pointer}#pt-communication .cp-start,#pt-communication .cp-end{border:0;border-radius:9px;padding:8px 11px;background:#087f72;color:#fff;font-weight:650}
#pt-communication .cp-end{background:#475569}
#pt-communication .cp-chat{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:9px}
#pt-communication .cp-msg{max-width:92%;padding:10px 12px;border-radius:13px;background:var(--bg,#f3f5f9);white-space:pre-wrap}
#pt-communication .cp-msg.user{align-self:flex-end;background:#e5f5f1}
#pt-communication .cp-msg.ai{align-self:flex-start}
#pt-communication .cp-status{padding:5px 12px;color:var(--mu,#68758e);font-size:11px;min-height:23px}
#pt-communication form{display:flex;gap:6px;padding:10px;border-top:1px solid var(--bd,#ddd)}
#pt-communication input{min-width:0;flex:1;padding:10px;border:1px solid var(--bd,#ddd);border-radius:9px;background:var(--sf,#fff);color:inherit;font:14px system-ui}
#pt-communication form button{border:0;border-radius:9px;padding:0 12px;background:#087f72;color:white;font-weight:650}
#pt-communication .cp-mic{border:1px solid var(--bd,#ddd)!important;background:transparent!important;color:inherit!important}
#pt-communication .cp-mic.on{background:#fee2e2!important;color:#b91c1c!important}
#pt-communication .cp-consent{padding:12px;margin:12px;background:var(--bg,#f3f5f9);border-radius:12px}
#pt-communication .cp-consent button{margin-top:9px;border:0;border-radius:8px;padding:9px 12px;background:#087f72;color:#fff;font-weight:650}
@media(max-width:520px){#pt-communication{right:8px;bottom:128px;width:calc(100vw - 16px);height:min(70dvh,650px)}#pt-communication-launch{right:12px;bottom:70px}}
`;
 document.head.appendChild(style);
 const panel=document.createElement('section');panel.id='pt-communication';panel.setAttribute('aria-label','Communication practice partner');
 panel.innerHTML=`<header><div><strong>Communication Partner</strong><small>One-to-one speaking practice</small></div><button class="cp-close" aria-label="Close">×</button></header>
 <div class="cp-controls"><select aria-label="Practice mode"><option>Everyday English</option><option>Workplace conversation</option><option>HR interview</option><option>Group discussion</option><option>Extempore</option></select><button class="cp-start">Start session</button><button class="cp-end" disabled>End & feedback</button></div>
 <div class="cp-chat" aria-live="polite"><div class="cp-consent">Your conversation text is sent to the AI service to generate replies. Microphone access starts only when you tap the mic. You can type instead. Start when you're ready.<br><button class="cp-consent-start">I agree, start practice</button></div></div>
 <div class="cp-status" aria-live="polite">Choose a practice mode to begin.</div>
 <form><input aria-label="Your message" placeholder="Type naturally, as you would speak…" disabled><button class="cp-mic" type="button" disabled title="Speak">🎙️</button><button type="submit" disabled>Send</button></form>`;
 document.body.appendChild(panel);
 const launch=document.createElement('button');launch.id='pt-communication-launch';launch.textContent='☏ Communication Partner';document.body.appendChild(launch);
 const chat=panel.querySelector('.cp-chat'),input=panel.querySelector('input'),form=panel.querySelector('form'),sendBtn=form.querySelector('button[type=submit]'),mic=panel.querySelector('.cp-mic'),start=panel.querySelector('.cp-start'),end=panel.querySelector('.cp-end'),mode=panel.querySelector('select'),status=panel.querySelector('.cp-status');
 let messages=[],active=false,recognition=null,listening=false,consented=false;
 function bubble(text,who){const el=document.createElement('div');el.className='cp-msg '+who;el.textContent=text;chat.appendChild(el);chat.scrollTop=chat.scrollHeight;return el}
 function controls(on){active=on;input.disabled=!on;sendBtn.disabled=!on;mic.disabled=!on;start.disabled=on;end.disabled=!on;mode.disabled=on}
 function speak(text){if(!('speechSynthesis'in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='en-IN';u.rate=.96;window.speechSynthesis.speak(u)}
 async function ask(text,feedback){if(!text.trim()&&!feedback)return;status.textContent=feedback?'Preparing your feedback…':'Thinking…';try{const payload=feedback?messages:messages.concat([{role:'user',content:text}]);const r=await fetch('/api/communication-chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({messages:payload,mode:mode.value,feedback:!!feedback})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Could not reach the conversation partner.');bubble(d.text,'ai');if(!feedback){messages.push({role:'user',content:text},{role:'assistant',content:d.text});speak(d.text)}else{messages.push({role:'assistant',content:d.text});speak(d.text);controls(false);status.textContent='Session feedback is ready. Start another session whenever you like.'}}catch(e){status.textContent=e.message}}
 function begin(){if(!consented){status.textContent='Please confirm consent before starting.';return}messages=[];chat.innerHTML='';controls(true);status.textContent='Session started. Say hello, or tell me about your day.';const opening='Hi! It is nice to meet you. How has your day been so far?';bubble(opening,'ai');messages.push({role:'assistant',content:opening});speak(opening)}
 start.onclick=begin;panel.querySelector('.cp-consent-start').onclick=()=>{consented=true;panel.querySelector('.cp-consent')?.remove();begin()};
 end.onclick=()=>{if(!active)return;stopMic();ask('',true)};
 panel.querySelector('.cp-close').onclick=()=>{stopMic();panel.classList.remove('open');if('speechSynthesis'in window)window.speechSynthesis.cancel()};
 launch.onclick=()=>panel.classList.toggle('open');
 form.onsubmit=e=>{e.preventDefault();const t=input.value.trim();if(!active||!t)return;bubble(t,'user');input.value='';ask(t,false)};
 function stopMic(){if(recognition&&listening){try{recognition.stop()}catch(e){}}listening=false;mic.classList.remove('on');mic.textContent='🎙️'}
 mic.onclick=()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){status.textContent='Voice input is not supported here. Please use Chrome or Edge, or type your answer.';return}if(listening){stopMic();return}recognition=new SR();recognition.lang='en-IN';recognition.interimResults=true;recognition.continuous=false;recognition.onstart=()=>{listening=true;mic.classList.add('on');mic.textContent='■';status.textContent='Listening. Speak naturally…'};recognition.onresult=e=>{let text='';for(let i=e.resultIndex;i<e.results.length;i++)text+=e.results[i][0].transcript;input.value=text;if(e.results[e.results.length-1].isFinal){const finalText=text.trim();if(finalText){bubble(finalText,'user');input.value='';ask(finalText,false)}}};recognition.onerror=e=>{status.textContent=e.error==='not-allowed'?'Microphone permission denied. You can type instead.':'Voice input issue: '+e.error;stopMic()};recognition.onend=()=>{listening=false;mic.classList.remove('on');mic.textContent='🎙️'};try{recognition.start()}catch(e){status.textContent='Could not start microphone. Try again.'}};
 controls(false);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();