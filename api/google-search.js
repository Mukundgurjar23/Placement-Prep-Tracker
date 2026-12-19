// Server-side Google Custom Search proxy. Keep credentials in Vercel Environment Variables.
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.GOOGLE_API_KEY;
  const cx = process.env.GOOGLE_CX;
  if (!key || !cx) return res.status(503).json({ error: 'Google Search is not configured on the server.' });
  try {
    const query = String((req.body || {}).query || '').trim().slice(0, 300);
    if (!query) return res.status(400).json({ error: 'A search query is required.' });
    const url = new URL('https://www.googleapis.com/customsearch/v1');
    url.search = new URLSearchParams({ num: '5', key, cx, q: query }).toString();
    const upstream = await fetch(url);
    const data = await upstream.json();
    if (!upstream.ok) return res.status(upstream.status).json({ error: data.error?.message || 'Google Search failed.' });
    return res.status(200).json({ items: (data.items || []).slice(0, 5).map(x => ({ title: x.title, snippet: x.snippet, link: x.link })) });
  } catch (e) {
    return res.status(500).json({ error: 'Search service error.' });
  }
};
