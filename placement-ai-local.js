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
function saveRecord(record){
 const saved={...record,id:Date.now()+'-'+Math.random().toString(36).slice(2,7),date:new Date().toISOString()};
 const h=history();h.unshift(saved);localStorage.setItem(HISTORY_KEY,JSON.stringify(h.slice(0,300)));
 // Update only Mukund's candidate profile. Do not write speaking results into tracker-wide pt1 data.
 if(record.module==='Speaking'&&Number.isFinite(Number(record.score))){
  try{
   const profile=JSON.parse(localStorage.getItem('pt_prof')||'null');
   if(profile&&/mukund/i.test(String(profile.name||''))){
    const report=profile.readingAloud&&typeof profile.readingAloud==='object'?profile.readingAloud:{activities:[
     {activity:1,topic:'Small Business',score:86,pace:124},
     {activity:2,topic:'Digital Payments',score:89,pace:106},
     {activity:3,topic:'Reading Habit',score:90,pace:106},
     {activity:4,topic:'Teamwork',score:91,pace:100},
     {activity:6,topic:'Water Conservation',score:90,pace:100},
     {activity:7,topic:'Internships',score:92,pace:115},
     {activity:8,topic:'Online Learning',score:93,pace:109},
     {activity:9,topic:'Company Reputation',score:94,pace:116},
     {activity:10,topic:'Urban Trees',score:93,pace:133}
    ],practiceWords:['Opportunity','Communication','Organisation','Thoughtful','Interests','Locations','Self-discipline','Interaction','Resources','Practical','Reputation','Dependable','Relationships','Advertisement','Absorbing','Suitable','Residents','Littering'],improvementAreas:['Pronounce longer multi-syllable words clearly.','Finish word endings and final consonants distinctly.','Maintain a steady pace without rushing.','Improve word-by-word accuracy and avoid omissions or substitutions.','Keep sentence rhythm natural and pause at punctuation.']};
    report.activities=Array.isArray(report.activities)?report.activities:[];
    report.activities.push({activity:report.activities.reduce((m,x)=>Math.max(m,Number(x.activity)||0),0)+1,topic:String(record.title||'Reading Aloud'),score:Number(record.score),pace:Number(record.wordsPerMinute)||0,date:saved.date,duration:Number(record.duration)||0,transcript:String(record.transcript||'').slice(0,5000),wordsToPractise:Array.isArray(record.wordsToPractise)?record.wordsToPractise:[]});
    profile.readingAloud=report;profile.readingAloudUpdatedAt=saved.date;
    localStorage.setItem('pt_prof',JSON.stringify(profile));
    window.dispatchEvent(new CustomEvent('pt:reading-aloud-updated'));
   }
  }catch(e){console.warn('Could not update Mukund candidate profile:',e)}
 }
}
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
 if(file.type.startsWith('video/'))throw new Error('This version needs an audio file. Export the video audio as MP3 or WAV and upload it again.');
 const ctx=new C();try{
  const ab=await file.arrayBuffer();let buf;
  try{buf=await ctx.decodeAudioData(ab)}catch(e){throw new Error('The browser could not decode this audio. Try MP3 or WAV, and make sure the file is not corrupted.')}
  const target=16000,ratio=buf.sampleRate/target,len=Math.floor(buf.length/ratio),mono=new Float32Array(len);
  for(let i=0;i<len;i++){const pos=i*ratio,idx=Math.floor(pos),frac=pos-idx;let sum=0,count=0;for(let ch=0;ch<buf.numberOfChannels;ch++){const d=buf.getChannelData(ch);sum+=(d[idx]||0)*(1-frac)+(d[Math.min(idx+1,d.length-1)]||0)*frac;count++}mono[i]=sum/count}
  let energy=0,frames=0,silent=0,longest=0,current=0;const frame=320,threshold=0.012;
  for(let i=0;i<mono.length;i+=frame){let sum=0,end=Math.min(i+frame,mono.length);for(let j=i;j<end;j++)sum+=mono[j]*mono[j];const level=Math.sqrt(sum/Math.max(1,end-i));energy+=level;frames++;if(level<threshold){silent++;current+=end-i;longest=Math.max(longest,current)}else current=0}
  const silenceRatio=frames?silent/frames:0,meanLevel=frames?energy/frames:0;
  if(buf.duration<1)throw new Error('Recording is too short. Please upload at least a few seconds of speech.');
  if(meanLevel<0.003)throw new Error('The recording appears silent or its volume is too low. Check your microphone and upload a clearer recording.');
  return {audio:mono,duration:buf.duration,meanLevel,silenceRatio,longestSilence:longest/target};
 }finally{await ctx.close()}
}
async function transcribe(file,msg){
 const p=await loadModel('speech',msg),decoded=await decodeAudio(file);
 status(msg,'Transcribing speech locally on your device. Keep this tab open…');
 const out=await p(decoded.audio,{sampling_rate:16000,language:'english',task:'transcribe',chunk_length_s:20,stride_length_s:4});
 const text=(Array.isArray(out)?out[0]?.text:out?.text)||'';
 if(!text.trim())throw new Error('The speech model returned an empty transcript. Check the recording volume, language and audio quality, then try again.');
 return {text:text.trim(),duration:decoded.duration,meanLevel:decoded.meanLevel,silenceRatio:decoded.silenceRatio,longestSilence:decoded.longestSilence};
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
 const file=el('input',{type:'file',accept:'audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/mp4,audio/m4a,audio/webm,audio/ogg'}),target=area('Optional: paste the passage or prompt you were asked to speak…',3),msg=note('Upload an audio recording. The local model transcribes it, then the evaluator measures pace, pauses, filler words and (if supplied) target accuracy.');
 const run=btn('Evaluate speaking recording','p',async()=>{
  if(!file.files[0]){status(msg,'Choose an audio file first.',true);return}
  run.disabled=true;
  try{
   const r=await transcribe(file.files[0],msg),tokens=r.text.toLowerCase().match(/[a-z']+/g)||[],words=tokens.length;
   if(words<2)throw new Error('Only '+words+' recognisable word(s) were detected. Please upload a clearer, longer recording.');
   const wpm=r.duration?Math.round(words/(r.duration/60)):0,fillers=tokens.filter(w=>['um','uh','erm','ah','like','basically','actually'].includes(w)).length;
   const match=target.value.trim()?scoreText(target.value,r.text):null,paceLabel=wpm<90?'Slow':wpm>170?'Fast':'Moderate';
   const paceScore=Math.max(0,100-Math.abs(wpm-135)*1.15),pauseScore=Math.max(0,100-r.silenceRatio*100*1.35),fillerRate=fillers/words*100,fillerScore=Math.max(0,100-fillerRate*12);
   const deliveryScore=Math.round(paceScore*.4+pauseScore*.35+fillerScore*.25),overall=match?Math.round(match.score*.4+deliveryScore*.6):deliveryScore;
   const feedback=[];
   feedback.push(wpm<90?'Try speaking a little faster while keeping words clear.':wpm>170?'Slow down slightly and finish each phrase clearly.':'Your speaking pace is within a practical practice range.');
   feedback.push(r.silenceRatio>.35?'There are substantial low-energy pauses. Practise connecting ideas in complete phrases.':'Pause level is within a workable range. Use pauses deliberately between ideas.');
   feedback.push(fillers?'Reduce filler words such as “um”, “uh” and “like”.':'No frequent filler words were detected in the transcript.');
   if(match)feedback.push(match.score<80?'Practise staying closer to the given passage or prompt.':'Your transcript is closely aligned with the supplied target.');
   saveRecord({module:'Speaking',title:file.files[0].name,score:overall,transcript:r.text,duration:r.duration,wordsPerMinute:wpm,pace:paceLabel,silenceRatio:r.silenceRatio,fillerCount:fillers,targetMatch:match?.score??null,source:'local-whisper-delivery-rubric'});
   resultBox(root,'Speaking evaluation','<p><b>Practice score: '+overall+'/100</b></p><p><b>Transcript</b></p><pre style="white-space:pre-wrap">'+esc(r.text)+'</pre><p><b>Duration:</b> '+r.duration.toFixed(1)+' sec &nbsp; <b>Words:</b> '+words+' &nbsp; <b>Pace:</b> '+wpm+' WPM ('+paceLabel+')</p><p><b>Low-energy / pause ratio:</b> '+Math.round(r.silenceRatio*100)+'% &nbsp; <b>Longest detected low-energy stretch:</b> '+r.longestSilence.toFixed(1)+' sec &nbsp; <b>Filler words:</b> '+fillers+'</p>'+(match?'<p><b>Target transcript similarity:</b> '+match.score+'%</p>':'<p class="mu">No target passage was supplied, so passage accuracy was not included in the score.</p>')+'<h4>Improvement feedback</h4><ul>'+feedback.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul><p class="mu">This is a local practice estimate based on transcript and audio activity. It cannot reliably score phoneme-level pronunciation, accent or confidence. Background noise can affect pause detection.</p>');
   status(msg,'Speaking evaluation completed and saved to Local history and Results.');
  }catch(e){status(msg,'Speaking evaluation failed: '+e.message,true)}
  finally{run.disabled=false}
 });
 root.append(field('Audio recording (MP3 or WAV recommended)',file),field('Expected passage / speaking prompt (optional)',target),el('div',{class:'tools'},[run]),msg);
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