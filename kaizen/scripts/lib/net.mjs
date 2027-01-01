// ページとRSSの取得。robots.txt で断られたページは読まない
import Parser from 'rss-parser';
import { decodeHtmlResponse } from './decodeHtml.mjs';

export const UA = 'AIKaizenCasesBot/1.0 (+https://darari-nu.com/kaizen/)';
const TIMEOUT_MS = 15_000;
const parser = new Parser();
const robots = new Map();

async function get(url, fetchImpl) {
  const res = await fetchImpl(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}

/** robots.txt の「*」と自分あての Disallow だけを見る（長く一致した規則を優先、同じ長さなら Allow） */
export function robotsAllows(txt, path, ua = 'aikaizencasesbot') {
  const groups = [];
  let cur = null;
  let lastWasAgent = false;
  for (const raw of String(txt).split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*(.*?)\s*(#.*)?$/i.exec(raw);
    if (!m) continue;
    const key = m[1].toLowerCase();
    if (key === 'user-agent') {
      if (!lastWasAgent) groups.push((cur = { agents: [], rules: [] }));
      cur.agents.push(m[2].toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (cur && m[2]) cur.rules.push({ allow: key === 'allow', path: m[2] });
    }
  }
  const mine = groups.filter((g) => g.agents.includes(ua));
  const rules = (mine.length ? mine : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules);
  let best = null;
  for (const r of rules) {
    const re = new RegExp('^' + r.path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$$/, '__END__').replace(/\$/g, '\\$').replace('__END__', '$'));
    if (re.test(path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  }
  return best ? best.allow : true;
}

export async function allowedByRobots(url, fetchImpl = fetch) {
  const u = new URL(url);
  if (!robots.has(u.origin)) {
    try {
      const res = await fetchImpl(`${u.origin}/robots.txt`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      robots.set(u.origin, res.ok ? await res.text() : res.status >= 500 ? 'User-agent: *\nDisallow: /' : '');
    } catch {
      robots.set(u.origin, 'User-agent: *\nDisallow: /'); // 確かめられないときは読まない
    }
  }
  return robotsAllows(robots.get(u.origin), u.pathname + u.search);
}

const TAIL = /関連記事|関連リンク|あわせて読みたい|こちらもおすすめ|Copyright\s*[©(]|無断転載/;
const strip = (h) => h.replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

/** 記事の本文だけを取り出す。広告や関連記事の数字を、その会社の数字と取りちがえないため */
export function extractBody(html, { maxChars = 20_000 } = {}) {
  const h = html.replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, ' ');
  const title = strip(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(h)?.[1] ?? '');
  const inner = h.replace(/<(header|nav|footer|aside|form)\b[\s\S]*?<\/\1>/gi, ' ');
  const blocks = [...inner.matchAll(/<(article|main)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => strip(m[2])).sort((a, b) => b.length - a.length);
  let t = blocks[0]?.length >= 400 ? blocks[0] : strip(/<body\b[^>]*>([\s\S]*)/i.exec(inner)?.[1] ?? inner);
  // 掲載日が本文の外にあるサイトのために、ページの情報から拾って先頭に足す
  const day = /(?:article:published_time|datePublished)["'][^>]{0,40}?(20\d\d-\d\d-\d\d)/.exec(html)?.[1];
  if (day) t = `掲載日：${day}。 ${t}`;
  const end = t.slice(400).search(TAIL);
  if (end >= 0) t = t.slice(0, 400 + end);
  return { title, text: t.slice(0, maxChars), partial: /会員登録(・ログイン)?(が必要|すると|して)|ログイン\s*または\s*会員登録|会員限定/.test(h) };
}

export async function fetchArticle(url, { fetchImpl = fetch } = {}) {
  if (!(await allowedByRobots(url, fetchImpl))) throw new Error('robots.txt で断られている');
  return extractBody(await decodeHtmlResponse(await get(url, fetchImpl)));
}

/** Bing ニュースの転送URLから、元の記事のURLを取り出す */
export function unwrapBing(link) {
  try {
    const u = new URL(link);
    const t = /(^|\.)bing\.com$/.test(u.hostname) && u.pathname.includes('/news/apiclick.aspx') ? u.searchParams.get('url') : link;
    const out = new URL(t ?? link);
    if (out.protocol === 'http:') out.protocol = 'https:';
    out.hash = '';
    for (const k of [...out.searchParams.keys()]) if (k.startsWith('utm_')) out.searchParams.delete(k);
    return out.protocol === 'https:' ? out.toString() : null;
  } catch {
    return null;
  }
}

export async function searchNews(query, { fetchImpl = fetch, waits = [5_000, 15_000] } = {}) {
  const url = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss`;
  let last;
  for (let i = 0; i <= waits.length; i++) {
    if (i) await new Promise((r) => setTimeout(r, waits[i - 1]));
    try {
      const text = await (await get(url, fetchImpl)).text();
      if (!/^\s*<(\?xml|rss)/i.test(text.replace(/^\uFEFF/, ''))) throw new Error('RSSでない応答'); // Actions からだと時々HTMLが返る
      return (await parser.parseString(text)).items.map((x) => ({ title: x.title ?? '', url: unwrapBing(x.link ?? ''), date: x.isoDate ?? null })).filter((x) => x.url);
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

export function sourceKind(url, { media = [], company = [] }) {
  const h = new URL(url).hostname.toLowerCase();
  const hit = (list) => list.some((d) => h === d || h.endsWith(`.${d}`));
  return hit(company) ? 'company' : hit(media) ? 'media' : null;
}
