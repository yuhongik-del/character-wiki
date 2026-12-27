/* Storage. Visitors read data/wiki.json and img/ from the site.
   The owner writes through the GitHub API with a key kept in this browser.
   One save is one commit: images wait as loose blobs until the page that uses them is saved. */
const GH = (() => {
  const repo = 'yuhongik-del/character-wiki', branch = 'main', file = 'data/wiki.json', me = { name: 'DD__h58', email: 'yuhongik-del@users.noreply.github.com' };
  const get = k => { try { return localStorage.getItem(k) } catch { return null } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch {} };
  const KEY = 'wiki-key', WAIT = 'wiki-pending';
  let key = get(KEY), head = '', wait = JSON.parse(get(WAIT) || '{}');   // wait: image id -> blob sha, not committed yet
  const local = {};                                                       // image id -> object URL on this device
  const path = id => 'img/' + id.replace(/-(webp|jpg|png|gif)$/, '.$1');
  const enc = b => new Promise((y, n) => { const r = new FileReader(); r.onload = () => y(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = n; r.readAsDataURL(b) });

  const api = async (url, body, o = {}) => {
    const r = await fetch('https://api.github.com/repos/' + repo + url, { cache: 'no-store', method: o.method || (body ? 'POST' : 'GET'), headers: { Authorization: 'Bearer ' + (o.key || key), Accept: o.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, body: body && JSON.stringify(body) });
    if (r.ok) return o.raw ? r : r.json();
    const t = await r.text().catch(() => '');
    throw { status: r.status, code: r.status === 401 ? 'signed_out' : r.status === 429 || /rate limit/i.test(t) ? 'rate_limited' : r.status === 403 || r.status === 404 ? 'denied' : r.status === 413 ? 'too_large' : /fast.forward/i.test(t) || r.status === 409 ? 'conflict' : url === '/git/trees' && r.status === 422 ? 'missing' : 'failed' } };

  const latest = async () => { const sha = (await api('/git/ref/heads/' + branch)).object.sha; return { sha, data: await (await api(`/contents/${file}?ref=${sha}`, null, { raw: 1 })).json() } };
  const pull = async () => { const n = await latest(); head = n.sha; out.onData(n.data); return n };

  // Read the newest version, apply the edit, commit. Start over if someone else committed in between.
  const change = async (edit, message, drop = []) => {
    for (let i = 0; ; i++) {
      const { sha, data } = await latest(); edit(data);
      const text = JSON.stringify(data, null, 1), use = Object.keys(wait).filter(id => text.includes(id));
      const tree = [{ path: file, mode: '100644', type: 'blob', content: text }, ...use.map(id => ({ path: path(id), mode: '100644', type: 'blob', sha: wait[id] })), ...drop.filter(id => !text.includes(id)).map(id => ({ path: path(id), mode: '100644', type: 'blob', sha: null }))];
      const base = (await api('/git/commits/' + sha)).tree.sha, t = await api('/git/trees', { base_tree: base, tree });
      const c = await api('/git/commits', { message, tree: t.sha, parents: [sha], author: me, committer: me });
      try { await api('/git/refs/heads/' + branch, { sha: c.sha, force: false }, { method: 'PATCH' }) }
      catch (e) { if (e.code === 'conflict' && i < 3) continue; throw e }
      head = c.sha; for (const id of use) delete wait[id]; put(WAIT, JSON.stringify(wait)); out.onData(data); return } };

  const db = { pull, change, doc: p => { const [col, id] = p.split('/'), rest = d => (d[col] ||= []).filter(x => x.id !== id); return {
    set: v => change(d => { const l = d[col] ||= [], i = l.findIndex(x => x.id === id), n = { id, ...v }; i < 0 ? l.push(n) : l[i] = n }, 'Save ' + (v.name || v.title || 'settings')),
    delete: () => change(d => { d[col] = rest(d) }, 'Delete a page') } } };

  const assets = {
    async upload(b) {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(10)), x => (x % 36).toString(36)).join('') + '-' + { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif' }[b.type];
      wait[id] = (await api('/git/blobs', { content: await enc(b), encoding: 'base64' })).sha; put(WAIT, JSON.stringify(wait)); local[id] = URL.createObjectURL(b); return id },
    async list() { const t = (await api(`/git/trees/${head}?recursive=1`)).tree.filter(f => /^img\/.+\.(webp|jpg|png|gif)$/.test(f.path)); return { assets: t.map(f => ({ id: f.path.slice(4).replace('.', '-'), sizeBytes: f.size })), usage: { files: t.length, bytes: t.reduce((a, f) => a + f.size, 0), maxBytes: 1e9 } } },
    delete: ids => change(() => {}, 'Delete unused images', ids) };

  const downloads = { async save({ filename, data }) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 9000) } };

  const out = { repo, db, assets, downloads, owner: !!key, onData() {},
    // The owner reads images at the exact commit, so new ones show before the site has rebuilt.
    src: id => local[id] || (out.owner && head ? `https://raw.githubusercontent.com/${repo}/${head}/${path(id)}` : path(id)),
    async load(used) {
      if (!out.owner) { const r = await fetch(file, { cache: 'no-cache' }); if (!r.ok) throw r; return out.onData(await r.json()) }
      await pull(); const u = used?.() || '';
      for (const id in wait) if (!u.includes(id)) delete wait[id]; put(WAIT, JSON.stringify(wait));
      await Promise.all(Object.entries(wait).map(async ([id, sha]) => { try { local[id] = URL.createObjectURL(await (await api('/git/blobs/' + sha, null, { raw: 1 })).blob()) } catch {} })) },
    async signIn(k) { await api('/git/blobs', { content: 'key check', encoding: 'utf-8' }, { key: k }); put(KEY, k) },
    signOut() { put(KEY, null) } };
  return out;
})();
