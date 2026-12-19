// Makes the tracker's AI features work outside claude.ai by calling your own /api/claude endpoint.
(function () {
  const norm = p => (typeof p === 'string' ? [{ role: 'user', content: p }] : p);
  async function call(messages, webSearch) {
    const r = await fetch('/api/claude', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages, webSearch: !!webSearch })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = new Error(d.error || 'AI error');
      e.code = r.status === 429 ? 'rate_limited' : 'error';
      throw e;
    }
    return d.text || '';
  }
  const sample = async (p, o) => {
    const text = await call(norm(p), o && o.webSearch);
    if (o && o.onText) { try { o.onText({ text }); } catch (e) {} }
    return { text };
  };
  sample.json = async (p, o) => {
    const t = (await call(norm(p), o && o.webSearch)).replace(/```json|```/g, '').trim();
    try { return JSON.parse(t); } catch (e) {}
    const a = t.indexOf('['), b = t.lastIndexOf(']');
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new Error('Bad JSON');
  };
  sample.limits = async () => ({ webSearch: true });
  const downloads = {
    save: async ({ filename, data }) => {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const u = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = u; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 1000);
    }
  };
  // Shared Community bank and Students database require a separate database connection.
  window.claude = { use: async n => (n === 'sample' ? sample : n === 'downloads' ? downloads : null) };
})();
