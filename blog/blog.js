// Every page is a text file in pages/. How to add one: pages/HOW.md
import { safe, words, text } from '../words.js';
const page = document.querySelector('#page'), name = decodeURIComponent(location.search.slice(1).split('&')[0]);
const read = async f => {                       // title, date, then paragraphs
  const [title, when = '', ...rest] = (await text('pages/' + f)).split('\n'), [date, ...time] = when.trim().split(' ');
  return { f, title: title.trim(), date, time: time.join(' '), body: rest.join('\n').trim().split(/\n\s*\n/) };
};
const WHEN = /^(\d+\/\d+\/\d+)?\s*(\d+(:\d+)?\s*[ap]m)?$/i;       // a date, a time or both, on its own: goes in the margin
const margin = (...lines) => `<div class="when">${lines.filter(Boolean).map(safe).join('<br>')}</div>`;
const para = t => {
  const at = t.trim().match(WHEN); if (at) return margin(at[1], at[2]);
  const photo = t.trim().match(/^!\[([^\]]*)\]\(([\w.-]+)\)$/); if (!photo) return `<p>${words(t)}</p>`;
  const [, caption, file] = photo; return `<figure><img src="pages/${file}" alt="${safe(caption)}">${caption && `<figcaption>${words(caption)}</figcaption>`}</figure>`;
};

// list.txt: a line starting with # is a tab, the pages under it go in it. Any language's fine
const TABS = ['#5f9e6e', '#d8434b', '#f2c14e', '#8e6bbf', '#4a90c2', '#e4572e'], slug = t => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
const tabs = async () => {
  const all = [{ name: '', pages: [] }];
  for (const l of (await text('pages/list')).split('\n').map(l => l.trim()).filter(Boolean)) if (l[0] === '#') all.push({ name: l.replace(/^#+\s*/, ''), pages: [], col: TABS[(all.length - 1) % TABS.length] }); else all.at(-1).pages.push(l);
  return all.filter(t => t.name || t.pages.length);
};
async function contents() {
  const all = await tabs(), now = all.find(t => '#' + slug(t.name) === decodeURI(location.hash)) || all[0], pages = await Promise.all(now.pages.map(f => read(f).catch(() => null)));
  page.innerHTML = '<h1>i write</h1><nav class="tabs">' + all.filter(t => t.name).map(t => `<a href="#${slug(t.name)}" style="background:${t.col}"${t === now ? ' aria-current="true"' : ''}>${safe(t.name)}</a>`).join('') + '</nav>'
    + (now.name && `<h2>${safe(now.name)}</h2>`) + '<ul>' + (pages.filter(Boolean).map(p => `<li><span class="when">${safe(p.date)}</span><a href="?${p.f}">${safe(p.title)}</a></li>`).join('') || '<li><em>nothing in here yet</em></li>') + '</ul>';
  const row = page.querySelector('.tabs'), on = row.querySelector('[aria-current]'); if (on) row.scrollLeft = on.offsetLeft - 20;      // phones: the row slides
}

try {
  if (!name) {
    await contents(); addEventListener('hashchange', contents);
  } else {
    if (!/^[\w-]+$/.test(name)) throw name;
    const p = await read(name), tab = (await tabs()).find(t => t.pages.includes(name)); document.title = p.title;
    page.innerHTML = `<h1>${safe(p.title)}</h1>` + margin(p.date, p.time) + p.body.map(para).join('') + `<p><a href="./${tab?.name ? '#' + slug(tab.name) : ''}">back to the other pages</a></p>`;
    for (const im of page.querySelectorAll('img')) { const tall = () => im.parentNode.classList.toggle('tall', im.naturalHeight > im.naturalWidth); if (im.complete) tall(); im.onload = tall; im.onerror = () => im.parentNode.remove(); }
  }
} catch { page.innerHTML = '<p>somebody tore this page out.</p><p><a href="./">back to the other pages</a></p>'; }
