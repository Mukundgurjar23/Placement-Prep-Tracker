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
  async function callOpenAI(messages) {
    const r = await fetch('/api/openai', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = new Error(d.error || 'ChatGPT API error');
      e.code = r.status === 429 ? 'rate_limited' : 'error';
      throw e;
    }
    return d.text || '';
  }
  const openai = async (p, o) => {
    const text = await callOpenAI(norm(p));
    if (o && o.onText) { try { o.onText({ text }); } catch (e) {} }
    return { text };
  };
  openai.json = async (p) => {
    const t = (await callOpenAI(norm(p))).replace(/```json|```/g, '').trim();
    try { return JSON.parse(t); } catch (e) {}
    const a = t.indexOf('['), b = t.lastIndexOf(']');
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new Error('Bad JSON');
  };
  openai.limits = async () => ({ webSearch: false });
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
  window.claude = { use: async n => (n === 'sample' ? sample : n === 'openai' ? openai : n === 'downloads' ? downloads : null) };
  document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('aptitudeChapterPracticeLink')) return;
    const link = document.createElement('a');
    link.id = 'aptitudeChapterPracticeLink';
    link.href = '/aptitude-practice.html';
    link.textContent = '📘 Aptitude: 50 Questions / Chapter';
    link.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:99999;background:#155eef;color:#fff;padding:12px 16px;border-radius:12px;text-decoration:none;font:600 14px system-ui;box-shadow:0 4px 18px #0003';
    document.body.appendChild(link);
  });
})();
