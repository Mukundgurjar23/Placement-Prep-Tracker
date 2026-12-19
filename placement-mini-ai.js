/* Placement Prep Tracker: lightweight built-in assistant.
   Runs locally in the browser. It does not call external AI services. */
(function(){
'use strict';
if(window.__placementMiniAI)return;window.__placementMiniAI=true;
const KEY='pt1',HISTORY='pt_mini_ai_history';
const sections=[['apt','Aptitude'],['ver','Versant'],['gd','Group Discussion'],['ga','General Awareness'],['int','Personal Interview'],['erp','ERP']];
const $=s=>document.querySelector(s);
const safe=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function data(){try{const x=JSON.parse(localStorage.getItem(KEY)||'{}');return x&&typeof x==='object'?x:{}}catch(e){return {}}}
function count(){const d=data();return sections.map(([id,name])=>{const a=Array.isArray(d[id])?d[id]:[];const done=a.filter(x=>x&&x.status==='Completed').length;return {id,name,total:a.length,done,open:a.length-done}})}
function summary(){const rows=count(),total=rows.reduce((n,x)=>n+x.total,0),done=rows.reduce((n,x)=>n+x.done,0);return {rows,total,done,rate:total?Math.round(done/total*100):0}}
function advice(){const s=summary(),rank=[...s.rows].sort((a,b)=>a.done/(a.total||1)-b.done/(b.total||1));if(!s.total)return 'Your tracker is ready, but no practice entries are recorded yet. Start with Aptitude or Versant and add your first practice entry. I can guide you to a section using the buttons below.';const weak=rank[0];return 'You have '+s.total+' recorded entries, with '+s.done+' marked completed ('+s.rate+'%). '+weak.name+' currently has the lowest completion ratio ('+weak.done+'/'+weak.total+' completed). A useful next step is to add one focused practice entry there, complete it, and record the result.'}
function reply(q){const t=q.toLowerCase(),s=summary();if(/^(hi|hello|hey|jai hind)\b/.test(t))return 'Jai Hind! I am your Tracker Assistant. I can explain tracker sections, summarize your recorded progress, suggest a next task, and help you navigate the tracker.';
if(/progress|summary|status|performance|dashboard/.test(t))return 'Your current tracker snapshot:\n'+s.rows.map(x=>'• '+x.name+': '+x.done+' completed out of '+x.total+' entries').join('\n')+'\nOverall: '+s.done+'/'+s.total+' completed ('+s.rate+'%).\n\n'+advice();
if(/next|what should i do|recommend|plan|priority|weak/.test(t))return advice()+'\n\nKeep the next session small: one topic, one timed practice set, then record accuracy and mistakes.';
if(/aptitude|quant|reasoning/.test(t))return 'Aptitude workflow: open Aptitude, add a topic and subtopic, record attempted and correct questions, then note weak areas and the next practice date. I can track your entries, but I will not invent a score or claim to evaluate questions that you have not supplied.';
if(/versant|speaking|listening|pronunciation|reading aloud/.test(t))return 'Versant workflow: choose the skill, record the activity, enter fluency/pronunciation, grammar/vocabulary and listening scores where relevant, then capture common mistakes and one improvement goal.';
if(/group discussion|\bgd\b|extempore/.test(t))return 'GD workflow: record the topic and category, then assess clarity, communication, teamwork and relevance. Add a short note on your opening, conclusion and feedback.';
if(/interview|personal interview|hr/.test(t))return 'Interview workflow: add the question or practice activity, record your response status and feedback, and note the next improvement action. Practise one answer at a time.';
if(/erp|sap|fico|procurement|p2p/.test(t))return 'ERP workflow: use the ERP section to record the process or concept, relevant transaction codes, practice status and revision notes. Keep process understanding separate from T-code memorisation.';
if(/general awareness|current affairs|news|gk/.test(t))return 'General Awareness workflow: add the topic, record the quiz or reading activity, and capture the source/date in your notes so older information is not mistaken for current information.';
if(/help|what can you do|capabilities/.test(t))return 'I can do four things locally: (1) read your saved tracker counts, (2) summarize completion, (3) recommend a next practice area, and (4) guide you through Aptitude, Versant, GD, Interview, General Awareness and ERP workflows. I do not currently generate open-ended answers or live news.';
return 'I can help with tracker navigation, saved-progress summaries and structured practice workflows. Try asking “summarize my progress”, “what should I practise next?”, or “explain the ERP workflow”. For complex reasoning, fresh information or original content generation, this lightweight assistant may need an optional external AI handoff in a later version.'}
function openSection(id){const b=[...document.querySelectorAll('#nav button')].find(x=>x.textContent.toLowerCase().includes(sections.find(s=>s[0]===id)?.[1].toLowerCase()||'§'));if(b)b.click()}
function init(){if(!document.body||$('#pt-mini-ai-launch'))return;
const style=document.createElement('style');style.textContent=`
#pt-mini-ai-launch{position:fixed;right:18px;bottom:18px;z-index:50;border:0;border-radius:999px;padding:12px 17px;background:#5146c8;color:white;font:650 14px system-ui;box-shadow:0 8px 25px #0003;cursor:pointer}
#pt-mini-ai{position:fixed;right:18px;bottom:76px;z-index:51;width:min(390px,calc(100vw - 24px));height:min(570px,calc(100dvh - 110px));background:var(--sf,#fff);color:var(--tx,#182238);border:1px solid var(--bd,#ddd);border-radius:16px;box-shadow:0 18px 55px #0003;display:none;overflow:hidden;font:14px/1.45 system-ui}
#pt-mini-ai.open{display:flex;flex-direction:column}#pt-mini-ai header{padding:13px 15px;background:var(--ac2,#efedff);display:flex;align-items:center;justify-content:space-between;gap:8px}
#pt-mini-ai header strong{font-size:14px}#pt-mini-ai header small{display:block;color:var(--mu,#68758e);font-size:11px}
#pt-mini-ai .close{border:0;background:transparent;color:inherit;font-size:22px;cursor:pointer}
#pt-mini-ai .msgs{padding:12px;overflow:auto;flex:1;display:flex;flex-direction:column;gap:9px}
#pt-mini-ai .msg{padding:10px 12px;border-radius:12px;background:var(--bg,#f4f6fc);white-space:pre-wrap;max-width:94%}
#pt-mini-ai .msg.user{align-self:flex-end;background:var(--ac2,#efedff)}
#pt-mini-ai .quick{display:flex;gap:6px;overflow:auto;padding:7px 11px;border-top:1px solid var(--bd,#ddd)}
#pt-mini-ai .quick button{white-space:nowrap;border:1px solid var(--bd,#ddd);background:transparent;color:inherit;border-radius:20px;padding:6px 9px;font:12px system-ui;cursor:pointer}
#pt-mini-ai form{display:flex;gap:7px;padding:10px;border-top:1px solid var(--bd,#ddd)}
#pt-mini-ai input{min-width:0;flex:1;padding:10px;border:1px solid var(--bd,#ddd);border-radius:9px;background:var(--bg,#fff);color:inherit;font:14px system-ui}
#pt-mini-ai form button{border:0;border-radius:9px;padding:0 13px;background:var(--ac,#5146c8);color:white;font-weight:650}
@media(max-width:520px){#pt-mini-ai{right:8px;bottom:68px;width:calc(100vw - 16px);height:min(72dvh,600px)}#pt-mini-ai-launch{right:12px;bottom:12px}}
`;document.head.appendChild(style);
const panel=document.createElement('section');panel.id='pt-mini-ai';panel.setAttribute('aria-label','Built-in tracker assistant');panel.innerHTML='<header><div><strong>Tracker Assistant</strong><small>Built-in · Runs locally · No external AI calls</small></div><button class="close" aria-label="Close">×</button></header><div class="msgs" aria-live="polite"><div class="msg">Jai Hind! I can summarize your saved progress, guide you through tracker sections and suggest a next practice task. What would you like help with?</div></div><div class="quick"><button data-q="Summarize my progress">My progress</button><button data-q="What should I practise next?">Next task</button><button data-q="Explain the ERP workflow">ERP help</button><button data-q="What can you do?">Help</button></div><form><input aria-label="Ask Tracker Assistant" placeholder="Ask about your tracker…"><button type="submit">Send</button></form>';
document.body.appendChild(panel);const launch=document.createElement('button');launch.id='pt-mini-ai-launch';launch.textContent='✦ Tracker AI';document.body.appendChild(launch);
const msgs=panel.querySelector('.msgs'),input=panel.querySelector('input');function add(text,who){const el=document.createElement('div');el.className='msg'+(who?' user':'');el.textContent=text;msgs.appendChild(el);msgs.scrollTop=msgs.scrollHeight}
function send(q){q=String(q||'').trim();if(!q)return;add(q,true);input.value='';add(reply(q),false)}
launch.onclick=()=>panel.classList.toggle('open');panel.querySelector('.close').onclick=()=>panel.classList.remove('open');panel.querySelector('form').onsubmit=e=>{e.preventDefault();send(input.value)};panel.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>send(b.dataset.q));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
