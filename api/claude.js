// Vercel serverless function: /api/claude
// Set ANTHROPIC_API_KEY in Vercel Project Settings > Environment Variables.
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(500).json({ error: 'ANTHROPIC_API_KEY is not set on the server' });
  try {
    const { messages, webSearch, system } = req.body || {};
    if (!Array.isArray(messages) || !messages.length || messages.length > 20 || JSON.stringify(messages).length > 24000 || (system && String(system).length > 6000)) {
      return res.status(400).json({ error: 'Bad request' });
    }
    const clean = messages.slice(-12).map(m => ({
      role: m && m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m && m.content || '').slice(0, 5000)
    })).filter(m => m.content.trim());
    if (!clean.length) return res.status(400).json({ error: 'Empty conversation' });
    const body = {
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
      max_tokens: 1500,
      system: system ? String(system).slice(0, 6000) : undefined,
      messages: clean
    };
    if (webSearch) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }];
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify(body)
    });
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json({ error: (data.error && data.error.message) || 'API error' });
    const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n');
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(500).json({ error: 'Server error' });
  }
};
