// Makes the tracker's AI features work outside claude.ai by calling your own /api/claude endpoint.
(function () {
  const norm = p => (typeof p === 'string' ? [{ role: 'user', content: p }] : p);
  const searchIntent = /\b(latest|current|today|recent|news|hiring|recruitment|openings|vacanc|202[5-9]|this week|this month|search|look up|research|company updates|market trends|live)\b/i;
  async function enrichForWeb(messages, force) {
    const last = [...messages].reverse().find(m => m && m.role === 'user');
    const raw = String(last && last.content || '');\n    const studentText = raw.match(/Student says:\\s*([\\s\\S]*)$/i);\n    const query = String(studentText ? studentText[1] : raw).replace(/<[^>]*>/g, ' ').slice(0, 260);
    if (!query || !(force || searchIntent.test(query))) return { messages, searched: false };
    try {
      const r = await fetch('/api/web-search', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query })
      });
      const data = await r.json().catch(() => ({}));
      const items = Array.isArray(data.items) ? data.items : [];
      if (!r.ok || !items.length) return { messages, searched: false };
      const context = 'Live web search results (provider: ' + (data.provider || 'web search') + '). Use these as current evidence, distinguish facts from inference, and cite the source URLs in your answer.\n' +
        items.map((x, i) => (i + 1) + '. ' + x.title + '\n' + x.snippet + '\nSource: ' + x.link).join('\n\n');
      return { messages: messages.concat([{ role: 'user', content: 'Use these live search results when answering the preceding request. Do not invent details or sources.\n\n' + context }]), searched: true };
    } catch (e) { return { messages, searched: false }; }
  }
  async function call(messages, webSearch) {
    const enriched = await enrichForWeb(messages, webSearch);
    const r = await fetch('/api/claude', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: enriched.messages, webSearch: !!webSearch || enriched.searched })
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
  async function callOpenAI(messages, onText, webSearch) {
    const enriched = await enrichForWeb(messages, webSearch);
    const r = await fetch('/api/openai', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: enriched.messages })
    });
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      const e = new Error(d.error || 'ChatGPT API error');
      e.code = r.status === 429 ? 'rate_limited' : 'error';
      throw e;
    }
    if (!r.body || !r.body.getReader) throw new Error('This browser does not support streamed responses.');
    const reader = r.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '', answer = '', streamError = '';
    const processFrame = frame => {
      const lines = frame.split(/\\r?\\n/);
      const eventName = (lines.find(x => x.startsWith('event:')) || '').slice(6).trim();
      const dataLine = lines.find(x => x.startsWith('data:'));
      if (!dataLine) return;
      let data = {};
      try { data = JSON.parse(dataLine.slice(5).trim()); } catch (e) { return; }
      if (eventName === 'delta') {
        answer += data.text || '';
        if (onText) { try { onText({ text: answer }); } catch (e) {} }
      } else if (eventName === 'error') streamError = data.error || 'ChatGPT stream failed';
    };
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      buffer += decoder.decode(part.value, { stream: true });
      const frames = buffer.split(/\\r?\\n\\r?\\n/);
      buffer = frames.pop() || '';
      frames.forEach(processFrame);
    }
    if (buffer.trim()) processFrame(buffer);
    if (streamError) throw new Error(streamError);
    return answer;
  }
  const openai = async (p, o) => {
    const text = await callOpenAI(norm(p), o && o.onText, o && o.webSearch);
    return { text };
  };
  openai.json = async (p, o) => {
    const t = (await callOpenAI(norm(p), null, o && o.webSearch)).replace(/```json|```/g, '').trim();
    try { return JSON.parse(t); } catch (e) {}
    const a = t.indexOf('['), b = t.lastIndexOf(']');
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new Error('Bad JSON');
  };
  openai.limits = async () => ({ webSearch: true });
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
    link.style.cssText = 'position:fixed;left:18px;right:auto;bottom:18px;z-index:9;background:#155eef;color:#fff;padding:10px 13px;border-radius:12px;text-decoration:none;font:600 13px system-ui;box-shadow:0 4px 18px #0003;max-width:calc(100vw - 36px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    document.body.appendChild(link);
  });
})();
