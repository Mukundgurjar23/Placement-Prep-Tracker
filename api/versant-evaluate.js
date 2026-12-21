module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: 'Add GEMINI_API_KEY in Vercel Environment Variables to enable speaking evaluation.' });
  try {
    const { mimeType, data, assessmentType, reference, fileName } = req.body || {};
    const allowed = /^(audio\/(mpeg|mp3|mp4|wav|x-wav|aac|ogg|flac|webm|3gpp)|video\/(mp4|webm))$/i;
    if (!mimeType || !allowed.test(mimeType) || typeof data !== 'string' || !data.length || data.length > 19000000)
      return res.status(400).json({ error: 'Unsupported media or file too large. Use MP3, M4A, WAV, AAC, OGG, FLAC, WebM audio or MP4/WebM video up to 14 MB.' });
    const prompt = 'You are a careful English speaking-practice evaluator. Listen to the attached audio/video itself, not just a supplied transcript. This is a practice assessment, never an official Pearson Versant score.\n' +
      'Assessment type: ' + String(assessmentType || 'general').slice(0,40) + '\n' +
      'Reference passage/question: ' + String(reference || '(No reference supplied. Evaluate as an open speaking response.)').slice(0,7000) + '\n' +
      'File name: ' + String(fileName || 'recording').slice(0,150) + '\n' +
      'For reading aloud, compare spoken words with reference and identify exact omissions, substitutions, insertions and audible mispronunciations. For open responses, assess relevance, organisation, grammar, vocabulary and clarity. Assess pronunciation, fluency, pace and pauses from audio. If unclear, mark Not assessable. Do not invent transcript or errors. Return ONLY JSON: ' +
      '{"overall_score":0,"word_accuracy":"score/10 and reason or Not assessable","pronunciation":"score/10 and audible observations or Not assessable","fluency":"score/10 and reason","pace":"score/10 and reason","pauses":"score/10 and reason","clarity":"score/10 and reason","grammar_vocabulary":"score/10 and reason","transcript":"best-effort user speech transcript","word_comparison":"exact omissions/substitutions/insertions for reading or repeat tasks; otherwise content comparison","strengths":["specific evidence-based strength"],"improvements":["actionable improvement"],"pronunciation_drills":["word or sound and practice instruction"],"next_goal":"one measurable next-practice goal"}. Scores are estimates based on this recording only.';
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key), {
      method:'POST', headers:{'content-type':'application/json'},
      body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt},{inlineData:{mimeType,data}}]}],generationConfig:{temperature:0.2,maxOutputTokens:2200,responseMimeType:'application/json'}})
    });
    const result = await upstream.json().catch(()=>({}));
    if (!upstream.ok) return res.status(upstream.status).json({error:result.error?.message || 'Gemini audio evaluation failed.'});
    const raw=(result.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('').trim();
    if(!raw)return res.status(502).json({error:'The AI returned an empty evaluation. Please retry.'});
    let evaluation;try{evaluation=JSON.parse(raw)}catch(e){return res.status(502).json({error:'The AI response could not be parsed. Please retry.'})}
    return res.status(200).json({evaluation});
  } catch(e) { return res.status(500).json({error:e?.message || 'Speaking evaluation service error.'}); }
};
module.exports.config = { api: { bodyParser: { sizeLimit: '20mb' } } };
