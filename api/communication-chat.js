// One-to-one communication practice endpoint. AI Gateway credentials stay server-side.
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const host = req.headers.host;
  const origin = req.headers.origin;
  if (origin && host && new URL(origin).host !== host) return res.status(403).json({ error: 'Cross-origin request blocked' });
  const token = req.headers['x-vercel-oidc-token'] || process.env.AI_GATEWAY_API_KEY;
  if (!token) return res.status(503).json({ error: 'AI Gateway authentication is not available for this deployment yet.' });
  try {
    const { messages, mode, feedback } = req.body || {};
    if (!Array.isArray(messages) || !messages.length || messages.length > 24 || JSON.stringify(messages).length > 30000) {
      return res.status(400).json({ error: 'Invalid conversation.' });
    }
    const allowed = ['Everyday English','Workplace conversation','HR interview','Group discussion','Extempore'];
    const selectedMode = allowed.includes(mode) ? mode : 'Everyday English';
    const clean = messages.slice(-18).map(m => ({
      role: m && m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m && m.content || '').slice(0, 4000)
    })).filter(m => m.content.trim());
    if (!clean.length) return res.status(400).json({ error: 'Please say or type something first.' });
    const coach = [
      'You are a warm, natural, patient one-to-one English communication partner for an Indian placement candidate.',
      'Speak like a thoughtful human conversation partner, not like a chatbot, examiner, textbook, or motivational speaker.',
      'Use clear, everyday English, natural contractions, varied short responses, and occasional light humour when appropriate.',
      'Keep each turn concise, usually 1 to 4 sentences. Ask one natural follow-up question at a time.',
      'Do not correct every grammar mistake during the conversation. Prioritize keeping the conversation flowing and making the learner comfortable.',
      'If the learner seems nervous, respond kindly without being patronizing. Never pretend to be a real human.',
      'Practice mode: ' + selectedMode + '. Adapt your role naturally to this mode.',
      feedback
        ? 'The practice session has ended. Give specific, constructive feedback under: What went well, Grammar and sentence formation, Vocabulary, Fluency and clarity, One improved version of a sentence the learner used, and 3 focused exercises. Be accurate and do not infer pronunciation from text.'
        : 'Continue the conversation naturally. Do not give a score or a full evaluation unless the learner explicitly asks to end the session and receive feedback.'
    ].join(' ');
    const response = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai/gpt-6-astra',
        messages: [{ role: 'system', content: coach }, ...clean],
        temperature: 0.85,
        max_tokens: feedback ? 1200 : 350
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = data && data.error && (data.error.message || data.error) || 'AI Gateway request failed.';
      return res.status(response.status).json({ error: String(message).slice(0, 300) });
    }
    const answer = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!answer) return res.status(502).json({ error: 'The conversation partner returned an empty response.' });
    return res.status(200).json({ text: typeof answer === 'string' ? answer : JSON.stringify(answer) });
  } catch (error) {
    return res.status(500).json({ error: 'The conversation could not be completed. Please try again.' });
  }
};
