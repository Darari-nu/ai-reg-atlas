// 週に1回の流れ：集める → 読む → 確かめる → 事例にのせる → 今週の話を選ぶ → 書く → 確かめる → ページを作る
// 確かめて通らないものは、のせない。理由は data/log.md に残し、Discord でも知らせる。止めるときは config.json の auto を false に
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { checkRead, toCase } from './lib/check.mjs';
import { audit, pickStory, readArticle, writeWeek } from './lib/claude.mjs';
import { looksGarbled } from './lib/decodeHtml.mjs';
import { fetchArticle, searchNews, sourceKind } from './lib/net.mjs';
import { build, cards, conf as readConf } from './lib/site.mjs';
import { load, save } from './lib/store.mjs';
import { checkWeek, freeProps, freeRules, mondayOf, toWeek } from './lib/week.mjs';

const AI_WORD = /AI|人工知能|ChatGPT|Copilot|Gemini|Claude|LLM/i;
const PAGE = 'https://darari-nu.com/kaizen/';
const KIND = { act: '実際の業務の数字', trial: '実証・試験の数字', est: '試算・見込みの数字', none: '数字なし' };
// 事実のまちがいは、直らなければのせない。言葉のむずかしさだけなら、1回直させて、それでも残る分は通す
const said = (a, turn) => a.problems.filter((p) => p.kind === 'fact' || turn === 0).map((p) => `見直しで指摘：${p.where.slice(0, 40)} → ${p.why.slice(0, 80)}`);

export async function run({
  root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  env = process.env, fetchImpl = fetch, createClient = () => new Anthropic(), waits,
  today = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10), // 日本の日付
  log = console, notifyFile = env.KAIZEN_NOTIFY,
} = {}) {
  const conf = readConf(root);
  if (!conf.auto) { log.log('[kaizen] config.json の auto が false なので、何もしない'); return { off: true }; }
  if (!env.ANTHROPIC_API_KEY) { log.log('[kaizen] 鍵がないので、何もしない'); return { off: true }; }
  const [props, rules] = cards(root);
  const cases = load(root, 'cases.json', []);
  const weeks = load(root, 'weeks.json', []);
  const evidence = load(root, 'evidence.json', []);
  const seen = load(root, 'state/seen.json', {});
  const start = mondayOf(today);
  const out = { start, added: [], dropped: [], week: null, tried: [], usd: 0 };
  const client = createClient();
  const ai = async (fn, o) => {
    if (out.usd >= conf.maxUsd) return { error: `1回の費用の上限（${conf.maxUsd}ドル）に届いた` };
    try { const r = await fn({ client, model: conf.model, ...o }); out.usd += r.usd ?? 0; return r; } catch (e) { return { error: `AIを呼べない（${e.status ?? e.name}）`, down: true }; }
  };
  const drop = (x, why, again = false) => {
    out.dropped.push({ title: x.title, url: x.url, why });
    if (!again) seen[x.url] = { on: today, why: why.join(' / ').slice(0, 200) };
    log.log(`[kaizen] のせない：${x.title}（${why.join(' / ')}）`);
  };

  // 1 集める。検索の語を順番に回し、1つの語で上限を使い切らない
  const known = new Set([...cases.map((c) => c.u), ...Object.keys(seen)]);
  const lists = [];
  for (const q of conf.queries) {
    try { lists.push(await searchNews(q, { fetchImpl, ...(waits ? { waits } : {}) })); } catch (e) { log.warn(`[kaizen] 検索できない：${q}（${e.message}）`); }
  }
  const oldest = Date.parse(`${today}T00:00:00Z`) - conf.lookbackDays * 86_400_000;
  const found = new Map();
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) {
    const x = l[i];
    if (x && !known.has(x.url) && !found.has(x.url) && AI_WORD.test(x.title) && !(x.date && Date.parse(x.date) < oldest) && sourceKind(x.url, conf)) found.set(x.url, x);
  }

  // 2 読む → 機械で確かめる → 別の目で見直す → 事例にのせる
  const bodies = new Map();
  let reads = 0;
  for (const x of found.values()) {
    if (reads >= conf.maxReads) break;
    let a;
    try { a = { ...(await fetchArticle(x.url, { fetchImpl })), url: x.url }; } catch (e) { drop(x, [`開けない：${e.message}`], !/robots/.test(e.message)); continue; }
    if (looksGarbled(a.text)) { drop(x, ['文字化けしている'], true); continue; }
    if (a.text.length < 400) { drop(x, ['読める本文が短すぎる']); continue; }
    reads++;
    // 読む → 機械の検査 → 別の目の見直し。直せる理由なら、1回だけ書き直させる
    const body = `${a.title} ${a.text}`;
    let c = null; let r = null; let why = []; let fix = null; let again = false; let down = false;
    for (let turn = 0; turn < 2 && !c; turn++) {
      r = await ai(readArticle, { article: a, fix });
      if (r.error) { why = [r.error]; again = true; down = r.down; break; }
      const { stop, hold, look } = checkRead(r.value, { body, url: x.url, today, cases, ngWords: conf.ng_words });
      why = [...stop, ...hold];
      if (why.some((w) => /^(対象外|古い|同じ|サイトに国名)/.test(w))) break;
      if (!why.length) {
        const n = toCase(r.value, { url: x.url, today, cases, partial: a.partial });
        const v = await ai(audit, { article: a, look, draft: { 会社: n.n, したこと: n.w, 使ったAI: n.a, 規模: n.z, 効果の種類: KIND[n.k], 効果: n.e } });
        if (v.error) { why = [v.error]; again = true; down = v.down; break; }
        why = said(v.value, turn);
        if (!why.length) c = n;
      }
      fix = { draft: r.value, why };
    }
    if (!c) { drop(x, why, again); if (down) break; continue; }
    cases.push(c);
    evidence.push({ u: x.url, n: c.n, model: conf.model, read_at: today, published: r.value.published, quotes: r.value.quotes });
    bodies.set(x.url, a);
    out.added.push(c);
    log.log(`[kaizen] 事例にのせた：${c.n}`);
  }

  // 3 今週の話。新しい事例と、まだ話にしていない前からの事例の中から選ぶ
  if (weeks[0]?.start >= start) out.tried.push('この週の話は、もうのっている');
  else {
    const told = (c) => weeks.some((w) => w.company === c.n || w.lead.includes(c.n));
    const stock = cases.filter((c) => !out.added.includes(c) && !told(c) && !/\.pdf($|\?)/i.test(c.u) && !seen[`story:${c.u}`]).sort((a, b) => (a.y < b.y ? 1 : -1)).slice(0, 8);
    const pool = [...out.added.filter((c) => !told(c)).map((c) => ({ c, isNew: true })), ...stock.map((c) => ({ c, isNew: false }))].map((x, i) => ({ ...x, id: `c${i + 1}` }));
    const p = await ai(pickStory, { list: pool.map(({ id, c, isNew }) => ({ id, new: isNew, 会社: c.n, したこと: c.w, 規模: c.z, 効果: c.e })) });
    const order = p.error ? [] : [...new Set(p.value.order.map((o) => o.id))].map((id) => pool.find((x) => x.id === id)).filter(Boolean).slice(0, 3);
    if (p.error) out.tried.push(p.error); else if (!order.length) out.tried.push('向いている話がなかった');
    const free = { props: freeProps(props, weeks), rules: freeRules(rules, weeks, { start, gap: conf.ruleGapWeeks }) };
    for (const { c } of order) {
      let a = bodies.get(c.u);
      try { a ??= { ...(await fetchArticle(c.u, { fetchImpl })), url: c.u }; } catch (e) { out.tried.push(`${c.n}：記事を開けない（${e.message}）`); continue; }
      if (a.text.length < 400) { out.tried.push(`${c.n}：読める本文が短すぎる`); seen[`story:${c.u}`] = { on: today, why: '本文が短い' }; continue; }
      let fix = null; let why = [];
      for (let turn = 0; turn < 2 && !out.week; turn++) { // 1回だけ、理由を渡して書き直させる
        const w = await ai(writeWeek, { article: a, name: c.n, kind: c.k, ...free, fix });
        if (w.error) { why = [w.error]; break; }
        why = checkWeek(w.value, { body: `${a.title} ${a.text}`, name: c.n, ...free, ngWords: conf.ng_words });
        if (!why.length) {
          const v = await ai(audit, { article: a, draft: { 見出し: w.value.h1.join(''), 本文: w.value.lead, 月の説明: w.value.moon.kind === 'part' ? `${w.value.moon.whole}のうち、${w.value.moon.part}` : '（なし）', rain: w.value.rain } });
          if (v.error) { why = [v.error]; break; }
          why = said(v.value, turn);
          if (!why.length) out.week = toWeek(w.value, { start, name: c.n, url: c.u, props, rules });
        }
        if (why.length) { log.log(`[kaizen] 今週の話を書き直し：${c.n}（${why.join(' / ')}）`); fix = { draft: w.value, why }; }
      }
      if (out.week) break;
      out.tried.push(`${c.n}：${why.join(' / ')}`);
      if (fix) seen[`story:${c.u}`] = { on: today, why: '2回書いても確かめを通らなかった' };
    }
    if (out.week) { weeks.unshift(out.week); log.log(`[kaizen] 今週の話：${out.week.company}`); }
  }

  // 4 残す → ページを作る（ここの検査で落ちたら、何も公開されない）
  for (const [u, s] of Object.entries(seen)) if (Date.parse(today) - Date.parse(s.on) > 180 * 86_400_000) delete seen[u];
  out.found = found.size; out.reads = reads; out.usd = Number(out.usd.toFixed(4));
  save(root, 'cases.json', cases); save(root, 'weeks.json', weeks); save(root, 'evidence.json', evidence); save(root, 'state/seen.json', seen);
  save(root, 'state/runs.json', [...load(root, 'state/runs.json', []), { on: today, found: out.found, read: reads, added: out.added.length, dropped: out.dropped.length, story: out.week?.company ?? null, usd: out.usd }].slice(-120));
  build(root);
  const f = path.join(root, 'data/log.md');
  fs.writeFileSync(f, `${report(out, today)}\n${fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''}`.slice(0, 200_000));
  const left = freeRules(rules, [], { start }).length;
  if (notifyFile) fs.writeFileSync(notifyFile, JSON.stringify(notice(out, { left })));
  log.log(`[kaizen] 終わり：見つけた${out.found}・読んだ${reads}・のせた事例${out.added.length}・のせない${out.dropped.length}・約$${out.usd}`);
  return out;
}

export function report(o, today) {
  return [`## ${today}（${o.start} の週）`,
    o.week ? `- 今週の話：**${o.week.company}**「${o.week.h1.join('').replace(/[{}]/g, '')}」 小物：${o.week.prop} ルール：${o.week.ruleId} 出典：${o.week.source}` : '- 今週の話：なし（前の週のまま）',
    ...o.tried.map((t) => `  - ${t}`),
    ...o.added.map((c) => `- のせた事例：**${c.n}** ${c.u}`),
    ...o.dropped.map((d) => `- のせなかった：${d.title} ${d.url}\n  - ${d.why.join(' / ')}`),
    `- 費用：約${o.usd}ドル`, ''].join('\n').replaceAll('@', '＠');
}
/** Discord に送る文（送るのは Atlas の scripts/notify-discord.mjs） */
export function notice(o, { left = 99 } = {}) {
  const tail = `事例＋${o.added.length}件・のせなかった${o.dropped.length}件・約${o.usd}ドル${left < 5 ? `・ルールのカードが残り${left}枚` : ''}`;
  return [{ type: 'explainer', label: o.week ? `AIカイゼン：今週の話をのせました（${o.week.company}）${tail}` : `AIカイゼン：今週の話はなし。前の週のままです。${tail}`,
    links: [{ title: o.week ? o.week.h1.join('').replace(/[{}]/g, '') : 'いまのページ', url: PAGE }, ...(o.week ? [{ title: '元の記事', url: o.week.source }] : []), { title: 'のせなかった理由', url: 'https://github.com/Darari-nu/ai-reg-atlas/blob/main/kaizen/data/log.md' }] }];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await run();
