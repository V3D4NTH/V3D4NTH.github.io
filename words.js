// Turning text files into html. Used by i write and by the rooms
export const safe = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export const words = t => safe(t).replace(/\*(\S[^*]*)\*/g, '<em>$1</em>').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>');
export const text = async f => { const r = await fetch(f + '.txt'); if (!r.ok) throw f; return (await r.text()).replace(/\r/g, '').trim(); };
export const list = async dir => (await text(dir + 'list').catch(() => '')).split('\n').map(l => l.trim()).filter(Boolean);
