// ページを取ってくる。robots.txt で断られたページは読まない。中身がスクリプトで出るページは、Chrome で開いて読む
import { decodeHtmlResponse, looksGarbled } from '../../../scripts/lib/decodeHtml.mjs';
import { chromeDom } from './chrome.mjs';
import { datesIn } from './dates.mjs';
import { focus, parsePage } from './text.mjs';

export const UA = 'AIMusicContestBot/1.0 (+https://darari-nu.com/ai-music-contests/)';
const TIMEOUT = 20_000;

/** robots.txt。自分あてがなければ「*」を見る（長く一致した規則が勝ち、同じ長さなら Allow） */
export function robotsAllows(txt, path, ua = 'aimusiccontestbot') {
  const groups = []; let cur = null; let agent = false;
  for (const raw of String(txt).split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*(.*?)\s*(#.*)?$/i.exec(raw); if (!m) continue;
    if (/user-agent/i.test(m[1])) { if (!agent) groups.push((cur = { agents: [], rules: [] })); cur.agents.push(m[2].toLowerCase()); agent = true; } else { agent = false; if (cur && m[2]) cur.rules.push({ allow: /^allow/i.test(m[1]), path: m[2] }); }
  }
  const mine = groups.filter((g) => g.agents.includes(ua)); let best = null;
  for (const r of (mine.length ? mine : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules)) {
    const end = r.path.endsWith('$'); const re = new RegExp(`^${(end ? r.path.slice(0, -1) : r.path).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}${end ? '$' : ''}`);
    if (re.test(path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  }
  return best ? best.allow : true;
}


export const site = (u) => { const h = new URL(u).hostname.replace(/^www\./, ''); const p = h.split('.'); return p.slice(/^(?:co|or|go|ne|ac|re|com|org|net|edu|gov|pages|github|vercel|netlify|web|workers)$/.test(p.at(-2)) ? -3 : -2).join('.'); };
export const tidy = (u) => { try { const x = new URL(u); if (x.protocol === 'http:') x.protocol = 'https:'; x.hash = ''; for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ref$|lang$|page$|size$|order$|sort$|cmtPage$)/.test(k)) x.searchParams.delete(k); return x.protocol === 'https:' ? x.href : null; } catch { return null; } };
export const key = (u) => { const x = new URL(tidy(u)); return `${x.hostname.replace(/^www\./, '')}${x.pathname.replace(/\/(index\.\w+)?$/, '').toLowerCase()}${x.search}`; };

/** 取得の道具ひとそろい。試験では get をさしかえる */
export function makeNet({ fetchImpl = fetch, dom = chromeDom, wait = 700, log = console } = {}) {
  const robots = new Map(); const last = new Map();
  const raw = async (url) => { const res = await fetchImpl(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ja,en;q=0.8,ko;q=0.6,zh;q=0.5' }, signal: AbortSignal.timeout(TIMEOUT), redirect: 'follow' }); if (!res.ok) throw new Error(`HTTP ${res.status}`); return res; };
  async function allowed(url) {
    const u = new URL(url);
    if (!robots.has(u.origin)) robots.set(u.origin, raw(`${u.origin}/robots.txt`).then((r) => r.text(), (e) => (/HTTP 4/.test(e.message) ? '' : 'User-agent: *\nDisallow: /')));
    return robotsAllows(await robots.get(u.origin), u.pathname + u.search);
  }
  /** 同じサイトへは、間をあけて1つずつ */
  const turn = (host, fn) => { const p = (last.get(host) ?? Promise.resolve()).then(() => fn()); last.set(host, p.catch(() => {}).then(() => new Promise((r) => setTimeout(r, wait)))); return p; };
  async function text(url) { if (!(await allowed(url))) throw new Error('robots.txt で断られている'); return turn(new URL(url).host, async () => (await raw(url)).text()); }
  async function page(url, { render = 'auto' } = {}) {
    if (!(await allowed(url))) throw new Error('robots.txt で断られている');
    return turn(new URL(url).host, async () => {
      let p = null; let err = null;
      try { const res = await raw(url); const type = res.headers.get('content-type') ?? ''; if (type && !/html|xml|text/.test(type)) throw new Error(`HTMLではない（${type.slice(0, 30)}）`); p = { ...parsePage(await decodeHtmlResponse(res), res.url || url), url: res.url || url, rendered: false }; if (looksGarbled(p.text)) { p = null; err = new Error('文字化けしている'); } } catch (e) { err = e; if (/HTTP 4(04|10)|HTMLではない/.test(e.message)) throw e; }
      const thin = !p || p.text.length < 700 || !datesIn(p.text, new Date().toISOString().slice(0, 10)).length;
      if (render === 'auto' && thin) {
        try { const q = { ...parsePage(await dom(url), url), url, rendered: true }; if (!p || q.text.length > p.text.length * 1.1) p = q; } catch (e) { log.warn(`[contests] ${e.message}：${url}`); }
      }
      if (!p) throw err ?? new Error('読めない');
      return p;
    });
  }
  return { page, text };
}

const RULES = /rule|regel|term|condition|guideline|faq|q&a|eligib|how.?to|enter|entry|submit|submission|award|prize|fee|pricing|contest|competition|teilnahme|bewerb|règlement|regolamento|bases|規約|要項|要領|ルール|応募|募集|参加|賞|よくある|料金|요강|공고|규정|유의|자주|접수|참가|시상|簡章|辦法|规则|規則|章程|參賽|参赛|報名|獎項|常見/i;
const SKIP = /privacy|cookie|login|sign.?in|sign.?up|auth|register|cart|career|press|contact|プライバシー|個人情報|ログイン|개인정보|로그인|隱私|隐私|\.(pdf|zip|docx?|hwpx?|jpe?g|png|mp[34])($|\?)/i;
const STRONG = /rule|regel|term|guideline|faq|fee|規約|要項|ルール|よくある|요강|규정|자주|簡章|辦法|规则|規則/i;

/** 公式ページと、そこからつながる同じサイトの規約・FAQなどを、いっしょに読む */
export async function gather(net, url, { maxPages = 5, today } = {}) {
  const first = await net.page(url); const pages = [first]; const seen = new Set([key(first.url), key(url)]);
  const score = (l) => (STRONG.test(`${l.text} ${new URL(l.url).pathname}`) ? 2 : 0) + (RULES.test(`${l.text} ${new URL(l.url).pathname}`) ? 1 : 0);
  const next = (p, lim) => { const c = []; for (const f of p.frames ?? []) c.push({ url: f, text: 'frame', s: 9 }); for (const l of p.links) { if (site(l.url) !== site(first.url) || SKIP.test(`${l.text} ${l.url}`) || l.text.length > 90) continue; const s = score(l); if (s) c.push({ ...l, s }); } return c.sort((a, b) => b.s - a.s).slice(0, lim); };
  const queue = next(first, 8);
  while (queue.length && pages.length < maxPages) {
    const l = queue.shift(); const k = tidy(l.url) && key(l.url); if (!k || seen.has(k)) continue; seen.add(k);
    try { const p = await net.page(tidy(l.url)); if (norm1(p.text) !== norm1(first.text)) pages.push(p); } catch { /* 読めない下のページは飛ばす */ }
  }
  // 規約らしいページへのリンクが見つからないときは、よくある住所をためす（なければ何もしない）
  const top = new URL(first.url);
  if (!/blog|news|article|board/i.test(top.href) && top.pathname.split('/').filter(Boolean).length <= 1 && !pages.some((p) => STRONG.test(new URL(p.url).pathname))) for (const w of ['rules', 'terms', 'faq']) {
    if (pages.length >= maxPages) break;
    const u = `${top.origin}/${w}`; if (seen.has(key(u))) continue;
    try { const p = await net.page(u, { render: 'never' }); if (p.text.length > 300 && norm1(p.text) !== norm1(first.text)) pages.push(p); } catch { /* ない */ }
  }
  const body = pages.map((p) => p.text).join('\n');
  const room = Math.max(5000, Math.floor(36_000 / pages.length));
  return { url: first.url, title: first.title, pages, body, prompt: pages.map((p, i) => `=== PAGE ${i + 1}: ${p.title} (${p.url}) ===\n${focus(p.text, room)}`).join('\n\n'), links: pages.flatMap((p) => p.links), today };
}
const norm1 = (s) => s.replace(/\s+/g, '').slice(0, 1500);
