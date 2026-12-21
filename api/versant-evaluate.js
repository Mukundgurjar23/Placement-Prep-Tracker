module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const { mimeType, data, assessmentType, reference, fileName } = req.body || {};
    const allowed = /^(audio\/(mpeg|mp3|mp4|wav|x-wav|aac|ogg|flac|webm|3gpp)|video\/(mp4|webm))$/i;
    if (!mimeType || !allowed.test(mimeType) || typeof data !== 'string' || !data.length || data.length > 4200000)
      return res.status(400).json({ error: 'Unsupported media or file too large. Use supported audio/video up to 3 MB.' });
    const task = String(assessmentType || 'general').slice(0,40);
    const ref = String(reference || '(No reference supplied. Evaluate as an open speaking response.)').slice(0,7000);
    const name = String(fileName || 'recording').slice(0,150);

    // Full acoustic evaluation when Gemini is configured.
    if (process.env.GEMINI_API_KEY) {
      const prompt = 'You are a careful English speaking-practice evaluator. Listen to the attached audio/video itself, not just a supplied transcript. This is a practice assessment, never an official Pearson Versant score.\n' +
        'Assessment type: ' + task + '\nReference passage/question: ' + ref + '\nFile name: ' + name + '\n' +
        'For reading aloud, compare spoken words with reference and identify exact omissions, substitutions, insertions and audible mispronunciations. For open responses, assess relevance, organisation, grammar, vocabulary and clarity. Assess pronunciation, fluency, pace and pauses from audio. If unclear, mark Not assessable. Do not invent transcript or errors. Return ONLY JSON: ' +
        '{"overall_score":0,"word_accuracy":"score/10 and reason or Not assessable","pronunciation":"score/10 and audible observations or Not assessable","fluency":"score/10 and reason","pace":"score/10 and reason","pauses":"score/10 and reason","clarity":"score/10 and reason","grammar_vocabulary":"score/10 and reason","transcript":"best-effort user speech transcript","word_comparison":"exact omissions/substitutions/insertions for reading or repeat tasks; otherwise content comparison","strengths":["specific evidence-based strength"],"improvements":["actionable improvement"],"pronunciation_drills":["word or sound and practice instruction"],"next_goal":"one measurable next-practice goal"}. Scores are estimates based on this recording only.';
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(process.env.GEMINI_API_KEY), {
        method:'POST', headers:{'content-type':'application/json'},
        body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt},{inlineData:{mimeType,data}}]}],generationConfig:{temperature:0.2,maxOutputTokens:2200,responseMimeType:'application/json'}})
      });
      const result = await upstream.json().catch(()=>({}));
      if (!upstream.ok) return res.status(upstream.status).json({error:result.error?.message || 'Gemini audio evaluation failed.'});
      const raw=(result.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('').trim();
      if(!raw)return res.status(502).json({error:'The AI returned an empty evaluation. Please retry.'});
      try { return res.status(200).json({evaluation:JSON.parse(raw),evaluationMode:'audio-aware'}); }
      catch(e) { return res.status(502).json({error:'The AI response could not be parsed. Please retry.'}); }
    }

    // Existing OpenAI key fallback: transcribe audio, then assess language accuracy.
    // Acoustic criteria are explicitly marked not assessable from transcript alone.
    if (!process.env.OPENAI_API_KEY) return res.status(503).json({error:'Add GEMINI_API_KEY or OPENAI_API_KEY in Vercel Environment Variables to enable speaking evaluation.'});
    if (mimeType.startsWith('video/')) return res.status(503).json({error:'Video upload and local playback are available. For AI evaluation of video recordings, add GEMINI_API_KEY in Vercel Environment Variables. Audio files can be evaluated using the existing OpenAI key.'});
    const bytes=Buffer.from(data,'base64');
    const form=new FormData();
    form.append('file',new Blob([bytes],{type:mimeType}),name);
    form.append('model','whisper-1');
    form.append('language','en');
    const transcription=await fetch('https://api.openai.com/v1/audio/transcriptions',{method:'POST',headers:{authorization:'Bearer '+process.env.OPENAI_API_KEY},body:form});
    const transcribed=await transcription.json().catch(()=>({}));
    if(!transcription.ok)return res.status(transcription.status).json({error:transcribed.error?.message||'Audio transcription failed.'});
    const transcript=String(transcribed.text||'').slice(0,12000);
    if(!transcript.trim())return res.status(422).json({error:'No clear speech was detected. Try a louder or clearer recording.'});
    const evalPrompt='Act as a strict English speaking-practice evaluator. This assessment uses an automatic speech transcript, not the original audio. Do not infer pronunciation, accent, speaking pace, pauses, or voice clarity from text. Mark those criteria NOT ASSESSABLE FROM TRANSCRIPT. Compare the transcript with the reference for reading/repeat tasks. Task: '+task+'\nReference: '+ref+'\nTranscript: '+transcript+'\nReturn ONLY JSON with fields: overall_score (0-100 based only on assessable language/task criteria), word_accuracy (score/10 for reading/repeat or Not assessable), pronunciation ("NOT ASSESSABLE FROM TRANSCRIPT"), fluency ("NOT ASSESSABLE FROM TRANSCRIPT"), pace ("NOT ASSESSABLE FROM TRANSCRIPT"), pauses ("NOT ASSESSABLE FROM TRANSCRIPT"), clarity ("NOT ASSESSABLE FROM TRANSCRIPT"), grammar_vocabulary (score/10 and reason), transcript (repeat exactly), word_comparison (specific omissions/substitutions/insertions), strengths (array), improvements (array), pronunciation_drills (array of words from transcript/reference to practise, clearly described as practice suggestions, not detected errors), next_goal (one measurable goal). Be honest and evidence-based.';
    const scored=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+process.env.OPENAI_API_KEY},body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-4.1-mini',input:evalPrompt,max_output_tokens:1600,store:false})});
    const scoredData=await scored.json().catch(()=>({}));
    if(!scored.ok)return res.status(scored.status).json({error:scoredData.error?.message||'AI scoring failed.'});
    const raw=(scoredData.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('').trim();
    if(!raw)return res.status(502).json({error:'The AI returned an empty evaluation. Please retry.'});
    let evaluation;try{evaluation=JSON.parse(raw)}catch(e){return res.status(502).json({error:'The AI response could not be parsed. Please retry.'})}
    return res.status(200).json({evaluation,evaluationMode:'transcript-only'});
  } catch(e) { return res.status(500).json({error:e?.message || 'Speaking evaluation service error.'}); }
};
module.exports.config = { api: { bodyParser: { sizeLimit: '5mb' } } };
