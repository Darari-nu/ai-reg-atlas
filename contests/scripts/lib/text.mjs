// HTMLから、読むための文とリンクを取り出す。文字の突き合わせに使う「そろえ方」もここ
const NAMED = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', middot: '·', bull: '•', yen: '¥', euro: '€', pound: '£', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', eacute: 'é', copy: '©', reg: '®' };
export const unescapeHtml = (s) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, k) => {
  if (k[0] !== '#') return NAMED[k] ?? m;
  const n = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : Number(k.slice(1));
  return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : ' ';
});
const BLOCK = /<\/?(?:p|div|section|article|main|header|footer|nav|aside|h[1-6]|ul|ol|li|dl|dt|dd|table|tr|td|th|br|hr|details|summary|figure|figcaption|form|fieldset|label|option|button|blockquote|pre|address)\b[^>]*>/gi;
const clean = (s) => unescapeHtml(s.replace(/<[^>]+>/g, '')).replace(/[ \t\u00a0\u3000\r\u200b\ufeff]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();

/** ページを { title, text, links:[{text,url,near}], frames } にする。near は前後の文（まとめサイトで、どの項目のリンクかを知るため） */
export function parsePage(html, base) {
  let h = String(html).replace(/<(script|style|svg|template|noscript)\b[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi, ' ');
  const title = clean(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(h)?.[1] ?? '');
  const desc = unescapeHtml(/<meta[^>]+(?:name|property)=["'](?:og:)?description["'][^>]*content=["']([^"']*)["']/i.exec(h)?.[1] ?? '');
  const abs = (u) => { try { const x = new URL(unescapeHtml(u.trim()), base); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
  const frames = [...h.matchAll(/<iframe\b[^>]*\bsrc=["']([^"']+)["']/gi)].map((m) => abs(m[1])).filter((u) => u && !/youtube|vimeo|google|facebook|twitter|tiktok|soundcloud|spotify|recaptcha|doubleclick/i.test(u));
  h = h.replace(/<head\b[\s\S]*?<\/head>/i, ' ');
  const raw = [];
  h = h.replace(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi, (m, attr, inner) => {
    const u = abs(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attr)?.slice(1).find(Boolean) ?? '');
    if (!u) return inner;
    raw.push({ url: u, text: clean(inner.replace(BLOCK, ' ')) });
    return `\u0001${raw.length - 1}\u0002${inner}`;
  });
  const t = clean(h.replace(BLOCK, '\n'));
  const at = new Map([...t.matchAll(/\u0001(\d+)\u0002/g)].map((m) => [Number(m[1]), m.index]));
  const plain = (s) => s.replace(/\u0001\d+\u0002/g, '').replace(/[\u0001\u0002]/g, '');
  const links = raw.map((l, i) => ({ ...l, near: at.has(i) ? plain(t.slice(Math.max(0, at.get(i) - 350), at.get(i) + 350)) : '' }));
  const text = plain(t);
  return { title, text: desc && !text.includes(desc) ? `${desc}\n${text}` : text, links, frames };
}

/** 突き合わせ用に、全角半角・空白・記号のゆれをそろえる */
export const norm = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[“”„«»″]/g, '"').replace(/[‘’‚′`]/g, "'").replace(/[‐‑‒–—―−~〜～]/g, '-').replace(/(\d)[,，](?=\d{3})/g, '$1').replace(/\s+/g, '').replace(/…|\.{3}/g, '');
export const hasQuote = (body, q, min = 4) => norm(q).length >= min && norm(body).includes(norm(q));

/** 文の中の数。「1,000万」「만」も、ふつうの数にして比べる */
export function numbersIn(s) {
  const t = String(s ?? '').normalize('NFKC').replace(/(\d)[,，](?=\d{3})/g, '$1').replace(/만/g, '万').replace(/억/g, '億').replace(/萬/g, '万').replace(/천\s*(?=만|万)/g, '千').replace(/(\d)\s*千\s*万/g, '$1000万');
  const out = new Set(t.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? []);
  for (const m of t.matchAll(/(?:(\d+(?:\.\d+)?)\s*億)?\s*(?:(\d+(?:\.\d+)?)\s*万)?(?:\s*(\d{1,4})(?!\d))?/g)) if (m[1] || m[2]) { const b = (m[1] ? m[1] * 1e8 : 0) + (m[2] ? m[2] * 1e4 : 0); out.add(Math.round(b)); if (m[3]) out.add(Math.round(b + Number(m[3]))); }
  for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*k\b/gi)) out.add(Number(m[1]) * 1000);
  return out;
}

const KEEP = /\bAI\b|人工|生成|KI-|artificial|deadline|clos(?:e|ing)|submission|entr(?:y|ies)|eligib|resident|countr|fee\b|free|cost|pay|prize|award|winner|right|licen[cs]e|copyright|public|20\d\d|締切|締め切|応募|参加|賞|無料|有料|円|権利|著作|公開|国内|在住|마감|접수|기간|참가|자격|상금|시상|무료|유료|저작권|권리|공개|제출|규격|원\b|截止|徵件|征集|參賽|参赛|资格|資格|獎|奖|費|费|授權|授权|著作權|作品|einsend|teilnahme|bewerb|kosten|preis|rechte|veröffentlich/i;
/** 長いページは、はじめの部分と、大事な言葉のある行だけにする（AIに払うお金を節約するため） */
export function focus(text, max = 12_000) {
  if (text.length <= max) return text;
  const head = text.slice(0, 2500); const lines = text.slice(2500).split('\n'); const keep = new Set();
  lines.forEach((l, i) => { if (KEEP.test(l)) { keep.add(i); if (l.length < 40) { keep.add(i - 1); keep.add(i + 1); } } });
  let out = head;
  for (let i = 0; i < lines.length && out.length < max; i++) if (keep.has(i)) out += `\n${lines[i].slice(0, 1500)}`;
  return out.slice(0, max);
}
