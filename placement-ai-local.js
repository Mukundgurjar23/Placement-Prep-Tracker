/* Placement AI Local: browser-only evaluation. No application API calls or server-side AI. */
(function(){
'use strict';
const HISTORY_KEY='pt_ai_local_history_v1';
const MODELS={
 writing:'onnx-community/SmolLM2-360M-Instruct',
 speech:'onnx-community/whisper-tiny.en'
};
let transformers=null,writingPipe=null,speechPipe=null,loading={writing:false,speech:false};
const $=(root,q)=>root.querySelector(q);
const el=(tag,attrs={},children=[])=>{const n=document.createElement(tag);Object.entries(attrs).forEach(([k,v])=>{if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else if(k==='html')n.innerHTML=v;else n.setAttribute(k,v)});children.forEach(c=>n.append(c));return n};
const card=(title,body)=>{const c=el('section',{class:'card'});c.append(el('h3',{text:title}));c.append(body);return c};
const btn=(label,cls,fn)=>{const b=el('button',{class:cls||'p',type:'button',text:label});b.addEventListener('click',fn);return b};
const field=(label,node)=>{const w=el('div');w.append(el('label',{text:label}),node);return w};
const input=(placeholder='',type='text')=>el('input',{type,placeholder});
const area=(placeholder,rows=5)=>{const a=el('textarea',{placeholder,rows});a.style.width='100%';return a};
const note=t=>el('p',{class:'mu',text:t});
const status=(root,t,bad=false)=>{root.textContent=t;root.style.color=bad?'var(--wn)':'var(--mu)'};
function history(){try{return JSON.parse(localStorage.getItem(HISTORY_KEY)||'[]')}catch(e){return []}}
function saveRecord(record){const h=history();h.unshift({...record,id:Date.now()+'-'+Math.random().toString(36).slice(2,7),date:new Date().toISOString()});localStorage.setItem(HISTORY_KEY,JSON.stringify(h.slice(0,300)))}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function resultBox(root,title,html){let box=$('.ptai-result',root);if(!box){box=el('div',{class:'card ptai-result'});root.append(box)}box.innerHTML='';box.append(el('h3',{text:title}));const body=el('div');body.innerHTML=html;box.append(body);box.scrollIntoView({behavior:'smooth',block:'nearest'});return box}
async function loadLibrary(msg){
 if(transformers)return transformers;
 status(msg,'Loading local inference library…');
 transformers=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2');
 return transformers;
}
async function loadModel(kind,msg){
 if(kind==='writing'&&writingPipe)return writingPipe;
 if(kind==='speech'&&speechPipe)return speechPipe;
 if(loading[kind])throw new Error('This model is already loading.');
 loading[kind]=true;
 try{
  const lib=await loadLibrary(msg);
  status(msg,'Downloading and preparing '+(kind==='writing'?'writing':'speech')+' model. First download may be large…');
  const task=kind==='writing'?'text-generation':'automatic-speech-recognition';
  const id=MODELS[kind];
  try{
   const p=await lib.pipeline(task,id,{device:'webgpu',dtype:'q4'});
   if(kind==='writing')writingPipe=p;else speechPipe=p;
  }catch(gpuError){
   status(msg,'WebGPU unavailable. Trying CPU/WASM inference…');
   const p=await lib.pipeline(task,id,{device:'wasm',dtype:'q8'});
   if(kind==='writing')writingPipe=p;else speechPipe=p;
  }
  status(msg,'Local '+(kind==='writing'?'writing':'speech')+' model is ready on this device.');
  return kind==='writing'?writingPipe:speechPipe;
 }finally{loading[kind]=false}
}
function scoreText(expected,actual){
 const norm=s=>s.toLowerCase().replace(/[^a-z0-9\s']/g,' ').replace(/\s+/g,' ').trim();
 const a=norm(expected).split(' ').filter(Boolean),b=norm(actual).split(' ').filter(Boolean);
 if(!a.length)return null;
 const dp=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));
 for(let i=0;i<=a.length;i++)dp[i][0]=i;
 for(let j=0;j<=b.length;j++)dp[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
 const edits=dp[a.length][b.length],score=Math.max(0,Math.round((1-edits/Math.max(a.length,b.length,1))*100));
 return {score,expected:a.length,spoken:b.length,edits};
}
async function decodeAudio(file){
 const C=window.AudioContext||window.webkitAudioContext;if(!C)throw new Error('Web Audio is not supported in this browser.');
 const ctx=new C();try{
  const ab=await file.arrayBuffer(),buf=await ctx.decodeAudioData(ab);
  const target=16000,ratio=buf.sampleRate/target,len=Math.floor(buf.length/ratio),mono=new Float32Array(len);
  for(let i=0;i<len;i++){const pos=i*ratio,idx=Math.floor(pos),frac=pos-idx;let sum=0,count=0;for(let ch=0;ch<buf.numberOfChannels;ch++){const d=buf.getChannelData(ch);sum+=(d[idx]||0)*(1-frac)+(d[Math.min(idx+1,d.length-1)]||0)*frac;count++}mono[i]=sum/count}
  const rms=()=>{let sum=0;for(let i=0;i<mono.length;i+=1600)sum+=mono[i]*mono[i];return Math.sqrt(sum/Math.max(1,Math.ceil(mono.length/1600)))};
  return {audio:mono,duration:buf.duration,rms:rms()};
 }finally{await ctx.close()}
}
async function transcribe(file,msg){
 const p=await loadModel('speech',msg),decoded=await decodeAudio(file);
 status(msg,'Transcribing locally on your device…');
 const out=await p(decoded.audio,{language:'english',task:'transcribe',chunk_length_s:20,stride_length_s:4});
 return {text:(out.text||'').trim(),duration:decoded.duration,rms:decoded.rms};
}
function writing(root){
 const task=el('select');['Professional email','Reading comprehension summary','Essay / paragraph','Business writing','Grammar correction'].forEach(x=>task.add(el('option',{text:x})));
 const prompt=area('Paste your writing here…',9),criteria=area('Optional: paste the task instructions or marking rubric…',3);
 const msg=note('The local writing model must be downloaded once. It then generates feedback in your browser.');const out=el('div');
 const load=btn('Download writing model','s',async()=>{try{await loadModel('writing',msg)}catch(e){status(msg,e.message,true)}});
 const evaluate=btn('Evaluate writing','p',async()=>{
  if(!prompt.value.trim()){status(msg,'Enter your writing first.',true);return}
  evaluate.disabled=true;try{
   const p=await loadModel('writing',msg);status(msg,'Evaluating locally…');
   const instruction='You are a strict placement communication evaluator. Assess only the submitted writing against the task. Do not invent facts. Give a score out of 100 with a transparent rubric: task fulfilment 25, structure 20, grammar 25, clarity 15, vocabulary and tone 15. Identify exact errors, explain corrections, provide an improved version, and give three specific practice actions. If the task/rubric is missing, say so. Be concise and constructive.';
   const response=await p([{role:'system',content:instruction},{role:'user',content:'Task type: '+task.value+'\nTask instructions/rubric:\n'+criteria.value+'\nWriting:\n'+prompt.value}],{max_new_tokens:420,temperature:0.2});
   const text=Array.isArray(response)?(response[0]?.generated_text?.at(-1)?.content||response[0]?.generated_text||''):String(response.generated_text||'');
   saveRecord({module:'Writing',title:task.value,score:null,input:prompt.value,feedback:text,source:'local-model'});
   resultBox(root,'Writing evaluation', '<pre style="white-space:pre-wrap;overflow-wrap:anywhere;font:inherit">'+esc(text)+'</pre><p class="mu">Generated locally. The model's score is an estimate, not an official exam result.</p>');
   status(msg,'Evaluation saved in local AI history.');
  }catch(e){status(msg,'Local writing evaluation failed: '+e.message,true)}finally{evaluate.disabled=false}
 });
 root.append(field('Writing task',task),field('Your writing',prompt),field('Instructions / rubric',criteria),el('div',{class:'tools'},[load,evaluate]),msg,out);
}
function listening(root){
 const file=el('input',{type:'file',accept:'audio/*'}),expected=area('Optional: paste the expected transcript or answer key…',4),msg=note('Audio is decoded and transcribed locally. Your file is not uploaded to an AI API.');
 const run=btn('Transcribe and evaluate listening','p',async()=>{
  if(!file.files[0]){status(msg,'Choose an audio file first.',true);return}
  run.disabled=true;try{
   const r=await transcribe(file.files[0],msg);let match=expected.value.trim()?scoreText(expected.value,r.text):null;
   const score=match?.score??null;
   saveRecord({module:'Listening',title:file.files[0].name,score,transcript:r.text,expected:expected.value,metrics:match,source:'local-whisper'});
   resultBox(root,'Listening result', '<p><b>Recognised transcript</b></p><pre style="white-space:pre-wrap">'+esc(r.text)+'</pre><p><b>Audio length:</b> '+r.duration.toFixed(1)+' seconds</p>'+(match?'<p><b>Transcript similarity:</b> '+score+'% ('+match.edits+' word edits across '+match.expected+' reference words)</p>':'<p class="mu">No expected transcript supplied, so comprehension accuracy was not scored. Add a reference transcript to score word-level similarity.</p>'));
   status(msg,'Audio processed locally and result saved.');
  }catch(e){status(msg,'Could not process this audio: '+e.message,true)}finally{run.disabled=false}
 });
 root.append(field('Audio file (MP3, WAV, M4A where browser decoding is supported)',file),field('Expected transcript / answer key (optional)',expected),el('div',{class:'tools'},[run]),msg);
}
function speaking(root){
 const file=el('input',{type:'file',accept:'audio/*,video/webm,video/mp4'}),target=area('Optional: paste the passage or prompt you were asked to speak…',3),msg=note('The local speech model transcribes your recording. Pace and transcript similarity are estimates; pronunciation cannot be reliably certified from a transcript.');
 const run=btn('Evaluate speaking recording','p',async()=>{
  if(!file.files[0]){status(msg,'Choose a recording first.',true);return}
  run.disabled=true;try{
   const r=await transcribe(file.files[0],msg),words=r.text.trim().split(/\s+/).filter(Boolean).length,wpm=r.duration?Math.round(words/(r.duration/60)):0,match=target.value.trim()?scoreText(target.value,r.text):null;
   const pace=wpm<90?'Slow':wpm>170?'Fast':'Moderate';
   saveRecord({module:'Speaking',title:file.files[0].name,score:match?.score??null,transcript:r.text,duration:r.duration,wordsPerMinute:wpm,pace,source:'local-whisper'});
   resultBox(root,'Speaking evaluation','<p><b>Transcript</b></p><pre style="white-space:pre-wrap">'+esc(r.text)+'</pre><p><b>Duration:</b> '+r.duration.toFixed(1)+' sec &nbsp; <b>Words:</b> '+words+' &nbsp; <b>Speaking pace:</b> '+wpm+' WPM ('+pace+')</p>'+(match?'<p><b>Match with target:</b> '+match.score+'%</p>':'')+'<p class="mu">This local version measures transcript, pace and duration. It does not claim phoneme-level pronunciation, accent or confidence scoring.</p>');
   status(msg,'Recording processed locally and saved.');
  }catch(e){status(msg,'Could not process this recording: '+e.message,true)}finally{run.disabled=false}
 });
 root.append(field('Audio / video recording',file),field('Expected passage / speaking prompt (optional)',target),el('div',{class:'tools'},[run]),msg);
}
function aptitude(root){
 const type=el('select');[['numeric','Numerical answer'],['mcq','Multiple-choice answer'],['text','Short written answer']].forEach(([v,l])=>type.add(el('option',{value:v,text:l})));
 const question=area('Enter the exact aptitude question…',4),correct=input('Correct answer (e.g. 24 or B)'),answer=input('Your submitted answer'),explanation=area('Verified solution / explanation…',3),tolerance=input('Numeric tolerance (default 0.01)','number');tolerance.value='0.01';
 const msg=note('Aptitude scoring is deterministic and runs locally. Check the answer key before grading.');
 const run=btn('Check answer','p',()=>{
  if(!question.value.trim()||!correct.value.trim()||!answer.value.trim()){status(msg,'Enter the question, correct answer and your answer.',true);return}
  let ok=false,detail='';
  if(type.value==='numeric'){
   const a=Number(correct.value.replace(/,/g,'')),b=Number(answer.value.replace(/,/g,'')),tol=Math.max(0,Number(tolerance.value)||0);
   if(Number.isFinite(a)&&Number.isFinite(b)){ok=Math.abs(a-b)<=tol;detail='Absolute difference: '+Math.abs(a-b).toFixed(6)+'. Allowed tolerance: '+tol+'.'}else detail='Could not parse both answers as numbers. Check formatting or use text mode.';
  }else if(type.value==='mcq'){ok=correct.value.trim().toLowerCase().replace(/[).]/g,'')===answer.value.trim().toLowerCase().replace(/[).]/g,'');detail='Multiple-choice answers are compared after case and punctuation normalisation.'}
  else {ok=correct.value.trim().toLowerCase().replace(/\s+/g,' ')===answer.value.trim().toLowerCase().replace(/\s+/g,' ');detail='Short answers use strict normalised text matching. For equivalent wording, verify manually.'}
  const score=ok?100:0;saveRecord({module:'Aptitude',title:question.value.slice(0,90),score,question:question.value,correct:correct.value,answer:answer.value,explanation:explanation.value,correctAttempt:ok,source:'local-rules'});
  resultBox(root,'Aptitude evaluation','<p><b style="color:'+(ok?'#16a34a':'var(--wn)')+'">'+(ok?'Correct · 100/100':'Incorrect · 0/100')+'</b></p><p><b>Correct answer:</b> '+esc(correct.value)+'</p><p><b>Your answer:</b> '+esc(answer.value)+'</p><p>'+esc(detail)+'</p>'+(explanation.value?'<p><b>Solution</b><br>'+esc(explanation.value)+'</p>':'<p class="mu">No verified solution was supplied. Add one to keep a useful explanation in your history.</p>'));
  status(msg,'Answer checked and saved in local AI history.');
 });
 root.append(field('Answer type',type),field('Question',question),field('Correct answer / answer key',correct),field('Your answer',answer),field('Numeric tolerance',tolerance),field('Verified explanation (optional)',explanation),el('div',{class:'tools'},[run]),msg);
}
function historyView(root){
 const h=history(),wrap=el('div');
 if(!h.length){wrap.append(note('No local AI assessments yet. Complete an evaluation to build your history.'));return wrap}
 h.forEach(x=>{const c=el('div',{class:'card'});c.style.margin='8px 0';c.append(el('b',{text:x.module+' · '+(x.title||'Assessment')}),note(new Date(x.date).toLocaleString()+' · '+(x.score==null?'Not numerically scored':x.score+'/100')));if(x.transcript)c.append(el('p',{text:'Transcript: '+x.transcript.slice(0,260)}));if(x.feedback)c.append(el('details',{},[el('summary',{text:'View feedback'}),el('pre',{text:x.feedback})]));wrap.append(c)});return wrap;
}
function mount(root){
 if(!root)return;
 const page=el('div',{class:'ptai'});
 const intro=el('section',{class:'card'});intro.append(el('h2',{text:'🧠 Placement AI Local'}),note('Browser-based specialist evaluator. AI models run on your device. No OpenAI, Gemini, Claude or paid inference API is called.'));
 const modelInfo=el('p',{class:'note',text:'Models are downloaded from public model hosting when you first enable them. This uses internet data, but inference runs locally in your browser. Downloads may be large and are cached by your browser.'});intro.append(modelInfo);
 const tabs=el('div',{class:'sub'}),content=el('div');page.append(intro,tabs,content);root.innerHTML='';root.append(page);
 const modules=[['writing','✍️ Writing',writing],['listening','🎧 Listening',listening],['speaking','🎙️ Speaking',speaking],['aptitude','🧮 Aptitude',aptitude],['history','📊 Local history',historyView]];
 function show(key){tabs.innerHTML='';modules.forEach(([k,label])=>{const b=btn(label,k===key?'on':'s',()=>show(k));tabs.append(b)});content.innerHTML='';const selected=modules.find(x=>x[0]===key);selected[2](content)}
 show('writing');
}
window.PlacementAILocal={mount,history};
})();