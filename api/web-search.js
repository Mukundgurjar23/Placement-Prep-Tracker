// Public web-search proxy for the Placement Prep Tracker.
// Uses DuckDuckGo's HTML results endpoint. No Google ID, API key, or browser secret is required.
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const query = String((req.body || {}).query || '').trim().slice(0, 300);
    if (!query) return res.status(400).json({ error: 'A search query is required.' });
    const url = 'https://html.duckduckgo.com/html/?' + new URLSearchParams({ q: query });
    const upstream = await fetch(url, {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; PlacementPrepTracker/1.0)' },
      signal: AbortSignal.timeout(9000)
    });
    if (!upstream.ok) return res.status(502).json({ error: 'The web search provider is temporarily unavailable.' });
    const html = await upstream.text();
    const decode = s => String(s || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
      .replace(/\s+/g, ' ').trim();
    const items = [];
    const re = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let match;
    while ((match = re.exec(html)) && items.length < 6) {
      let link = match[1].replace(/&amp;/g, '&');
      const uddg = link.match(/[?&]uddg=([^&]+)/);
      if (uddg) { try { link = decodeURIComponent(uddg[1]); } catch (e) {} }
      if (!/^https?:\/\//i.test(link)) continue;
      const after = html.slice(re.lastIndex, re.lastIndex + 1800);
      const sm = after.match(/class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/[^>]+>/i);
      items.push({ title: decode(match[2]), snippet: sm ? decode(sm[1]) : '', link });
    }
    return res.status(200).json({ provider: 'DuckDuckGo', items });
  } catch (e) {
    return res.status(502).json({ error: 'Live web search failed. Please try again.' });
  }
};
