// Every page is a text file in pages/. How to add one: pages/HOW.md
const page = document.querySelector('#page'), name = decodeURIComponent(location.search.slice(1).split('&')[0]);
const safe = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const text = async f => { const r = await fetch('pages/' + f + '.txt'); if (!r.ok) throw f; return (await r.text()).replace(/\r/g, '').trim(); };
const read = async f => {                       // title, date, then paragraphs
  const [title, when = '', ...rest] = (await text(f)).split('\n'), [date, ...time] = when.trim().split(' ');
  return { f, title: title.trim(), date, time: time.join(' '), body: rest.join('\n').trim().split(/\n\s*\n/) };
};
const words = t => safe(t).replace(/\*(\S[^*]*)\*/g, '<em>$1</em>').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>');
const para = t => {
  const photo = t.trim().match(/^!\[([^\]]*)\]\(([\w.-]+)\)$/); if (!photo) return `<p>${words(t)}</p>`;
  const [, caption, file] = photo; return `<figure><img src="pages/${file}" alt="${safe(caption)}">${caption && `<figcaption>${words(caption)}</figcaption>`}</figure>`;
};

try {
  if (!name) {
    const list = (await text('list')).split('\n').map(l => l.trim()).filter(Boolean), all = await Promise.all(list.map(f => read(f).catch(() => null)));
    page.innerHTML = '<h1>blog</h1><ul>' + all.filter(Boolean).map(p => `<li><span class="when">${safe(p.date)}</span><a href="?${p.f}">${safe(p.title)}</a></li>`).join('') + '</ul>';
  } else {
    if (!/^[\w-]+$/.test(name)) throw name;
    const p = await read(name); document.title = p.title;
    page.innerHTML = `<h1>${safe(p.title)}</h1><div class="when">${safe(p.date)}<br>${safe(p.time)}</div>` + p.body.map(para).join('') + '<p><a href="./">back to the other pages</a></p>';
    for (const im of page.querySelectorAll('img')) { const tall = () => im.parentNode.classList.toggle('tall', im.naturalHeight > im.naturalWidth); if (im.complete) tall(); im.onload = tall; }
  }
} catch { page.innerHTML = '<p>somebody tore this page out.</p><p><a href="./">back to the other pages</a></p>'; }
