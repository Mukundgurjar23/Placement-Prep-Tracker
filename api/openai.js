// Vercel serverless function: /api/openai
// Configure OPENAI_API_KEY in Vercel Project Settings > Environment Variables.
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return res.status(500).json({ error: 'OPENAI_API_KEY is not set on the server. Add it in Vercel Environment Variables.' });
  try {
    const { messages } = req.body || {};
    if (!Array.isArray(messages) || !messages.length || JSON.stringify(messages).length > 30000) {
      return res.status(400).json({ error: 'Bad request' });
    }
    const input = messages.slice(-10).map(m => ({
      role: ['assistant', 'system', 'developer'].includes(m.role) ? (m.role === 'system' ? 'developer' : m.role) : 'user',
      content: String(m.content).slice(0, 12000)
    }));
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'authorization': 'Bearer ' + key
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-6.3-astra',
        input,
        max_output_tokens: 1500,
        store: false
      })
    });
    const data = await response.json();
    if (!response.ok) {
      const message = data.error && data.error.message;
      return res.status(response.status).json({ error: message || 'OpenAI API error' });
    }
    const text = (data.output || [])
      .filter(item => item.type === 'message')
      .flatMap(item => item.content || [])
      .filter(part => part.type === 'output_text')
      .map(part => part.text)
      .join('\n');
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(500).json({ error: 'OpenAI service error' });
  }
};
