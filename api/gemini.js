// Vercel serverless function: /api/gemini
// Configure GEMINI_API_KEY in Vercel Environment Variables to enable Gemini.
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: 'Gemini is not configured yet. Add GEMINI_API_KEY in Vercel Environment Variables.' });
  try {
    const { messages } = req.body || {};
    if (!Array.isArray(messages) || !messages.length || messages.length > 20 || JSON.stringify(messages).length > 30000) {
      return res.status(400).json({ error: 'Bad request' });
    }
    const contents = messages.filter(m => m && m.role !== 'system' && m.role !== 'developer').slice(-12).map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(m.content || '').slice(0, 12000) }]
    }));
    const system = messages.filter(m => m && (m.role === 'system' || m.role === 'developer')).map(m => String(m.content || '')).join('\n').slice(0, 8000);
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        contents,
        generationConfig: { maxOutputTokens: 1500, temperature: 0.5 }
      })
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return res.status(upstream.status).json({ error: data.error && data.error.message || 'Gemini API error (' + upstream.status + ')' });
    const text = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts || []).map(p => p.text || '').join('');
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(500).json({ error: e && e.message || 'Gemini service error' });
  }
};
