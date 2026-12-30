{
const $ = i => document.getElementById(i), main = $('main');
const h = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const clone = o => JSON.parse(JSON.stringify(o));
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => 'abcdefghijklmnopqrstuvwxyz234567'[b & 31]).join('');
const blob = id => GH.src(String(id).replace(/[^\w-]/g, ''));
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch {} } };
const COLS = ['characters', 'works', 'worlds', 'site'];
const NAME = "DD__h58's character wiki", INSTA = 'https://www.instagram.com/dd__h58/', BASE = '#c2148a', INK = '#1f1740';
const KIND = { get concept() { return T('Concept art') }, get illust() { return T('Illustration') }, get sketch() { return T('Sketch') }, get comic() { return T('Comic') } };
const WORD = { characters: 'character', works: 'work', worlds: 'world' };
const D = { characters: [], works: [], worlds: [], site: [] };   // live documents: {id, ...fields}
const RAW = { characters: [], works: [], worlds: [], site: [] };   // as saved, with both languages
const local = () => { for (const c of COLS) D[c] = RAW[c].map(x => loc(x, RAW[c])) };
const raw = (col, id) => RAW[col].find(x => x.id === id);
let db, assets, downloads, live = new Set(), failed = '', E = null, shots = [], at = 0, usage = null;
const F = Object.assign({ world: '', tag: '', sort: '', kind: '' }, store.get('filters2'));

const ICON = { pause: 'M9 5v14M15 5v14', play: 'M8 5l11 7-11 7z', up: 'm6 11 6-6 6 6M12 5v14', down: 'm6 13 6 6 6-6M12 19V5', left: 'm11 6-6 6 6 6M5 12h14', right: 'm13 6 6 6-6 6M19 12H5', x: 'M6 6l12 12M18 6 6 18', plus: 'M12 5v14M5 12h14', pen: 'M4 20l1-4L16.500 4.500a2.100 2.100 0 0 1 3 3L8 19z' };
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

/* ---------- lookups ---------- */
const find = (col, id) => D[col].find(x => x.id === id);
const site = () => find('site', 'main') || {};
const HEX = /^#[0-9a-f]{6}$/i, color = c => HEX.test(c) ? c : HEX.test(site().color) ? site().color : BASE;
const on = c => { const n = parseInt(color(c).slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 140 ? INK : '#ffffff' };
const recent = (a, b) => (b.updated || 0) - (a.updated || 0);
const href = (col, id) => '#' + { characters: 'c-', works: 'w-', worlds: 'p-' }[col] + id;
const nm = x => x.name || x.title || T('Untitled');
const names2 = x => [nm(x), tr(nm(x)), x.ko?.name, x.ko?.title].filter(Boolean).map(n => n.trim().toLowerCase());
const byName = n => { for (const c of ['characters', 'worlds', 'works']) { const x = RAW[c].find(x => names2(x).includes(n.trim().toLowerCase())); if (x) return [c, x] } };
const date = t => t ? new Date(t).toLocaleDateString(L('en-US', 'ko-KR'), { year: 'numeric', month: 'long', day: 'numeric' }) : '';

/* ---------- wiki text ---------- */
const inline = s => s
  .replace(/!\[([^\]]*)\]\(img:([\w-]+)\)/g, (_, c, id) => `<figure><button data-a="zoom" data-v="${id}"><img src="${blob(id)}" alt="${c}" loading="lazy"></button>${c ? `<figcaption>${c}</figcaption>` : ''}</figure>`)
  .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, n, t) => {
    const raw = n.replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c)), f = byName(raw);
    return f ? `<a href="${href(f[0], f[1].id)}">${t || n}</a>` : assets ? `<button class="miss" data-a="new" data-v="characters" data-name="${n}" title="${T('This page does not exist yet. Select to create it')}">${t || n}</button>` : (t || n) })
  .replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
  .replace(/\|\|(.+?)\|\|/g, '<span class="sp" role="button" tabindex="0" data-a="spoil" aria-label="' + T('Show spoiler') + '">$1</span>')
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/~~(.+?)~~/g, '<s>$1</s>').replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>');
const rich = src => h(src).split(/\n{2,}/).map(b => {
  let out = "", list = [], para = [], quote = [];
  const flush = () => {
    if (para.length) { const t = inline(para.join('<br>')); out += /<figure/.test(t) ? `<div>${t}</div>` : `<p>${t}</p>` }
    if (list.length) out += `<ul>${list.map(l => `<li>${inline(l)}</li>`).join('')}</ul>`;
    if (quote.length) out += `<blockquote>${inline(quote.join('<br>'))}</blockquote>`;
    para.length = list.length = quote.length = 0 };
  for (const l of b.split('\n')) {
    const add = (arr, v) => { if (!arr.length) flush(); arr.push(v) };
    if (/^#{1,3} /.test(l)) { flush(); out += `<h3>${inline(l.replace(/^#+ /, ''))}</h3>` }
    else if (/^- /.test(l)) add(list, l.slice(2));
    else if (/^&#62; ?/.test(l)) add(quote, l.replace(/^&#62; ?/, ''));
    else if (l.trim()) add(para, l) }
  flush(); return out }).join('');
const secs = x => (x.secs || []).filter(s => s.t || s.b);
const body = x => secs(x).map((s, i) => `<section id="sec${i}">${s.t ? `<h2>${h(s.t)}</h2>` : ''}${rich(s.b)}</section>`).join('');

/* ---------- pieces ---------- */
const PH = '<span class="ph"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16"/><circle cx="8.500" cy="9.500" r="1.700"/><path d="m3.500 18 5.500-5 3.500 3 4-4.500 4.500 4.500"/></svg></span>';
const skin = c => `--a:${color(c)};--on:${on(c)};--p:${color(c) === BASE ? '#f5a2b4' : `color-mix(in srgb,${color(c)} 40%,#fff)`};--dot:${on(c) === INK ? '#1f174024' : '#0006'}`;
// Main characters stand in a frame. With a see-through picture they are shown whole and step out over the top of it.
const stand = (x, i, tag = 'span', id = '') => { const cut = x.portrait?.cut; return `<${tag} class="pic t${tone(i)}${cut ? ' cut' : ''}"${id}>${cut ? `<img src="${blob(x.portrait.t || x.portrait.id)}" alt="" loading="lazy" style="object-position:${+(x.px ?? 50)}% 0">` : face(x)}</${tag}>` };
const face = (x, full) => { if (!x.portrait) return PH; const p = `${+(x.px ?? 50)}% ${+(x.py ?? 20)}%`; return `<img src="${blob((!full && x.portrait.t) || x.portrait.id)}" alt="" loading="lazy" style="object-position:${p};transform:scale(${+(x.pz ?? 1)});transform-origin:${p}">` };
const fit = (t, max) => `style="font-size:min(${max}px,${(100 / (Math.max(...String(t).split(/\s+/).map(w => [...w].reduce((n, c) => n + (c > '\u1100' ? 1 : .4), 0)), 1))).toFixed(1)}cqw)"`;
const order = () => D.characters.slice().sort((a, b) => (a.created || 0) - (b.created || 0) || (a.id < b.id ? -1 : 1));
const two = n => String(n).padStart(2, '0');
const no = x => two(order().findIndex(c => c.id === x.id) + 1);
const tone = i => [1, 2, 0, 2, 0, 1, 0, 1, 2][i % 9];
const tile = (x, i, n) => `<a class="tile t${tone(i)}" href="${href('characters', x.id)}" data-n="${x.id}" aria-label="${h(nm(x))}" title="${h(nm(x))}"><span class="pic">${face(x)}</span><b>${n}</b></a>`;
const sheet = l => `<div class="sheet">${l.map((x, i) => tile(x, i, two(i + 1))).join('')}</div>`;
const names = l => `<ol class="names">${l.map((x, i) => `<li><a href="${href('characters', x.id)}" data-n="${x.id}"><b>${two(i + 1)}</b><span>${h(nm(x))}</span></a></li>`).join('')}</ol>`;
const people = l => `<div class="rels">${l.map(([x, t], i) => `<a href="${href('characters', x.id)}"><span class="tile t${tone(i)}"><span class="pic">${face(x)}</span></span><h3>${h(nm(x))}</h3>${t ? `<small>${h(t)}</small>` : ''}</a>`).join('')}</div>`;
const art = (w, i) => { const m = (w.imgs || [])[0], n = (w.imgs || []).length; return `<a class="art" href="${href('works', w.id)}"><span class="pic t${tone(i + 1)}">${m ? `<img src="${blob(m.t || m.id)}" alt="" loading="lazy">` : PH}</span><h3>${h(nm(w))}</h3><small>${KIND[w.kind] || ''}${w.kind === 'comic' && w.ep ? ` ${h(w.ep)}` : ''}${n > 1 ? L(`, ${n} images`, `, ${n}장`) : ''}</small></a>` };
const wall = (l, c = '') => `<div class="wall ${c}">${l.map(art).join('')}</div>`;
/* comics stand on a shelf: the spine gets thicker with every page */
const book = (w, i) => { const m = (w.imgs || [])[0], n = (w.imgs || []).length; return `<a class="book c${i % 3}" href="${href('works', w.id)}" style="--d:${30 + Math.min(n, 40) * .7}px"><span class="stand"><span class="vol"><span class="spine">${h(nm(w))}</span><span class="cover pic">${m ? `<img src="${blob(m.t || m.id)}" alt="" loading="lazy">` : PH}</span></span></span><span class="tag"><strong>${h(nm(w))}</strong><small>${h([w.series && w.ep && nm(w) !== L(`Chapter ${w.ep}`, `${w.ep}화`) ? L(`${T('Chapter')} ${w.ep}`, `${w.ep}화`) : '', n ? L(`${n} page${n > 1 ? 's' : ''}`, `${n}쪽`) : ''].filter(Boolean).join(', ') || T('Comic'))}</small></span></a>` };
const books = l => `<div class="shelf" tabindex="-1">${l.map(book).join('')}</div>`;
const add = (col, label, extra = '') => `<button class="go can" data-a="new" data-v="${col}" ${extra}>${ic('plus')}${label}</button>`;
const band = (c, t, inner, btn = '', p = '') => `<section class="b ${c}"><div class="hd"><div><h2 class="sl">${t}</h2>${p ? `<p>${p}</p>` : ''}</div>${btn}</div>${inner}</section>`;
const opts = (list, v) => list.map(([k, t]) => `<option value="${h(k)}"${k === v ? ' selected' : ''}>${h(t)}</option>`).join('');
const gone = () => `<div class="b"><h2>${T('Page not found')}</h2><p class="note">${T('It may have been deleted, or the link has changed.')}</p><a class="btn" href="#characters">${T('See all characters')}</a></div>`;
const foot = () => `<footer class="a"><a class="me" href="${INSTA}" target="_blank" rel="noopener"><img src="avatar.jpg" alt="${T('DD__h58 profile picture')}" width="148" height="148"></a><div><h2>DD__h58</h2><p>${T('The characters, artwork and comics in this wiki are by DD__h58.')}</p><a class="btn go" href="${INSTA}" target="_blank" rel="noopener">${T('Follow on Instagram')}</a></div>${assets ? '' : '<a class="own" href="#manage">' + T('Owner sign-in') + '</a>'}</footer>`;
const editBtn = (col, id) => `<button class="can" data-a="edit" data-v="${col}/${id}">${ic('pen')}${T('Edit')}</button>`;

/* ---------- views ---------- */
const byNewest = (a, b) => (b.created || 0) - (a.created || 0);
const world = (w, i) => { const m = order().filter(c => c.world === w.id);
  return `<section class="b ${i % 2 ? 'k' : ''}"><div class="duo ${i % 2 ? '' : 'rev'}"><div class="side"><h2 class="sl">${h(nm(w))}</h2>${w.line ? `<p>${h(w.line)}</p>` : ''}${m.length ? names(m) : '<p>' + T('No characters here yet.') + '</p>'}<div class="row"><a class="btn" href="${href('worlds', w.id)}">${T('Read about this world')}</a></div></div>${m.length ? sheet(m.slice(0, 12)) : `<div class="tile t1"><span class="pic">${PH}</span></div>`}</div></section>` };
const V = {
  home() {
    const s = site(), all = order(), star = all.filter(c => c.pin), five = (star.length ? star : all).slice(0, 5), title = s.title || NAME;
    const pics = D.works.filter(w => w.kind !== 'comic').sort(byNewest), com = D.works.filter(w => w.kind === 'comic').sort(byNewest);
    return `<section class="hero" style="--dim-a:${dimOf(s)}"><div class="pic"><div class="slides" aria-hidden="true">${slide(now_())}</div></div>${shows().length > 1 ? `<button class="hold" data-a="hold" aria-pressed="${still}" aria-label="${T('Stop the pictures')}">${ic(still ? 'play' : 'pause')}</button>` : ''}<div class="say"><h1 ${fit(title, 200)}>${h(title).split(' ').map(w => `<span>${w}</span>`).join(' ')}</h1><p>${h(s.intro || T('Profiles, artwork and comics for every original character, all in one place.'))}</p>${add('characters', T('Add character'))}</div></section>` +
      (five.length ? `<div class="strip a"><h2>${T('Main characters')}</h2></div><section class="b main5">${five.map((c, i) => `<a href="${href('characters', c.id)}">${stand(c, i)}<h3>${h(nm(c))}</h3><p>${h(c.line)}</p></a>`).join('')}</section>` : '') +
      `<section class="b k"><div class="duo"><div class="side"><h2 class="sl">${T('Characters')}</h2><p class="dim">${T('Every character in the wiki. Pick a name or a picture.')}</p>${all.length ? names(all.slice(0, 30)) : '<p>' + T('No characters yet. Add the first one to start the wiki.') + '</p>'}${all.length > 15 ? '<div class="row"><a class="btn" href="#characters">' + T('See all characters') + '</a></div>' : ''}</div>${all.length ? sheet(all.slice(0, 15)) : ''}</div></section>` +
      D.worlds.slice(0, 2).map((w, i) => world(w, i * 2)).join('') +
      (com.length ? band('s', T('Comics'), books(com.slice(0, 12).sort((a, b) => (a.series || '').localeCompare(b.series || '') || eps(a, b))), add('works', T('Add comic'), 'data-kind="comic"')) : '') +
      (pics.length ? band('', T('Artwork'), wall(pics.slice(0, 5), 'lead'), add('works', T('Add artwork'), 'data-kind="concept"')) : '') + foot() },
  characters() {
    const tags = [...new Set(D.characters.flatMap(c => c.tags || []))].sort();
    if (F.world && !find('worlds', F.world)) F.world = ''; if (F.tag && !tags.includes(F.tag)) F.tag = '';
    const l = order().filter(c => (!F.world || c.world === F.world) && (!F.tag || (c.tags || []).includes(F.tag))); if (F.sort === 'name') l.sort((a, b) => nm(a).localeCompare(nm(b))); if (F.sort === 'new') l.sort(recent);
    return `<section class="b k" style="min-height:80vh"><div class="hd"><h1 style="font-size:clamp(64px,10vw,150px)">${T('Characters')}</h1><div class="row filters">
      ${D.worlds.length ? `<select id="f-world" aria-label="${T('World')}">${opts([['', T('All worlds')], ...D.worlds.map(w => [w.id, nm(w)])], F.world)}</select>` : ''}${tags.length ? `<select id="f-tag" aria-label="${T('Tag')}">${opts([['', T('All tags')], ...tags.map(t => [t, t])], F.tag)}</select>` : ''}
      <select id="f-sort" aria-label="${T('Sort')}">${opts([['', T('In order added')], ['name', T('By name')], ['new', T('Recently edited')]], F.sort)}</select>${add('characters', T('Add character'))}</div></div>
      ${l.length ? people(l.map(c => [c, c.line])) : `<p>${D.characters.length ? T('No characters match these filters.') : T('No characters yet. Add the first one to start the wiki.')}</p>`}</section>` },
  art() {
    const l = D.works.filter(w => w.kind !== 'comic' && (!F.kind || w.kind === F.kind)).sort(byNewest);
    return `<section class="b"><div class="hd"><h1 style="font-size:clamp(64px,10vw,150px)">${T('Artwork')}</h1><div class="row">${add('works', T('Add artwork'), 'data-kind="concept"')}</div></div><div class="row tabs" style="margin:0 0 24px -13px">${[['', T('All')], ...Object.entries(KIND).filter(k => k[0] !== 'comic')].map(([k, t]) => `<button data-a="kind" data-v="${k}" aria-pressed="${k === (F.kind || '')}">${t}</button>`).join('')}</div>
      ${l.length ? wall(l) : '<p>' + T('Nothing here yet. Concept art, illustrations and sketches can be uploaded several at a time.') + '</p>'}</section>` },
  comics() {
    const g = {}; for (const w of D.works.filter(w => w.kind === 'comic')) (g[w.series || ''] ??= []).push(w);
    const ks = Object.keys(g).sort((a, b) => !a - !b || a.localeCompare(b));
    return `<section class="b"><div class="hd" style="margin:0"><h1 style="font-size:clamp(64px,10vw,150px)">${T('Comics')}</h1>${add('works', T('Add comic'), 'data-kind="comic"')}</div></section>` +
      (ks.length ? ks.map((k, i) => band(i % 2 ? 'k s2' : 's', h(k || T('One-shots')), books(g[k].sort(eps)))).join('') : '<section class="b"><p>' + T('No comics yet. Upload pages in order to read them here. Chapters with the same series name are grouped together.') + '</p></section>') },
  worlds() {
    return `<section class="b" style="padding-bottom:0"><div class="hd"><h1 style="font-size:clamp(64px,10vw,150px)">${T('Worlds')}</h1>${add('worlds', T('Add world'))}</div>${D.worlds.length ? '' : '<p class="note">' + T('No worlds yet. Make one for each story or setting, then place characters in it.') + '</p>'}</section>` + D.worlds.slice().sort((a, b) => (a.created || 0) - (b.created || 0)).map((w, i) => world(w, i)).join('') },
  c(id) {
    const x = find('characters', id); if (!x) return gone();
    const w = find('worlds', x.world), ws = D.works.filter(k => (k.chars || []).includes(id)).sort(byNewest), pics = ws.filter(k => k.kind !== 'comic'), com = ws.filter(k => k.kind === 'comic').sort(eps);
    const rels = (x.rels || []).map(r => [find('characters', r.id), r.label]).filter(r => r[0]), me = names2(raw('characters', id)), S = secs(x);
    const back = ['characters', 'worlds', 'works'].flatMap(c => D[c].filter(o => o.id !== id && [...JSON.stringify(raw(c, o.id)).matchAll(/\[\[([^\]|]+)/g)].some(m => me.includes(m[1].trim().toLowerCase()))).map(o => `<a href="${href(c, o.id)}">${h(nm(o))}</a>`));
    const fl = (x.fields || []).filter(f => f.k || f.v), all = order(), i = all.findIndex(c => c.id === id), nx = all.length > 1 && all[(i + 1) % all.length];
    return `<div style="${skin(x.color)}"><section class="open k">${x.portrait ? `<button class="pic${x.portrait.cut ? ' whole' : ''}" data-a="zoom" data-v="${h(x.portrait.id)}" aria-label="${L(`View picture of ${h(nm(x))}`, `${h(nm(x))} 그림 보기`)}">${face(x, 1)}</button>` : `<div class="pic">${PH}</div>`}
      <div class="who"><span class="no">${no(x)}</span><h1 ${fit(nm(x), 156)}>${h(nm(x))}</h1>${x.sub ? `<p class="alias">${h(x.sub)}</p>` : ''}${x.line ? `<p class="line">${h(x.line)}</p>` : ''}
      <dl>${fl.map(f => `<div><dt>${h(f.k)}</dt><dd>${inline(h(f.v))}</dd></div>`).join('')}${w ? `<div><dt>${T('World')}</dt><dd><a href="${href('worlds', w.id)}">${h(nm(w))}</a></dd></div>` : ''}${(x.tags || []).length ? `<div><dt>${T('Tags')}</dt><dd>${x.tags.map(t => `<a href="#characters" data-a="tag" data-v="${h(t)}">${h(t)}</a>`).join(', ')}</dd></div>` : ''}</dl><div class="row can">${editBtn('characters', id)}</div></div></section>
      <section class="b"><div class="bio"><div class="toc">${S.length > 3 ? S.map((s, i) => `<button data-a="jump" data-v="${i}">${h(s.t || T('Text'))}</button>`).join('') : ''}</div><article class="text">${body(x) || '<p>' + T('Nothing written yet.') + '</p>'}${back.length ? `<p class="dim" style="margin-top:44px">${T('Mentioned in')} ${back.join(', ')}</p>` : ''}</article></div></section>` +
      (rels.length ? band('k', T('Relationships'), people(rels)) : '') +
      (pics.length || assets ? band('', T('Artwork'), pics.length ? wall(pics, pics.length > 4 ? 'lead' : pics.length > 3 ? '' : 'trio') : '<p>' + T('No artwork of this character yet.') + '</p>', add('works', T('Add artwork'), `data-kind="concept" data-char="${id}"`)) : '') +
      (com.length ? band('s', T('Comics'), books(com), add('works', T('Add comic'), `data-kind="comic" data-char="${id}"`)) : '') +
      (nx ? `<section class="b k" style="padding-block:34px"><a href="${href('characters', nx.id)}" style="text-decoration:none"><small>${T('Next character')}</small><h2>${h(nm(nx))}</h2></a></section>` : '') + '</div>' },
  p(id) {
    const x = find('worlds', id); if (!x) return gone();
    const m = order().filter(c => c.world === id), t = body(x);
    return `<div style="${skin(x.color)}"><section class="b a"><h1>${h(nm(x))}</h1>${x.line ? `<p style="margin-top:20px;max-width:60ch">${h(x.line)}</p>` : ''}<div class="row can" style="margin-top:20px">${editBtn('worlds', id)}</div></section>${t ? `<section class="b"><div class="bio"><div class="toc">${secs(x).length > 3 ? secs(x).map((s, i) => `<button data-a="jump" data-v="${i}">${h(s.t || T('Text'))}</button>`).join('') : ''}</div><article class="text">${t}</article></div></section>` : ''}
      ${band('k', T('Characters'), m.length ? people(m.map(c => [c, c.line])) : '<p>' + T('No characters yet. Choose this world while editing a character and they will show up here.') + '</p>')}</div>` },
  w(id) {
    const x = find('works', id); if (!x) return gone();
    const cs = (x.chars || []).map(c => find('characters', c)).filter(Boolean), im = x.imgs || [], comic = x.kind === 'comic';
    let nav = '';
    if (comic && x.series) { const s = D.works.filter(w => w.kind === 'comic' && w.series === x.series).sort(eps), i = s.findIndex(w => w.id === id);
      nav = `<div class="row" style="justify-content:center;margin-top:30px">${s[i - 1] ? `<a class="btn" href="${href('works', s[i - 1].id)}">${L(`${T('Previous')}: `, `이전: `)}${h(nm(s[i - 1]))}</a>` : ''}${s[i + 1] ? `<a class="btn go" href="${href('works', s[i + 1].id)}">${L(`${T('Next')}: `, `다음: `)}${h(nm(s[i + 1]))}</a>` : ''}</div>` }
    return `<section class="b ${comic ? 'k' : ''}"><div class="hd"><div><h1 style="font-size:clamp(56px,8vw,116px)">${h(nm(x))}</h1><p class="dim">${h([KIND[x.kind], x.series && x.series + (x.ep ? L(`, chapter ${x.ep}`, `, ${x.ep}화`) : ''), date(x.created)].filter(Boolean).join(', '))}</p></div><div class="row">${im.length > 1 ? '<button data-a="zoom" data-v="">' + T('View one at a time') + '</button>' : ''}${editBtn('works', id)}</div></div>
      <div class="${comic ? 'comic' : ''}">${im.map((m, i) => `<figure class="leaf"><button data-a="zoom" data-v="${h(m.id)}"><img src="${blob(m.id)}" alt="${h(m.cap || nm(x) + ' ' + (i + 1))}" width="${+m.w || 800}" height="${+m.h || 800}" ${i > 1 ? 'loading="lazy"' : ''}></button>${m.cap ? `<figcaption>${h(m.cap)}</figcaption>` : ''}</figure>`).join('') || `<figure class="leaf" style="--r:${comic ? .7 : 1}"><div class="pic">${PH}</div></figure>`}</div>${nav}</section>` +
      (x.body ? `<section class="b" style="padding-top:0"><article class="text">${rich(x.body)}</article></section>` : '') + (cs.length ? band(comic ? '' : 'k', T('Characters'), people(cs.map(c => [c, '']))) : '') },
  manage() {
    if (!assets) return signIn();
    const s = raw('site', 'main') || {}; if (!usage) loadUsage();
    const mb = n => (n / 1048576).toFixed(n < 1e7 ? 1 : 0) + ' MB', u = usage?.usage, un = usage ? unused() : [], ex = samples();
    return `<div class="ed" style="padding-bottom:80px"><h1>${T('Settings')}</h1>
      <form class="fs" data-a="site"><h2>${T('Site')}</h2><label><span>${T('Site name')}</span><input id="s-title" maxlength="60" value="${h(s.title || NAME)}"></label><label><span>${T('Introduction')}</span><textarea id="s-intro" rows="3">${h(s.intro || '')}</textarea></label><label><span>${T('Introduction in Korean')}</span><textarea id="s-ko" rows="3">${h(s.ko?.intro || '')}</textarea></label><label class="row"><input type="color" id="s-color" value="${color(s.color)}"> ${T('Site accent color')}</label><div><button class="go">${T('Save')}</button></div></form>
      <div class="fs" id="hero-ed">${heroEdit()}</div>
      ${ex.length ? `<div class="fs"><h2>${T('Sample pages')}</h2><p>${L(`${ex.length} sample pages are filling the site for now. Edit them one by one, or delete them all. Pages you have saved yourself stay.`, `예시 문서 ${ex.length}개가 자리를 채우고 있어요. 하나씩 고쳐 쓰거나 모두 지울 수 있어요. 직접 저장한 문서는 남아요.`)}</p><div><button data-a="clear">${T('Delete all samples')}</button></div></div>` : ''}
      <div class="fs"><h2>${T('Image storage')}</h2>${u ? `<div class="meter"><i style="width:${Math.min(100, u.bytes / u.maxBytes * 100)}%"></i></div><p>${L(`${mb(u.bytes)} of ${mb(u.maxBytes)} used, ${u.files} files`, `${mb(u.maxBytes)} 중 ${mb(u.bytes)} 사용, 파일 ${u.files}개`)}</p><p>${L(`GitHub Pages holds up to 1 GB. Not used on any page: ${un.length} (${mb(un.reduce((a, b) => a + b.sizeBytes, 0))})`, `GitHub Pages에는 1GB까지 담을 수 있어요. 안 쓰는 그림: ${un.length}개 (${mb(un.reduce((a, b) => a + b.sizeBytes, 0))})`)}</p>${un.length ? '<div><button data-a="sweep">' + T('Delete unused images') + '</button></div>' : ''}` : `<p>${usage === false ? T('Storage details could not be loaded.') : T('Checking storage.')}</p>`}</div>
      ${downloads ? '<div class="fs"><h2>' + T('Backup') + '</h2><p>' + T('Download all text and settings as one file. Images are not included, so keep your originals.') + '</p><div><button data-a="backup">' + T('Download backup') + '</button></div></div>' : ''}
      <div class="fs"><h2>${T('This device')}</h2><p>${T('Everything you save is public, and earlier versions stay visible in the GitHub history. Sign out when you use a shared computer.')}</p><div><button data-a="signout">${T('Sign out')}</button></div></div></div>` }
};
const signIn = () => `<div class="ed" style="padding-bottom:80px"><h1>${T('Owner sign-in')}</h1><form class="fs" data-a="signin"><p>${T('Only the owner of this wiki needs this page. Paste your GitHub key to edit here. It is kept in this browser and sent only to GitHub.')}</p>
  <label><span>${T('GitHub key')}</span><input id="token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_"></label><div><button class="go">${T('Sign in')}</button></div>
  <small>${L(`To make a key, open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub token settings</a>. Under Repository access choose Only select repositories and pick ${h(GH.repo)}. Under Permissions, Repositories, add Contents and set it to Read and write.`, `<a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub 토큰 설정</a>을 열어 열쇠를 만드세요. Repository access에서 Only select repositories를 고르고 ${h(GH.repo)}를 선택하세요. Permissions의 Repositories에서 Contents를 추가하고 Read and write로 바꾸세요.`)}</small></form></div>`;
const samples = () => ['characters', 'works', 'worlds'].flatMap(c => D[c].filter(x => x.sample).map(x => [c, x.id]));
const eps = (a, b) => (+a.ep || 0) - (+b.ep || 0) || (a.created || 0) - (b.created || 0);
const searchView = q => {
  // Words only, never field names or ids, in both languages.
  const words = o => typeof o === 'string' ? o + '\n' : o && typeof o === 'object' ? Object.entries(o).map(([k, v]) => ['id', 'world', 'color', 'portrait', 'kind', 't'].includes(k) && !(k === 't' && 'b' in o) ? '' : words(v)).join('') : '';
  const hit = x => (words(x) + words(['characters', 'works', 'worlds'].map(c => raw(c, x.id)).find(Boolean))).toLowerCase().includes(q);
  const c = D.characters.filter(hit).sort((a, b) => nm(b).toLowerCase().includes(q) - nm(a).toLowerCase().includes(q)), w = D.works.filter(hit), p = D.worlds.filter(hit);
  return (c.length ? band('', T('Characters'), people(c.map(x => [x, x.line]))) : '') + (w.length ? band('', T('Artwork and comics'), wall(w)) : '') + (p.length ? band('', T('Worlds'), p.map(x => `<p><a href="${href('worlds', x.id)}">${h(nm(x))}</a></p>`).join('')) : '') + (c.length + w.length + p.length ? '' : `<section class="b"><h2>${T('No results')}</h2><p class="note">${L(`Nothing matches “${h(q)}”. Try a name, a tag or a word from the text.`, `‘${h(q)}’에 맞는 문서가 없어요. 이름, 태그, 본문에 나오는 말로 찾아보세요.`)}</p></section>`) };

/* ---------- editor ---------- */
const BLANK = {
  characters: () => ({ name: '', sub: '', line: '', color: '', world: '', tagText: '', pin: false, portrait: null, px: 50, py: 20, ey: 42, pz: 1, fields: ['Age', 'Gender', 'Height', 'Birthday', 'Occupation'].map(k => ({ k, v: '' })), rels: [], secs: [{ t: 'Overview', b: '' }, { t: 'Personality', b: '' }, { t: 'Background', b: '' }] }),
  works: () => ({ title: '', kind: 'concept', series: '', ep: '', body: '', chars: [], imgs: [] }),
  worlds: () => ({ name: '', line: '', color: '', secs: [{ t: 'Overview', b: '' }] })
};
const dkey = () => 'draft:' + E.col + '/' + (E.fresh ? 'new' : E.id);
const openEdit = (col, id, preset) => {
  if (!live.has(col)) return toast(T('Wait until the wiki has finished loading.'));
  const cur = id && raw(col, id);
  E = { col, id: id || uid(), fresh: !id, base: cur?.updated || 0, created: cur?.created, dirty: false, back: location.hash };
  const x = cur ? clone(cur) : {}; delete x.id; delete x.updated; delete x.created;
  E.data = { ...BLANK[col](), ...x, ...preset }; if (cur) E.data.tagText = (cur.tags || []).join(', ');
  const d = store.get(dkey()); if (d) { E.orig = E.data; E.data = d.data; E.id = d.id; E.base = d.base; E.dirty = E.draft = true }
  drawEdit(); scrollTo(0, 0) };
const at_ = p => p.split('.').reduce((o, k) => o?.[k], E.data) ?? '';
const put = (p, v) => { const k = p.split('.'), l = k.pop(); k.reduce((o, i) => o[i] ??= {}, E.data)[l] = v; touch() };
const touch = () => { E.dirty = true; if ($('uns')) $('uns').hidden = false; clearTimeout(touch.t); touch.t = setTimeout(keep, 400); 0 };
const keep = () => { if (E?.dirty) store.set(dkey(), { id: E.id, base: E.base, data: E.data }) };
const fld = (p, label, o = {}) => `<label><span>${label}</span><input id="f-${p}" data-p="${p}" value="${h(at_(p))}" ${o.type ? `type="${o.type}"` : ''} placeholder="${h(o.ph || '')}" ${o.list ? `list="${o.list}"` : ''}>${o.help ? `<small>${o.help}</small>` : ''}</label>`;
const mv = (p, i, n) => `<button type="button" class="sq" data-a="up" data-v="${p}.${i}" aria-label="${T('Move up')}" ${i ? '' : 'disabled'}>${ic('up')}</button><button type="button" class="sq" data-a="down" data-v="${p}.${i}" aria-label="${T('Move down')}" ${i < n - 1 ? '' : 'disabled'}>${ic('down')}</button><button type="button" class="sq" data-a="rm" data-v="${p}.${i}" aria-label="${T('Remove')}">${ic('x')}</button>`;
const area = (p, rows) => `<div class="row tools">${[['bold', T('Bold')], ['head', T('Subheading')], ['list', T('List')], ['quote', T('Quote')], ['spoiler', T('Spoiler')], ['link', T('Link a page')], ['image', T('Insert image')]].map(([a, t]) => `<button type="button" data-a="t-${a}" data-v="${p}">${t}</button>`).join('')}<button type="button" data-a="peek" data-v="${p}">${T('Preview')}</button></div><textarea id="f-${p}" data-p="${p}" rows="${rows}" aria-label="${T('Text')}">${h(at_(p))}</textarea>`;
const secEdit = () => `<div class="fs"><h2>${T('Story')}</h2><small>${T('Add as many sections as you like and put them in any order. Write [[Name]] to link to another page.')}</small>${E.data.secs.map((s, i, a) => `<div class="sec"><div class="row" style="flex-wrap:nowrap"><input id="f-secs.${i}.t" data-p="secs.${i}.t" value="${h(s.t)}" placeholder="${T('Section title')}" aria-label="${T('Section title')}">${mv('secs', i, a.length)}</div>${area(`secs.${i}.b`, 7)}</div>`).join('')}<div><button type="button" data-a="more" data-v="secs">${T('Add section')}</button></div></div>`;
const drop = (to, t) => `<div class="drop" data-drop="${to}"><button type="button" data-a="pick" data-v="${to}">${t}</button><p>${T('or drop images here')}</p></div>`;
// The Korean side of a page: the same rows as the main text, with the main text as a hint in each empty box.
const koEdit = () => { const d = E.data, f = (p, label, base) => base?.trim() ? fld(p, label, { ph: base }) : fld(p, label), t = E.col === 'works';
  const row = (k, a, b) => `<div class="kv" style="grid-template-columns:minmax(80px,190px) minmax(0,1fr)">${a}${b}</div>`, inp = (p, ph, l) => `<input id="f-${p}" data-p="${p}" value="${h(at_(p))}" placeholder="${h(ph)}" aria-label="${h(l)}">`;
  return `<div class="fs" lang="ko"><p>${T('Shown to visitors who switch the site to Korean. Anything you leave empty shows the main text.')}</p><div class="two">${t ? f('ko.title', T('Title'), d.title) + (d.kind === 'comic' ? f('ko.series', T('Series'), d.series) : '') : f('ko.name', T('Name'), d.name) + (E.col === 'characters' ? f('ko.sub', T('Other names'), d.sub) : '')}</div>${t ? '' : f('ko.line', T('Short introduction'), d.line)}</div>` +
    (d.fields?.length ? `<div class="fs"><h2>${T('Profile')}</h2>${d.fields.map((x, i) => row(i, inp(`fields.${i}.ko.k`, KO[x.k] || x.k, T('Label')), inp(`fields.${i}.ko.v`, x.v, T('Value')))).join('')}</div>` : '') +
    (d.rels?.length ? `<div class="fs"><h2>${T('Relationships')}</h2>${d.rels.map((x, i) => row(i, `<span style="align-self:center">${h(nm(find('characters', x.id) || {}))}</span>`, inp(`rels.${i}.ko`, x.label, T('Relationship')))).join('')}</div>` : '') +
    (t ? `<div class="fs"><h2>${T('Description')}</h2>${area('ko.body', 6)}</div>` : `<div class="fs"><h2>${T('Story')}</h2><small>${T('Add sections, rows and relationships in the main text first. Their Korean text goes here.')}</small>${d.secs.map((x, i) => `<div class="sec">${inp(`secs.${i}.ko.t`, KO[x.t] || x.t, T('Section title'))}${area(`secs.${i}.ko.b`, 7)}${x.b.trim() ? `<details><summary>${T('Main text')}</summary><div class="text">${rich(x.b)}</div></details>` : ''}</div>`).join('')}</div>`) };
const drawEdit = () => {
  const f = document.activeElement, fid = f?.id, a = f?.selectionStart, b = f?.selectionEnd, d = E.data; let s = '';
  if (E.col === 'characters') s = `<div class="fs"><h2>${T('Main picture')}</h2><small>${T('With a see-through PNG, the character steps out of the frame in Main characters.')}</small>${d.portrait ? `<div class="crop"><div><div class="pic" id="crop">${face(d)}</div><div class="main5">${stand(d, 0, "div", ' id="crop2"')}</div></div><div><label><span>${T('Horizontal position')}</span><input type="range" id="f-px" data-p="px" min="0" max="100" value="${+d.px}"></label><label><span>${T('Vertical position')}</span><input type="range" id="f-py" data-p="py" min="0" max="100" value="${+d.py}"></label><label><span>${T('Zoom')}</span><input type="range" id="f-pz" data-p="pz" min="1" max="4" step=".05" value="${+d.pz}"></label><div class="row"><button type="button" data-a="pick" data-v="portrait">${T('Replace')}</button><button type="button" data-a="noface">${T('Remove')}</button></div></div></div>` : `<div class="crop"><div class="pic" id="crop">${face(d)}</div>${drop('portrait', T('Choose main picture'))}</div>`}</div>
    <div class="fs"><h2>${T('Basics')}</h2><div class="two">${fld('name', T('Name'))}${fld('sub', T('Other names'))}</div>${fld('line', T('Short introduction'))}
      <div class="two"><label><span>${T('World')}</span><select id="f-world_" data-p="world">${opts([['', T('None')], ...D.worlds.map(w => [w.id, nm(w)])], d.world)}</select></label>${fld('tagText', T('Tags'), { ph: T('Separate with commas') })}</div>
      <div class="row"><label class="row"><input type="color" id="f-color" data-p="color" value="${color(d.color)}"> ${T('Character color')}</label><label class="row" style="margin-left:14px"><input type="checkbox" id="f-pin" data-p="pin" ${d.pin ? 'checked' : ''}> ${T('Show in Main characters (first 5)')}</label></div></div>
    <div class="fs"><h2>${T('Profile')}</h2>${d.fields.map((x, i, l) => `<div class="kv"><input id="f-fields.${i}.k" data-p="fields.${i}.k" value="${h(x.k)}" placeholder="${T('Label')}" aria-label="${T('Label')}"><input id="f-fields.${i}.v" data-p="fields.${i}.v" value="${h(x.v)}" aria-label="${T('Value')}"><span class="row" style="gap:0;flex-wrap:nowrap">${mv('fields', i, l.length)}</span></div>`).join('')}<small>${T('Rows without a value are left out when you save.')}</small><div><button type="button" data-a="more" data-v="fields">${T('Add row')}</button></div></div>
    <div class="fs"><h2>${T('Relationships')}</h2>${d.rels.map((r, i) => `<div class="kv"><select id="f-rels.${i}.id" data-p="rels.${i}.id" aria-label="${T('Character')}">${opts([['', T('Choose a character')], ...D.characters.filter(c => c.id !== E.id).map(c => [c.id, nm(c)])], r.id)}</select><input id="f-rels.${i}.label" data-p="rels.${i}.label" value="${h(r.label)}" placeholder="${T('e.g. father, rival')}" aria-label="${T('Relationship')}"><button type="button" class="sq" data-a="rm" data-v="rels.${i}" aria-label="${T('Remove')}">${ic('x')}</button></div>`).join('')}<div><button type="button" data-a="more" data-v="rels">${T('Add relationship')}</button></div></div>` + secEdit();
  if (E.col === 'worlds') s = `<div class="fs">${fld('name', T('Name'))}${fld('line', T('Short introduction'))}<label class="row"><input type="color" id="f-color" data-p="color" value="${color(d.color)}"> ${T('World color')}</label></div>` + secEdit();
  if (E.col === 'works') s = `<div class="fs"><div class="two">${fld('title', T('Title'))}<label><span>${T('Type')}</span><select id="f-kind_" data-p="kind" data-redraw="1">${opts(Object.entries(KIND), d.kind)}</select></label></div>${d.kind === 'comic' ? `<div class="two">${fld('series', T('Series'), { list: 'ser', help: T('Chapters with the same series name are linked in order.') })}${fld('ep', T('Chapter'), { type: 'number' })}</div><datalist id="ser">${[...new Set(RAW.works.map(w => w.series).filter(Boolean))].map(s => `<option value="${h(s)}">`).join('')}</datalist>` : ''}</div>
    <div class="fs"><h2>${d.kind === 'comic' ? T('Comic pages') : T('Images')}</h2>${d.kind === 'comic' ? '<small>' + T('The first page is the cover of the book. The spine gets thicker as you add pages.') + '</small>' : ''}${drop('imgs', T('Upload images'))}<div class="shots">${d.imgs.map((m, i, l) => `<div class="shot"><img src="${blob(m.t || m.id)}" alt="${L('Image', '그림')} ${i + 1}"><input id="f-imgs.${i}.cap" data-p="imgs.${i}.cap" value="${h(m.cap || '')}" placeholder="${T('Caption')}" aria-label="${L(`Caption for image ${i + 1}`, `그림 ${i + 1} 설명`)}"><div class="row"><button type="button" class="sq" data-a="up" data-v="imgs.${i}" aria-label="${T('Move earlier')}" ${i ? '' : 'disabled'}>${ic('left')}</button><button type="button" class="sq" data-a="down" data-v="imgs.${i}" aria-label="${T('Move later')}" ${i < l.length - 1 ? '' : 'disabled'}>${ic('right')}</button><button type="button" class="sq" aria-label="${T('Remove this image')}" data-a="rm" data-v="imgs.${i}">${ic('x')}</button></div></div>`).join('')}</div></div>
    <div class="fs"><h2>${T('Characters shown')}</h2>${D.characters.length ? `<div class="pick">${D.characters.slice().sort((a, b) => nm(a).localeCompare(nm(b))).map(c => `<button type="button" data-a="char" data-v="${c.id}" aria-pressed="${d.chars.includes(c.id)}">${h(nm(c))}</button>`).join('')}</div>` : '<p>' + T('No characters yet.') + '</p>'}</div>
    <div class="fs"><h2>${T('Description')}</h2>${area('body', 6)}</div>`;
  if (E.tab === 'ko') s = koEdit();
  const what = E.col === 'works' ? KIND[d.kind].toLowerCase() : L(WORD[E.col], { characters: '캐릭터', worlds: '세계관' }[E.col]);
  main.innerHTML = `<form class="ed" data-a="save"><h1>${E.fresh ? L('New ', '새 ') + what : L('Edit ' + h(nm(d)), h(nm(d)) + ' 편집')}</h1><div class="row tabs" role="group" aria-label="${T('Page language')}" style="margin-top:22px">${[['', T('Main text'), 'gb'], ['ko', T('Korean'), 'kr']].map(([k, t, g]) => `<button type="button" data-a="tab" data-v="${k}" aria-pressed="${k === (E.tab || '')}"><img class="flag" src="flag-${g}.svg" alt="">${t}</button>`).join('')}</div>${E.draft ? '<div class="warn row">' + T('This is your unsaved draft.') + ' <button type="button" data-a="drop-draft">' + T('Discard draft') + '</button></div>' : ''}${s}
    <div class="bar row"><b id="uns" ${E.dirty || E.draft ? '' : 'hidden'}>${T('Not saved yet')}</b><button class="go">${T('Save')}</button><button type="button" data-a="cancel">${T('Close')}</button>${E.fresh ? '' : '<button type="button" class="del" data-a="del">' + T('Delete page') + '</button>'}</div></form>`;
  const n = fid && $(fid); if (n && main.contains(n)) { n.focus({ preventScroll: true }); try { n.setSelectionRange(a, b) } catch {} } };

const why = e => ({ signed_out: T('GitHub did not accept your key. It may have expired. Open Settings, sign out and enter a new key. Your text is kept as a draft.'), denied: T('Your key cannot write to this wiki. Create one with Contents set to Read and write.'), rate_limited: T('GitHub is asking for a short break. Try again in a few minutes.'), conflict: T('The wiki changed while saving. Save again.'), missing: T('An uploaded image was not kept by GitHub. Remove it and upload it again.'), too_large: T('This image is too large. Keep files under 25 MB.') }[e?.code] || T('The connection failed. Try again in a moment.'));
const save = async force => {
  if (E.busy) return; if (up.n) return toast(T('Images are still uploading. Save when they finish.'));
  const me = E, d = clone(me.data), key = 'name' in d ? 'name' : 'title';
  if (!d[key].trim()) { if (E.tab) { E.tab = ''; drawEdit() } $('f-' + key).focus(); return toast(key === 'name' ? T('Enter a name.') : T('Enter a title.')) }
  me.busy = true; toast(T('Saving.'), 0); try { await db.pull() } catch (e) { me.busy = false; keep(); return toast(why(e), 9000) } me.busy = false; if (E !== me) return;
  const cur = raw(me.col, me.id);
  if (!force && !me.fresh && (cur?.updated || 0) !== me.base) { if (!await ask(T('This page changed elsewhere'), T('It was edited or deleted after you started. Replace it with your version?'), T('Replace'))) return; if (E !== me) return }
  if (me.col === 'characters') { d.tags = [...new Set(d.tagText.split(',').map(t => t.trim()).filter(Boolean))]; d.fields = d.fields.filter(f => f.v.trim() || f.ko?.v?.trim()); d.rels = d.rels.filter(r => r.id); for (const k of ['px', 'py', 'ey', 'pz']) d[k] = +d[k] } delete d.tagText; delete d.sample;
  if (d.secs) d.secs = d.secs.filter(s => s.t.trim() || s.b.trim() || s.ko?.b?.trim());
  for (const o of [d, ...(d.secs || []), ...(d.fields || [])]) if (o.ko && !Object.keys(o.ko = filled(o.ko)).length) delete o.ko;
  if (d.series) d.series = d.series.trim();
  d.updated = Date.now(); d.created = me.created || d.updated; me.busy = true; toast(T('Saving.'), 0);
  try { await db.doc(me.col + '/' + me.id).set(d) } catch (e) { me.busy = false; keep(); return toast(why(e), 9000) }
  clearTimeout(touch.t); store.set('draft:' + me.col + '/' + (me.fresh ? 'new' : me.id), null);
  toast(T('Saved. Visitors will see it in a minute or two.'), 6000); if (E === me) { close_(); go(href(me.col, me.id)) } };
const close_ = () => { E = null; 0 };
const go = t => { if (location.hash === t) route(); else location.hash = t };

/* ---------- images ---------- */
const up = { n: 0 };
const toBlob = (img, max, q) => { const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, img.naturalWidth * k); c.height = Math.max(1, img.naturalHeight * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
  const to = t => new Promise(r => c.toBlob(r, t, q)); return to('image/webp').then(b => b?.type === 'image/webp' ? b : look_(img).clear ? to('image/png') : to('image/jpeg')) };
// A small copy tells whether a picture has see-through parts, or a solid black border where they may have been lost.
const look_ = img => { const n = 48, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n); const p = g.getImageData(0, 0, n, n).data;
  let clear = false, dark = 0, edge = 0; const black = i => p[i] + p[i + 1] + p[i + 2] < 24 && p[i + 3] > 250;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; if (p[i + 3] < 250) clear = true; if (!x || !y || x === n - 1 || y === n - 1) { edge++; if (black(i)) dark++ } }
  return { clear, cut: p[3] < 40 && p[(n - 1) * 4 + 3] < 40, black: !clear && dark / edge > .5 && black(0) && black((n - 1) * 4) } };
// Pictures are redrawn at web size, which also drops camera data such as location. GIFs stay as they are so they keep moving.
const one = async f => {
  const u = URL.createObjectURL(f), img = new Image();
  try {
    await new Promise((y, n) => { img.onload = y; img.onerror = () => n({ code: 'decode' }); img.src = u });
    const gif = f.type === 'image/gif'; if (gif && f.size > 25e6) throw { code: 'too_large' };
    const src = gif ? f : await toBlob(img, 2400, .92), id = await assets.upload(src), k = gif ? 1 : Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
    const t = Math.max(img.naturalWidth, img.naturalHeight) > 900 ? await assets.upload(await toBlob(img, 900, .86)) : id;
    return { id, t, w: Math.round(img.naturalWidth * k), h: Math.round(img.naturalHeight * k), cap: '', black: look_(img).black, ...(look_(img).cut ? { cut: true } : {}) }
  } finally { URL.revokeObjectURL(u) } };
const take = async (files, to) => {
  const me = E; files = [...files].filter(f => f.type.startsWith('image/') || /\.(heic|heif|png|jpe?g|gif|webp)$/i.test(f.name)); if (!me || !files.length) return;
  if (to === 'imgs') files.sort((a, b) => a.name.localeCompare(b.name, { numeric: true })); else files = files.slice(0, 1);
  up.n++; const bad = []; let black = false;
  for (let i = 0; i < files.length; i++) {
    toast(L(`Uploading image ${i + 1} of ${files.length}`, `그림 올리는 중 (${i + 1}/${files.length})`), 0);
    try { const m = await one(files[i]); black ||= m.black; delete m.black; if (E !== me) { up.n--; return toast(T('Upload stopped because the editor was closed.')) }
      if (to === 'imgs') me.data.imgs.push(m); else if (to === 'portrait') Object.assign(me.data, { portrait: m, px: 50, py: 20, ey: 42, pz: 1 }); else insert(to, `\n![](img:${m.id})\n`);
      touch(); drawEdit() }
    catch (e) { bad.push(files[i].name + ': ' + (e?.code === 'decode' ? T('this browser cannot open the format. Use PNG or JPG.') : why(e))); if (/rate|signed|denied/.test(e?.code)) break } }
  up.n--; usage = null; toast(bad.length ? bad.join(' ') : black ? T('Added, but this file has a solid black background. If it should be see-through, export it again as a PNG with transparency. Save the page to keep it.') : T('Images added. Save the page to keep them.'), bad.length ? 9000 : black ? 14000 : 3500) };
const insert = (p, t) => { const e = $('f-' + p), v = at_(p), i = e?.selectionEnd ?? v.length; put(p, v.slice(0, i) + t + v.slice(i)); if (e) { e.value = at_(p); e.setSelectionRange(i + t.length, i + t.length) } };
const wrap = (p, a, b, line) => { const e = $('f-' + p); let s = e.selectionStart, n = e.selectionEnd, v = e.value; if (line) { s = v.lastIndexOf('\n', s - 1) + 1; const m = v.slice(s, n).split('\n').map(l => a + l).join('\n'); e.value = v.slice(0, s) + m + v.slice(n); e.setSelectionRange(s + m.length, s + m.length) } else { e.value = v.slice(0, s) + a + v.slice(s, n) + b + v.slice(n); e.setSelectionRange(s + a.length, n + a.length) } e.focus(); put(p, e.value) };
const all = () => JSON.stringify(RAW) + (() => { try { return Object.entries(localStorage).filter(k => k[0].startsWith('draft:')).join() } catch { return '' } })();
const unused = () => { const s = all(); return usage.assets.filter(a => !s.includes(a.id)) };
const loadUsage = async () => { if (loadUsage.b) return; loadUsage.b = 1; try { usage = await assets.list() } catch { usage = false } loadUsage.b = 0; if (location.hash === '#manage' && !E && !main.contains(document.activeElement)) route() };

/* ---------- dialogs ---------- */
let tt; const toast = (t, ms = 3500, act) => { const o = $('toast'), off = () => o.classList.remove('on'); o.textContent = t; if (act) { const b = document.createElement('button'); b.textContent = act[0]; b.onclick = () => { off(); act[1]() }; o.append(b) } o.classList.add('on'); clearTimeout(tt); if (ms) tt = setTimeout(off, ms) };
const ask = (t, p, yes) => new Promise(r => { const d = $('ask'); d.innerHTML = `<h2>${h(t)}</h2><p>${h(p)}</p><form method="dialog" class="row"><button class="go" value="y">${yes}</button><button value="">${T('Cancel')}</button></form>`; d.returnValue = ''; d.onclose = () => r(d.returnValue === 'y'); d.showModal() });
const choose = p => { const d = $('ask'), l = ['characters', 'worlds', 'works'].flatMap(c => RAW[c]).map(x => E?.tab ? x.ko?.name || x.ko?.title || nm(x) : nm(x)).sort((a, b) => a.localeCompare(b)); const list = q => l.filter(n => n.toLowerCase().includes(q)).map(n => `<button type="button" data-n="${h(n)}">${h(n)}</button>`).join('') || T('No matching pages.');
  d.onclose = null; d.innerHTML = `<h2>${T('Link a page')}</h2><p><input id="ch-q" type="search" aria-label="${T('Find a page')}" placeholder="${T('Find by name')}"></p><div class="pick">${list('')}</div><form method="dialog"><button>${T('Close')}</button></form>`;
  d.querySelector('input').oninput = e => d.querySelector('.pick').innerHTML = list(e.target.value.toLowerCase());
  d.querySelector('.pick').onclick = e => { const n = e.target.dataset.n; if (n) { d.close(); insert(p, `[[${n}]]`); $('f-' + p).focus() } }; d.showModal() };
const show = i => { at = (i + shots.length) % shots.length; const many = shots.length > 1; $('box').innerHTML = `<div class="see"><img src="${blob(shots[at])}" alt="${L('Image', '그림')} ${at + 1}"></div><div class="row">${many ? '<button data-a="prev">' + T('Previous') + '</button>' : ''}${many ? `<span>${at + 1} / ${shots.length}</span><button data-a="next">${T('Next')}</button>` : ''}<button data-a="shut">${T('Close')}</button></div>`; if (!$('box').open) $('box').showModal() };
$('box').addEventListener('keydown', e => { if (shots.length > 1 && /^Arrow(Left|Right)$/.test(e.key)) show(at + (e.key === 'ArrowRight' ? 1 : -1)) });
// Swipe between pages. The picture follows the finger, then either turns the page or springs back.
let drag = null;
$('box').addEventListener('pointerdown', e => { if (drag) { drag.img.style.translate = ''; drag = null; return } const img = $('box').querySelector('.see:not(.z) img'); if (e.pointerType === 'mouse' || !e.isPrimary || !img || shots.length < 2 || e.target.closest('button')) return; drag = { img, x: e.clientX, t: e.timeStamp, d: 0 }; img.style.transition = 'none' });
$('box').addEventListener('pointermove', e => { if (drag && e.isPrimary) { drag.d = e.clientX - drag.x; drag.img.style.translate = drag.d + 'px' } });
const drop_ = e => { if (!drag || !e.isPrimary) return; const { img, d, t } = drag; drag = null;
  if (e.type === 'pointerup' && (Math.abs(d) > innerWidth * .25 || Math.abs(d) > 24 && Math.abs(d) / (e.timeStamp - t) > .35)) { show(at + (d < 0 ? 1 : -1)); if (!calm.matches) $('box').querySelector('.see img').animate([{ translate: `${d < 0 ? 28 : -28}%`, opacity: 0 }, { translate: '0', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' }) }
  else { img.style.transition = calm.matches ? 'none' : 'translate .2s cubic-bezier(.23,1,.32,1)'; img.style.translate = '' } };
for (const k of ['pointerup', 'pointercancel']) $('box').addEventListener(k, drop_);
$('box').addEventListener('click', e => { if (e.target.tagName === 'IMG') e.target.parentNode.classList.toggle('z') });

/* ---------- actions ---------- */
const mvd = (v, by) => { const [p, i] = v.split('.'), l = E.data[p], n = +i; l.splice(n + by, 0, l.splice(n, 1)[0]); touch(); drawEdit() };
const A = {
  new(v, b) { const o = {}; if (b.dataset.kind) o.kind = b.dataset.kind; if (b.dataset.char) o.chars = [b.dataset.char]; if (b.dataset.name) o.name = b.dataset.name; openEdit(v, null, o) },
  tab(v) { E.tab = v; drawEdit(); scrollTo(0, 0) },
  edit(v) { openEdit(...v.split('/')) },
  cancel() { keep(); const k = E.dirty; close_(); route(); toast(k ? T('Draft kept. Open the editor again to continue.') : T('Closed.')) },
  'drop-draft'() { clearTimeout(touch.t); store.set(dkey(), null); const { col, id, fresh } = E; close_(); openEdit(col, fresh ? null : id) },
  up(v) { mvd(v, -1) }, down(v) { mvd(v, 1) },
  rm(v) { const [p, i] = v.split('.'), l = E.data[p], me = E, x = l.splice(+i, 1)[0]; touch(); drawEdit(); toast(T('Removed.'), 6000, [T('Undo'), () => { if (E === me) { l.splice(+i, 0, x); touch(); drawEdit() } }]) },
  more(v) { E.data[v].push(clone({ secs: { t: '', b: '' }, fields: { k: '', v: '' }, rels: { id: '', label: '' } }[v])); touch(); drawEdit(); const l = E.data[v].length - 1; $(`f-${v}.${l}.${{ secs: 't', fields: 'k', rels: 'id' }[v]}`)?.focus() },
  char(v, b) { const c = E.data.chars, i = c.indexOf(v); i < 0 ? c.push(v) : c.splice(i, 1); touch(); b.setAttribute('aria-pressed', i < 0) },
  noface() { E.data.portrait = null; touch(); drawEdit() },
  pick(v) { const f = $('file'); f.value = ''; f.multiple = v === 'imgs' || v === 'hero'; f.onchange = () => v === 'hero' ? takeHero(f.files) : take(f.files, v); f.click() },
  't-bold'(p) { wrap(p, '**', '**') }, 't-spoiler'(p) { wrap(p, '||', '||') }, 't-head'(p) { wrap(p, '## ', '', 1) }, 't-list'(p) { wrap(p, '- ', '', 1) }, 't-quote'(p) { wrap(p, '> ', '', 1) }, 't-link'(p) { choose(p) }, 't-image'(p) { A.pick(p) },
  peek(p) { const d = $('ask'); d.onclose = null; d.innerHTML = `<div class="text">${rich(at_(p)) || '<p>' + T('Nothing written yet.') + '</p>'}</div><form method="dialog" style="margin-top:20px"><button>${T('Close')}</button></form>`; d.showModal() },
  async del() { const me = E, old = raw(me.col, me.id); if (!old || !await ask(L(`Delete “${nm(old)}”?`, `‘${nm(old)}’ 문서를 지울까요?`), T('Uploaded images stay in storage. You can undo this right after deleting.'), T('Delete page'))) return; const { id, ...d } = clone(old);
    try { await db.doc(me.col + '/' + id).delete() } catch (e) { return toast(why(e)) }
    clearTimeout(touch.t); store.set(dkey(), null); close_(); go('#' + { characters: 'characters', works: old.kind === 'comic' ? 'comics' : 'art', worlds: 'worlds' }[me.col]);
    toast(T('Page deleted.'), 12000, [T('Undo'), async () => { try { await db.doc(me.col + '/' + id).set(d); toast(T('Page restored.')) } catch (e) { toast(why(e)) } }]) },
  zoom(v) { shots = [...new Set([...main.querySelectorAll('[data-a=zoom]')].map(b => b.dataset.v).filter(Boolean))]; if (v && !shots.includes(v)) shots = [v]; if (shots.length) show(Math.max(0, shots.indexOf(v))) },
  hold() { still = !still; const b = main.querySelector('.hold'); b.innerHTML = ic(still ? 'play' : 'pause'); b.setAttribute('aria-pressed', still) },
  focus(i, el, e) { const b = el.getBoundingClientRect(); if (!e.detail) return; const c = v => Math.round(Math.min(100, Math.max(0, v))); Object.assign(heroOf().list[i], { fx: c((e.clientX - b.left) / b.width * 100), fy: c((e.clientY - b.top) / b.height * 100) }); drawHero() },
  unhero(i) { heroOf().list.splice(+i, 1); drawHero() },
  async savehero() { if (up.n) return toast(T('Images are still uploading. Save when they finish.')); if (!live.has('site')) return toast(T('The wiki is still loading.')); const x = heroOf(); toast(T('Saving.'), 0);
    try { await db.pull(); await db.doc('site/main').set({ title: NAME, ...raw('site', 'main'), hero: x.list, dim: x.dim }); H = null; bag = []; usage = null; if (location.hash === '#manage') $('hero-ed').innerHTML = heroEdit(); toast(T('Saved. Visitors will see it in a minute or two.'), 6000) } catch (e) { toast(why(e)) } },
  prev() { show(at - 1) }, next() { show(at + 1) }, shut() { $('box').close() },
  spoil(v, b) { b.classList.toggle('on') }, jump(v) { $('sec' + v).scrollIntoView() },
  kind(v) { F.kind = v; store.set('filters2', F); route() },
  tag(v) { F.tag = v; F.world = ''; store.set('filters2', F) },
  async clear() { const l = samples(); if (!await ask(L(`Delete ${l.length} sample pages?`, `예시 문서 ${l.length}개를 지울까요?`), T('Pages you have saved yourself stay. Deleted samples cannot be restored here.'), T('Delete samples'))) return; toast(T('Deleting.'), 0); try { await db.change(d => { for (const c of ['characters', 'works', 'worlds']) d[c] = d[c].filter(x => !x.sample) }, 'Delete sample pages'); toast(T('Samples deleted.')) } catch (e) { toast(why(e), 9000) } route() },
  signout() { GH.signOut(); location.hash = ''; location.reload() },
  async sweep() { if (![...COLS].every(c => live.has(c))) return toast(T('Wait until the wiki has finished loading.')); const l = unused(); if (!await ask(L(`Delete ${l.length} unused images?`, `안 쓰는 그림 ${l.length}개를 지울까요?`), T('They leave the site, but stay in the GitHub history.'), T('Delete images'))) return; toast(T('Deleting.'), 0); try { await db.pull(); await assets.delete(unused().map(a => a.id)); toast(T('Unused images deleted.')) } catch (e) { toast(why(e)) } usage = null; route() },
  async backup() { const t = new Date(), n = `character-wiki-${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, 0)}-${String(t.getDate()).padStart(2, 0)}.json`; try { await downloads.save({ filename: n, data: JSON.stringify(RAW, null, 1) }) } catch { toast(T('Backup was not downloaded.')) } }
};
document.addEventListener('click', e => {
  const l = e.target.closest('a[href^="#"]'); 
  const b = e.target.closest('[data-a]:not(form)'); if (b) A[b.dataset.a]?.(b.dataset.v, b, e);
  if (l) { $('q').value = ''; if (E) { if (E.dirty) { keep(); toast(T('Draft kept. Open the editor again to continue.')) } close_() } if (l.hash === location.hash) { route(); scrollTo(0, 0) } } });
document.addEventListener('keydown', e => { if (e.target.matches?.('.sp') && /^( |Enter)$/.test(e.key)) { e.preventDefault(); e.target.classList.toggle('on') } if (E && (e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save() } });
document.addEventListener('submit', async e => { const a = e.target.dataset.a; if (!a) return; e.preventDefault(); if (a === 'save') return save();
  if (a === 'signin') { const t = $('token').value.trim(); if (!t) return $('token').focus(); toast(T('Checking your key.'), 0); try { await GH.signIn(t); location.reload() } catch (x) { toast(x?.code === 'signed_out' ? T('GitHub does not recognise this key. Copy it again.') : why(x), 9000) } return }
  if (!live.has('site')) return toast(T('The wiki is still loading.')); try { await db.pull(); await db.doc('site/main').set({ ...raw('site', 'main'), title: $('s-title').value.trim(), intro: $('s-intro').value.trim(), color: $('s-color').value, ko: { intro: $('s-ko').value.trim() } }); toast(T('Saved.')) } catch (x) { toast(why(x)) } });
document.addEventListener('input', e => { const t = e.target, p = t.dataset?.p;
  if (t.id === 's-dim') { const x = heroOf(); x.dim = +t.value; x.dirty = true; $('s-dimv').textContent = x.dim + '%'; $('huns').hidden = false; for (const d of document.querySelectorAll('.dimmer')) d.style.opacity = x.dim / 100 }
  if (t.id === 'q') return route();
  if (E && p) { put(p, t.type === 'checkbox' ? t.checked : t.value); if (t.dataset.redraw) drawEdit(); else if (/^p[xyz]$/.test(p) && $('crop2')) { $('crop').innerHTML = face(E.data); $('crop2').outerHTML = stand(E.data, 0, 'div', ' id="crop2"') } } });
document.addEventListener('change', e => { const m = e.target.id?.match(/^f-(world|tag|sort|kind)$/); if (m && !E) { F[m[1]] = e.target.value; store.set('filters2', F); route(); $(e.target.id)?.focus() } });
for (const t of ['dragover', 'dragleave', 'drop']) document.addEventListener(t, e => { const d = e.target.closest?.('.drop'); if (t !== 'dragleave') e.preventDefault(); d?.classList.toggle('over', t === 'dragover'); if (t === 'drop' && d) d.dataset.drop === 'hero' ? takeHero(e.dataTransfer.files) : take(e.dataTransfer.files, d.dataset.drop) });
for (const t of ['mouseover', 'mouseout', 'focusin', 'focusout']) main.addEventListener(t, e => { const a = e.target.closest('.duo [data-n]'); if (a) for (const o of a.closest('.duo').querySelectorAll(`[data-n="${a.dataset.n}"]`)) o.classList.toggle('hit', /over|in$/.test(t)) });
addEventListener('pagehide', keep);

/* ---------- opening pictures ----------
   The owner's own pictures fill the opening, dimmed under the title, and follow each other in a shuffled order. */
const dimOf = s => Math.min(85, Math.max(0, +(s.dim ?? 45))) / 100;
const shows = () => { const l = site().hero; return l?.length ? l : [0, 1, 2] };   // three empty frames stand in until there are pictures
let bag = [], cur = null, still = false;
const next = () => { const l = shows(), k = x => x.id ?? x; if (!bag.length) { bag = l.slice(); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]] } if (cur != null && bag.length > 1 && k(bag[0]) === k(cur)) bag.push(bag.shift()) } return bag.shift() };
const now_ = () => { const k = x => x.id ?? x, l = shows(); if (cur == null || !l.some(x => k(x) === k(cur))) { bag = []; cur = null; cur = next() } return cur };
const slide = x => `<div class="slide${x.id ? '' : ' t' + x}">${x.id ? `<img src="${blob(x.id)}" alt="" style="object-position:${+(x.fx ?? 50)}% ${+(x.fy ?? 50)}%">` : PH}</div>`;
const turnSlide = async () => { const b = main.querySelector('.slides'); if (!b || still || calm.matches || document.hidden || E || shows().length < 2 || b.getBoundingClientRect().bottom < 80) return;
  const x = next(), d = document.createElement('div'); d.innerHTML = slide(x); const n = d.firstChild, img = n.querySelector('img');
  if (img) try { await img.decode() } catch { return }
  if (!b.isConnected || still) { bag.unshift(x); return } cur = x; b.append(n);
  n.animate([{ clipPath: 'polygon(-25% 0,0 0,-25% 100%,-25% 100%)' }, { clipPath: 'polygon(-25% 0,125% 0,100% 100%,-25% 100%)' }], { duration: 900, easing: 'cubic-bezier(.77,0,.175,1)' }).finished.then(() => { while (b.children.length > 1 && b.firstChild !== n) b.firstChild.remove() }, () => {}) };
setInterval(turnSlide, 6500);
// Settings: a working copy, saved with its own button.
let H = null;
const heroOf = () => H ||= { list: clone(raw('site', 'main')?.hero || []), dim: Math.round(dimOf(raw('site', 'main') || {}) * 100), dirty: false };
const heroEdit = () => { const x = heroOf(); return `<h2>${T('Opening pictures')}</h2><p>${T('These fill the top of the home page and change in a random order. Wide pictures fit best. Select the part of a picture that should always stay in view.')}</p>
  ${x.list.length ? `<div class="shots">${x.list.map((m, i) => `<div class="shot hs"><button type="button" data-a="focus" data-v="${i}" aria-label="${T('Set the part to keep in view')}"><img src="${blob(m.t || m.id)}" alt="${L('Image', '그림')} ${i + 1}"><i style="left:${+(m.fx ?? 50)}%;top:${+(m.fy ?? 50)}%"></i><span class="dimmer" style="opacity:${x.dim / 100}"></span></button><button type="button" class="sq" data-a="unhero" data-v="${i}" aria-label="${T('Remove this image')}">${ic('x')}</button></div>`).join('')}</div>` : ''}
  ${drop('hero', T('Upload images'))}<label><span>${T('Dimming')} <output id="s-dimv">${x.dim}%</output></span><input type="range" id="s-dim" min="0" max="85" step="5" value="${x.dim}"></label>
  <div class="row"><button type="button" class="go" data-a="savehero">${T('Save')}</button><b id="huns" ${x.dirty ? '' : 'hidden'}>${T('Not saved yet')}</b></div>` };
const drawHero = () => { heroOf().dirty = true; if ($('hero-ed')) $('hero-ed').innerHTML = heroEdit() };
const takeHero = async files => { files = [...files].filter(f => f.type.startsWith('image/') || /\.(heic|heif|png|jpe?g|gif|webp)$/i.test(f.name)); if (!files.length || !assets) return; heroOf(); up.n++; const bad = [];
  for (let i = 0; i < files.length; i++) { toast(L(`Uploading image ${i + 1} of ${files.length}`, `그림 올리는 중 (${i + 1}/${files.length})`), 0);
    try { const { black, cut, cap, ...m } = await one(files[i]); H.list.push({ ...m, fx: 50, fy: 50 }); drawHero() }
    catch (e) { bad.push(files[i].name + ': ' + (e?.code === 'decode' ? T('this browser cannot open the format. Use PNG or JPG.') : why(e))); if (/rate|signed|denied/.test(e?.code)) break } }
  up.n--; toast(bad.length ? bad.join(' ') : T('Images added. Save the page to keep them.'), bad.length ? 9000 : 3500) };

/* ---------- motion ----------
   One idea: a picture is a comic panel being inked. Everything is visible without this code,
   plays once per visit to a page, and is skipped when the device asks for reduced motion. */
const calm = matchMedia('(prefers-reduced-motion:reduce)'), fine = matchMedia('(hover:hover) and (pointer:fine)');
let from = null; const seen = new Set();
// The picture you pick grows into the large picture of the page it opens.
main.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); from = a?.querySelector('.pic') || null }, true);
const turn = paint => {
  const f = from; from = null; if (!document.startViewTransition || calm.matches || document.hidden) return paint();
  if (f?.isConnected) f.style.viewTransitionName = 'panel'; let t;
  const v = document.startViewTransition(() => { paint(); t = f && main.querySelector('.open .pic, .leaf .pic, .leaf button'); if (t) t.style.viewTransitionName = 'panel' });
  v.ready.catch(() => {}); v.finished.catch(() => {}).then(() => { if (t) t.style.viewTransitionName = '' }) };
const eye = new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { eye.unobserve(x.target); x.target.classList.replace('pre', 'ink') } }, { rootMargin: '0px 0px -18% 0px' });
const enter = first => {
  eye.disconnect(); if (calm.matches) return;
  if (first && main.querySelector('.hero')) main.querySelector('.hero').classList.add('first');
  main.querySelectorAll('.sheet, .main5, .rels, .shelf').forEach((g, n) => {
    const k = location.hash + n; if (seen.has(k)) return; seen.add(k);
    const kids = [...g.children], top = kids[0]?.offsetTop, cols = kids.filter(c => c.offsetTop === top).length || 1;
    kids.forEach((c, i) => c.style.setProperty('--i', Math.min(7, i % cols + Math.floor(i / cols))));   // sweep corner to corner
    g.classList.add('pre'); eye.observe(g) }) };
// Large pictures lean a little towards the pointer. The follow is eased, and the loop stops once it settles.
const lean = { x: 0, y: 0, tx: 0, ty: 0, on: 0, box: null };
const leanStep = () => { const l = lean; l.x += (l.tx - l.x) * .12; l.y += (l.ty - l.y) * .12; const pic = l.box?.querySelector('.pic > *'), svg = pic?.querySelector('svg');
  const done = Math.abs(l.tx - l.x) + Math.abs(l.ty - l.y) < .002; if (done) { l.x = l.tx; l.y = l.ty }
  if (pic) pic.style.translate = `${-l.x * 20}px ${-l.y * 14}px`; if (svg) svg.style.translate = `${l.x * 44}px ${l.y * 32}px`;
  if (done || !l.box?.isConnected) l.on = 0; else requestAnimationFrame(leanStep) };
const leanTo = (x, y) => { lean.tx = x; lean.ty = y; if (!lean.on) { lean.on = 1; requestAnimationFrame(leanStep) } };
main.addEventListener('pointermove', e => { if (!fine.matches || calm.matches) return; const b = e.target.closest('.hero, .open');
  if (b) { if (b !== lean.box) { lean.box = b; lean.x = lean.y = 0 } const r = b.getBoundingClientRect(); leanTo((e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5) } else if (lean.box && (lean.tx || lean.ty)) leanTo(0, 0) });
main.addEventListener('pointerleave', () => { if (lean.box) leanTo(0, 0) });

/* ---------- language ---------- */
const paintLang = () => { document.documentElement.lang = LANG; for (const e of document.querySelectorAll('[data-t]')) for (const k of e.dataset.t.split(' ')) { const [at, en] = k.split(':'), v = T(en.replaceAll('_', ' ')); at === 'text' ? e.textContent = v : e.setAttribute(at, v) }
  $('lang-flag').src = `flag-${LANG === 'ko' ? 'kr' : 'gb'}.svg`; $('lang-code').textContent = LANG.toUpperCase(); $('lang').setAttribute('aria-label', L('Language: English', '언어: 한국어'));
  for (const b of $('langs').children) b.setAttribute('aria-current', b.dataset.l === LANG) };
const langMenu = on => { $('lang').setAttribute('aria-expanded', on) };
$('lang').onclick = () => langMenu($('lang').getAttribute('aria-expanded') !== 'true');
$('langs').onclick = e => { const b = e.target.closest('button'); if (!b) return; langMenu(false); $('lang').focus(); if (b.dataset.l === LANG) return;
  LANG = b.dataset.l; try { localStorage.setItem('lang', LANG) } catch {} if (location.search) history.replaceState(null, '', location.pathname + location.hash); paintLang(); local(); E ? drawEdit() : route() };
document.addEventListener('pointerdown', e => { if (!e.target.closest('.lang')) langMenu(false) });
document.querySelector('.lang').addEventListener('focusout', e => { if (e.relatedTarget && !e.relatedTarget.closest('.lang')) langMenu(false) });
document.querySelector('.lang').addEventListener('keydown', e => { const up = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (e.key === 'Escape') { langMenu(false); $('lang').focus() } else if (up) { e.preventDefault(); langMenu(true); const l = [...$('langs').children], i = l.indexOf(document.activeElement); l[(i + up + l.length) % l.length].focus() } });

/* ---------- routing and data ---------- */
const route = () => {
  document.documentElement.style.cssText = skin(); $('logo').textContent = site().title || NAME; const q = $('q').value.trim().toLowerCase();
  if (E) { if (!q) return; keep(); close_() }
  const s = location.hash.slice(1) || 'home', m = s.match(/^([cwp])-(.+)$/), on = m ? { c: 'characters', w: find('works', m[2])?.kind === 'comic' ? 'comics' : 'art', p: 'worlds' }[m[1]] : s;
  for (const a of document.querySelectorAll('nav a, .gear')) a.hash === '#' + on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  if (failed || live.size < COLS.length) { main.innerHTML = `<p class="note">${failed || T('Opening the wiki.')}</p>` + (failed ? foot() : ''); return }
  main.innerHTML = q ? searchView(q) : m ? V[m[1]](m[2]) : ['home', 'characters', 'art', 'comics', 'worlds', 'manage'].includes(s) ? V[s]() : V.home();
  if (!q && s !== 'home' && s !== 'manage') main.insertAdjacentHTML('beforeend', foot()) };
addEventListener('hashchange', () => { if (E) { if (E.dirty) keep(); close_() } $('q').value = ''; $('box').open && $('box').close(); turn(() => { route(); scrollTo(0, 0); enter() }) });

const start = async () => {
  GH.onData = n => { for (const c of COLS) { RAW[c] = n[c] || []; live.add(c) } local() };
  document.body.classList.toggle('edit', GH.owner);
  if (GH.owner) { db = GH.db; assets = GH.assets; downloads = GH.downloads }
  try { await GH.load(() => all()) }
  catch (e) {
    if (!GH.owner) { failed = T('The wiki could not be loaded. Check your connection and reload the page.'); return route() }
    db = assets = null; GH.owner = false; document.body.classList.remove('edit'); toast(why(e), 9000);
    try { await GH.load() } catch { failed = T('The wiki could not be loaded. Check your connection and reload the page.') } }
  route(); enter(true) };
paintLang(); route(); start();
}
