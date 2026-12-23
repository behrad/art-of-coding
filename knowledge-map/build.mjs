// Reads resources.mjs + template.html, checks the data, writes ../system-design-4-knowledge-map.html.
//   node build.mjs           build
//   node build.mjs --links   build, then test every link
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { topics, paths, resources } from './resources.mjs';

const OUT = 'system-design-4-knowledge-map.html'; // at the repo root, so links to ebooks/ work
const here = (p) => new URL(p, import.meta.url);
const TYPES = { book: ['Book', 'Books'], case: ['Case study', 'Case studies'], article: ['Article', 'Articles'], paper: ['Paper', 'Papers'], talk: ['Talk', 'Talks'], reference: ['Reference', 'References'] };
const byId = new Map(resources.map((r) => [r.id, r]));
const topicIds = new Set(topics.map((t) => t.id));

const errors = [];
if (byId.size !== resources.length) errors.push('two resources share the same id');
for (const r of resources) {
  const bad = (m) => errors.push(`${r.id || r.title}: ${m}`);
  for (const k of ['id', 'topic', 'type', 'title', 'by', 'url', 'learn']) if (!r[k]) bad(`missing "${k}"`);
  if (topicIds.has(r.id)) bad('id is already used by a topic');
  if (!TYPES[r.type]) bad(`unknown type "${r.type}"`);
  for (const t of [r.topic, ...(r.also ?? [])]) if (!topicIds.has(t)) bad(`unknown topic "${t}"`);
  if (r.also?.includes(r.topic)) bad('"also" repeats its main topic');
  if (r.ebook && !existsSync(here(`../ebooks/${encodeURIComponent(r.ebook)}`))) bad(`no such file in ebooks/: "${r.ebook}"`);
  for (const u of [r.url, ...(r.more ?? []).map((m) => m[1])]) if (!/^https?:\/\//.test(u)) bad(`bad link "${u}"`);
}
for (const p of paths) for (const s of p.steps) if (!byId.has(s)) errors.push(`path "${p.when}": unknown resource "${s}"`);
if (errors.length) { console.error('Not built:\n  ' + errors.join('\n  ')); process.exit(1); }

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ext = (url, label, cls = '') => `<a${cls && ` class="${cls}"`} href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;
const pdf = (r) => r.ebook ? `<a class="pdf" href="ebooks/${encodeURIComponent(r.ebook)}" target="_blank" aria-label="PDF of ${esc(r.title)}">PDF</a>` : '';
const jump = (r) => `<a href="#${r.id}">${esc(r.title)}</a>`;
const lessonText = (l) => l?.length ? (/^\d/.test(l[0]) ? `Lesson${l.length > 1 ? 's' : ''} ` : '') + l.join(', ') : '';
const order = Object.keys(TYPES);
const sorted = (list) => [...list].sort((a, b) => !!b.start - !!a.start || order.indexOf(a.type) - order.indexOf(b.type));

const uses = {};
for (const r of resources) for (const t of r.tags ?? []) uses[t] = (uses[t] ?? 0) + 1;
// A tag used once has nowhere to lead, so it is shown as plain text.
const tag = (t) => uses[t] > 1 ? `<button type="button" data-tag="${esc(t)}">${esc(t)}</button>` : `<i>${esc(t)}</i>`;
const shortBy = (by) => { const a = by.split(', '); return a.length < 3 ? a.join(' and ') : `${a[0]} and others`; };
const item = (r) => `
<li class="item" id="${r.id}" data-type="${r.type}">
  <p class="meta"><span>${TYPES[r.type][0]}</span>${r.start ? '<span class="start">Start here</span>' : ''}</p>
  <h3>${ext(r.url, r.title)}</h3>
  <p class="by">${esc(r.by)}${r.year ? `, ${r.year}` : ''}${pdf(r)}</p>
  ${Array.isArray(r.learn) ? `<ul class="learn">${r.learn.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : `<p class="learn">${esc(r.learn)}</p>`}
  ${r.more ? `<p class="more">See also: ${r.more.map(([l, u]) => ext(u, l)).join(', ')}</p>` : ''}
  <p class="tags">${(r.tags ?? []).map(tag).join('')}${r.lessons ? `<span>${esc(lessonText(r.lessons))}</span>` : ''}</p>
</li>`;

const section = (t) => {
  const own = sorted(resources.filter((r) => r.topic === t.id));
  const others = resources.filter((r) => r.also?.includes(t.id));
  return `
<section class="topic" id="${t.id}" aria-labelledby="h-${t.id}">
  <header><div class="stick">
    <h2 id="h-${t.id}">${esc(t.question)}</h2>
    <p>${esc(t.about)}</p>
    <p class="lessons">${esc(lessonText(t.lessons))}</p>
  </div></header>
  <div>
    <ul class="items">${own.map(item).join('')}</ul>
    ${others.length ? `<div class="also"><h3>Listed elsewhere, also useful here</h3><ul>${others.map((r) => `<li>${jump(r)} <span>${TYPES[r.type][0]}</span></li>`).join('')}</ul></div>` : ''}
  </div>
</section>`;
};

const books = topics.flatMap((t) => resources.filter((r) => r.type === 'book' && r.topic === t.id));
const cell = (b, t) => b.topic === t.id ? '<td><i class="dot"></i><span class="sr">Main subject</span></td>'
  : b.also?.includes(t.id) ? '<td><i class="ring"></i><span class="sr">Also covers</span></td>' : '<td></td>';
const map = `<table>
<thead><tr><th scope="col"><span class="sr">Book</span></th>${topics.map((t) => `<th scope="col"><a href="#${t.id}">${esc(t.name)}</a></th>`).join('')}</tr></thead>
<tbody>${books.map((b) => `<tr><th scope="row"><a href="#${b.id}">${esc(b.title)}</a><span>${esc(shortBy(b.by))}${pdf(b)}</span></th>${topics.map((t) => cell(b, t)).join('')}</tr>`).join('')}</tbody>
</table>`;

const font = (family, w) => {
  const file = here(`fonts/${family}-latin-${w}-normal.woff2`);
  return `@font-face{font-family:${family};font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${readFileSync(file, 'base64')}) format('woff2')}`;
};
const fill = {
  FONTS: [['poppins', 500], ['poppins', 600], ['inter', 400], ['inter', 500]].map((f) => font(...f)).join('\n'),
  COUNT: resources.length, BOOKS: books.length, TOPICS: topics.length,
  UPDATED: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
  MAP: map,
  PATHS: paths.map((p) => `<li><h3>${esc(p.when)}</h3><p class="steps">${p.steps.map((s) => jump(byId.get(s))).join('<span> then </span>')}</p><p>${esc(p.note)}</p></li>`).join(''),
  NAV: topics.map((t) => `<a href="#${t.id}">${esc(t.name)}</a>`).join(''),
  FILTERS: order.filter((k) => resources.some((r) => r.type === k)).map((k) => `<button type="button" data-type="${k}" aria-pressed="false">${TYPES[k][1]}</button>`).join(''),
  SECTIONS: topics.map(section).join(''),
};
const html = readFileSync(here('template.html'), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => fill[k]);
writeFileSync(here(`../${OUT}`), html);
console.log(`Built ${OUT}: ${resources.length} resources, ${topics.length} topics, ${Math.round(html.length / 1024)} KB`);

if (process.argv.includes('--links')) {
  const urls = [...new Set(resources.flatMap((r) => [r.url, ...(r.more ?? []).map((m) => m[1])]))];
  const results = await Promise.all(urls.map(async (u) => {
    try {
      const res = await fetch(u, { signal: AbortSignal.timeout(25000), headers: { 'user-agent': 'Mozilla/5.0 (Macintosh) Chrome/130 Safari/537.36' } });
      await res.body?.cancel();
      return [res.status, u];
    } catch (e) { return [e.cause?.code ?? e.name, u]; }
  }));
  const blocked = results.filter(([s]) => [401, 403, 406, 429].includes(s));
  const broken = results.filter(([s]) => s !== 200 && ![401, 403, 406, 429].includes(s));
  console.log(`${urls.length} links: ${urls.length - blocked.length - broken.length} ok, ${blocked.length} refuse automated checks (open by hand), ${broken.length} broken`);
  for (const [s, u] of [...broken, ...blocked]) console.log(`  ${s}  ${u}`);
}
