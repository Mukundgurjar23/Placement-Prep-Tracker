// Vercel serverless function: /api/openai
// Streams ChatGPT output to the tracker as it is generated.
// Configure OPENAI_API_KEY in Vercel Project Settings > Environment Variables.
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return res.status(500).json({ error: 'OPENAI_API_KEY is not set in Vercel Environment Variables.' });
  try {
    const { messages } = req.body || {};
    if (!Array.isArray(messages) || !messages.length || JSON.stringify(messages).length > 30000) {
      return res.status(400).json({ error: 'Bad request' });
    }
    const input = messages.slice(-10).map(m => ({
      role: ['assistant', 'system', 'developer'].includes(m.role) ? (m.role === 'system' ? 'developer' : m.role) : 'user',
      content: String(m.content).slice(0, 12000)
    }));
    const upstream = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'authorization': 'Bearer ' + key
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-6.3-astra',
        input,
        max_output_tokens: 1500,
        store: false,
        stream: true
      })
    });
    if (!upstream.ok) {
      const data = await upstream.json().catch(() => ({}));
      const message = data.error && data.error.message;
      return res.status(upstream.status).json({ error: message || 'OpenAI API error (' + upstream.status + ')' });
    }
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (res.flushHeaders) res.flushHeaders();
    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let completed = false;
    const send = (event, data) => res.write('event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n');
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        buffer += decoder.decode(part.value, { stream: true });
        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';
        for (const frame of frames) {
          const line = frame.split('\n').find(x => x.startsWith('data:'));
          if (!line) continue;
          const raw = line.slice(5).trim();
          if (!raw || raw === '[DONE]') continue;
          let event;
          try { event = JSON.parse(raw); } catch (e) { continue; }
          if (event.type === 'response.output_text.delta') send('delta', { text: event.delta || '' });
          else if (event.type === 'response.completed') { completed = true; send('done', {}); }
          else if (event.type === 'response.failed' || event.type === 'error') {
            const message = event.error && event.error.message || event.message || 'OpenAI response failed';
            send('error', { error: message });
          }
        }
      }
      if (!completed) send('error', { error: 'The response stream ended before completion. Please try again.' });
    } finally {
      res.end();
      try { reader.releaseLock(); } catch (e) {}
    }
  } catch (e) {
    if (!res.headersSent) return res.status(500).json({ error: e && e.message || 'OpenAI service error' });
    try { res.write('event: error\ndata: ' + JSON.stringify({ error: e && e.message || 'OpenAI stream interrupted' }) + '\n\n'); } catch (x) {}
    return res.end();
  }
};
