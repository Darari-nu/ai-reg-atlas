// 週に1回の流れ：いまの一覧を見直す → 新しいものを探す → 読む → 確かめる → 一覧に足す → check.py に通す → 残す
// 通らないものはのせず、理由を data/log.md に書く。check.py に落ちたら何も書きかえない（ページは前の週のまま）
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { closeChrome } from './lib/chrome.mjs';
import { agree, checkRead, lookNo, proseOf, similar, twin, worthReading } from './lib/check.mjs';
import { datesIn, DAY, jstDay } from './lib/dates.mjs';
import { makeWallet, weekOf } from './lib/claude.mjs';
import { find, webSearch } from './lib/find.mjs';
import { gather, key, makeNet, site } from './lib/net.mjs';
import { makeReader } from './lib/read.mjs';
import { hasQuote } from './lib/text.mjs';

const PAGE = 'https://darari-nu.com/ai-music-contests/';
const LOG = 'https://github.com/Darari-nu/ai-reg-atlas/blob/main/contests/data/log.md';
const SHARED = /okko\.kr|miora\.design|ganjingworld\.com|pixai\.art|mvland\.cn|gbnews\.kr|hkust\.edu\.hk|go\.kr$|naver|blog/i; // 1つのサイトに、いくつもコンテストがある所
const readJson = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
const ago = (d, today) => Math.round((Date.parse(today) - Date.parse(d)) / DAY);

export async function run({ root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), today = jstDay(Date.now()), net = makeNet(), makeAi = null, log = console, notifyFile = process.env.CONTESTS_NOTIFY, force = false, sources = null } = {}) {
  const f = (...p) => path.join(root, ...p); const now = today === jstDay(Date.now()) ? Date.now() : Date.parse(`${today}T10:00:00+09:00`);
  const conf = { ...readJson(f('config.json')), ...(sources ?? readJson(f('sources.json'))) };
  if (!conf.auto) { log.log('[contests] config.json の auto が false なので、何もしない'); return { off: true }; }
  const cur = readJson(f('public/contests.json')); const ev = readJson(f('data/evidence.json'), {}); const seen = readJson(f('data/state/seen.json'), {}); const items = readJson(f('data/state/items.json'), {}); const runs = readJson(f('data/state/runs.json'), []);
  // 1週間に1回（土曜から数える）。予備の回が動くのは、土曜に動かなかったときと、Claude が混んでいて途中で終わったときだけ
  const week = weekOf(today); const mine = runs.filter((r) => r.on >= week);
  if (!force && mine.length && !(mine.at(-1).busy && mine.length < 3)) { log.log('[contests] 今週の分は終わっているので、何もしない'); return { done: true }; }
  const wallet = makeWallet({ file: f('data/state/spend.json'), today, max: conf.maxUsdPerWeek });
  const ai = makeAi ? makeAi({ wallet, maxCalls: conf.maxCalls }) : { st: { stopped: 'ClaudeのAPIの鍵がない' }, json: async () => { throw new Error('鍵がない'); } };
  const reader = { ...makeReader({ ai, conf, today }), st: ai.st };
  const out = { today, added: [], changed: [], removed: [], same: 0, unread: [], skipped: [], waiting: [], health: [], reads: 0 };
  let list = structuredClone(cur.contests); const allowChange = new Set(); const allowRemove = new Set();
  const open = () => list.filter((c) => Date.parse(c.deadline) >= now);
  const drop = (id, why) => { list = list.filter((c) => c.id !== id); allowRemove.add(id); delete ev[id]; out.removed.push({ id, why }); log.log(`[contests] 外した：${id}（${why}）`); };
  /** 読む → コードの検査（だめなら理由をわたして1回だけ読み直し）→ 2人目が読む。{ entry } か { no:[理由], final } を返す */
  async function judge(g, taken) {
    let fix = null; let no = [];
    for (let turn = 0; turn < 2; turn++) {
      const r = await reader.read(g, fix); out.reads++;
      const a = checkRead(r, g, { today, taken }); if (a.stop.length) return { no: a.stop, final: true };
      no = a.hold;
      if (!no.length) {
        const v = await reader.check(g, proseOf(a.entry));
        no = agree(r, v);
        if (no.some((x) => /参加費は「paid」|日本は対象外|AIは「not_allowed」|曲もMVも/.test(x))) return { no, final: true };
        const wrong = v.wrong.filter((w) => w.verdict !== 'supported' && proseOf(a.entry).some((p) => p.includes(w.sentence) || similar(p, w.sentence) > 0.7)).map((w) => `ページと合わない文：${w.sentence.slice(0, 60)} → ${w.why.slice(0, 80)}`);
        if (!no.length && !wrong.length) return a;
        no = [...no, ...wrong];
      }
      fix = no;
    }
    return { no };
  }

  // 1 いまの一覧の見直し。締切などの「元の文」がそのまま残っていれば、AIを使わずに確かめたことにする
  for (const c of open()) {
    if (conf.never.includes(c.id)) { drop(c.id, '設定でのせないことにした'); continue; }
    const e = ev[c.id]; let g = null;
    try {
      if (e) { const pages = []; for (const u of e.pages.slice(0, 5)) try { pages.push(await net.page(u)); } catch (x) { if (u === e.url) throw x; } g = { url: c.url, pages, body: pages.map((p) => p.text).join('\n') }; } else if (c.link_type === 'news') g = { ...(await gather(net, c.url, { maxPages: 1, today })) }; else g = await gather(net, c.url, { today });
    } catch (x) { out.unread.push({ id: c.id, why: x.message }); }
    if (g && e && Object.values(e.quotes).every((q) => hasQuote(g.body, q)) && !moved(g.body, e.body_moved)) { c.checked = today; out.same++; continue; }
    if (g && reader.st.stopped) out.waiting.push(c.url);
    else if (g) {
      try {
        if (e) g = await gather(net, c.url, { today });
        if (g.body.length < 250) throw new Error('ページの中身が読めない');
        const a = await judge(g, new Set());
        if (a.entry) {
          const n = a.entry; const diff = ['deadline', 'fee', 'japan'].filter((k) => n[k] !== c[k] && n[k] !== 'unstated'); // 「記載なし」へ弱めるのは、読み落としかもしれないのでしない
          if (n.time_stated === false && n.deadline.slice(0, 10) === c.deadline.slice(0, 10) && diff[0] === 'deadline') diff.shift();
          // 締切をうしろへ動かすのは、前の締切の文がページから消えたときだけ（ページどうしで日付がちがう所で、のばしてしまわないため）
          if (diff[0] === 'deadline' && n.deadline > c.deadline && (!e || hasQuote(g.body, e.quotes.deadline))) { out.unread.push({ id: c.id, why: `もっと遅い締切（${n.deadline.slice(0, 16)}）の文があるが、前の締切が消えたと確かめられない` }); continue; }
          const gap = Date.parse(n.deadline) - Date.parse(c.deadline);
          ev[c.id] = { ...a.evidence, body_moved: moved(g.body) };
          if (!diff.length) { c.checked = today; out.same++; } else {
            for (const k of ['deadline', 'time_stated', 'deadline_note', 'fee', 'fee_note', 'japan', 'japan_note', 'opens']) { if (n[k] === undefined) { if (k !== 'fee' && k !== 'japan') delete c[k]; } else c[k] = n[k]; }
            c.checked = today; allowChange.add(c.id); out.changed.push({ id: c.id, name: c.name, what: diff.map((k) => (k === 'deadline' ? `締切${gap > 0 ? 'がのびた' : 'が早まった'}（${c.deadline.slice(0, 16)}）` : k)).join('、') });
          }
          continue;
        }
        if (a.final && !/締切が(過ぎ|書いて)|コンテストのページではない|曲もMVも/.test(a.no[0])) {
          // のっているものを外すのは、もう一度べつに読んで、同じ答えになったときだけ
          const v = await reader.check(g, []); const same = lookNo({ ...v, is_contest: true }, g);
          if (same) { drop(c.id, a.no.join(' / ')); continue; }
          a.no.push('2人目の読みは、対象外ではない');
        }
        out.unread.push({ id: c.id, why: a.no.join(' / ') });
      } catch (x) { if (reader.st.stopped) out.waiting.push(c.url); else out.unread.push({ id: c.id, why: x.message }); }
    }
    if (ago(c.checked, today) > 30) drop(c.id, '30日より長く確かめられていない');
  }
  for (const c of [...list]) if (Date.parse(c.deadline) < now - 56 * DAY) { list = list.filter((x) => x !== c); delete ev[c.id]; seen[key(c.url)] = { on: today, why: '前の回が終わった。次の回を待つ', retry: 28, title: c.name, url: c.url }; }

  // 2 新しいものを探す
  const got = await find({ net, conf, today, seenItems: items, log }); out.health = got.health;
  if (!reader.st.stopped && !mine.some((r) => r.searched)) {
    const w = await webSearch({ ai, conf, today, log }); out.searched = w.health.some((h) => !h.error); out.health.push(...w.health);
    for (const l of w.leads) { const e = got.leads.find((x) => x.key === l.key); if (e) { e.from.push(...l.from); e.music = true; } else got.leads.push(l); }
  }
  const known = new Set(list.map((c) => key(c.url))); const hosts = new Map(open().filter((c) => c.link_type === 'official' && !SHARED.test(new URL(c.url).hostname)).map((c) => [new URL(c.url).hostname.replace(/^www\./, ''), c.id]));
  for (const [k, s] of Object.entries(seen)) if (s.url && s.retry != null && ago(s.on, today) >= s.retry && !got.leads.some((l) => l.key === k)) got.leads.push({ url: s.url, key: k, title: s.title ?? '', from: ['前に見たページ'], deadline: null, music: true, paid: false });
  const leads = got.leads.filter((l) => {
    if (known.has(l.key) || hosts.has(new URL(l.url).hostname.replace(/^www\./, '')) || conf.never.includes(l.url)) return false;
    const s = seen[l.key]; if (s && ago(s.on, today) < (s.retry ?? 45)) return false;
    const h = Object.keys(conf.cannotRead).find((d) => new URL(l.url).hostname.endsWith(d)); if (h) { note(l, [conf.cannotRead[h]], 90); return false; }
    return !l.deadline || l.deadline >= today;
  }).sort((a, b) => b.music - a.music || Boolean(b.picked) - Boolean(a.picked) || b.from.length - a.from.length || String(a.deadline ?? '9').localeCompare(String(b.deadline ?? '9')));
  function note(l, why, retry) { seen[l.key] = { on: today, why: why.join(' / ').slice(0, 300), retry, title: l.title.slice(0, 80), url: l.url }; out.skipped.push({ title: l.title || l.url, url: l.url, why, music: l.music }); }
  out.found = got.leads.length; out.fresh = leads.length;

  // 3 読む → 確かめる → 足す
  /** 次に持ちこす。まとめサイトの分は来週また見つかるが、検索で見つけた分は覚えておかないと消える */
  const later = (l, why) => { out.waiting.push(l.url); (out.queue ??= {})[why] = (out.queue[why] ?? 0) + 1; seen[l.key] = { on: today, why: `次に持ちこし：${why}`, retry: 0, title: l.title.slice(0, 80), url: l.url }; };
  const t0 = Date.now(); const mins = conf.maxMinutes ?? 45; const taken = new Set(list.map((c) => c.id)); const ready = []; let pages = 0;
  // 3-1 ページを開いて、コードだけでふるい落とす（お金はかからない）。ちがうサイトは同時に開く
  const queue = [...leads]; const open1 = async () => {
    for (let l = queue.shift(); l; l = queue.shift()) {
      if (pages >= conf.maxPages || Date.now() - t0 > mins * 0.55 * 60_000) { if (l.music) later(l, 'ページをまだ開いていない'); continue; }
      pages++; let g;
      try { g = await gather(net, l.url, { today, maxPages: l.music ? 5 : 3 }); } catch (x) { note(l, [`開けない：${x.message}`], /robots|404|410/.test(x.message) ? 60 : 6); continue; }
      const no = worthReading(g, today); if (no) { note(l, [no], /中身が読めない/.test(no) ? 13 : 45); continue; }
      if (twin({ name: l.title, host: '', deadline: `${l.deadline ?? '2000-01-01'}T23:59:00+09:00` }, open())) { note(l, ['もうのっているコンテストの、別の入口らしい'], 30); continue; }
      ready.push({ l, g });
    }
  };
  await Promise.all(Array.from({ length: conf.atOnce ?? 6 }, open1)); ready.sort((a, b) => leads.indexOf(a.l) - leads.indexOf(b.l)); out.opened = pages;
  // 3-2 安いモデルの下見
  const good = [];
  for (const [i, x] of ready.entries()) {
    if (reader.st.stopped || i >= (conf.maxLooks ?? 80)) { later(x.l, '下見をまだしていない'); continue; }
    try { const r = await reader.look(x.g); const no = lookNo(r, x.g); if (no) note(x.l, [no], 45); else if (/^20\d\d-\d\d-\d\d$/.test(r.deadline_date) && r.deadline_date < today && hasQuote(x.g.body, r.deadline_quote)) note(x.l, [`下見：締切が過ぎている（${r.deadline_date}）`], 45); else if (twin({ name: r.name, host: '', deadline: `${r.deadline_date || '2000-01-01'}T23:59:00+09:00` }, open())) note(x.l, ['もうのっているコンテストの、別の入口らしい'], 30); else good.push({ ...x, r }); } catch (e) { if (reader.st.stopped) later(x.l, '下見をまだしていない'); else note(x.l, [e.message], 6); }
  }
  // 3-3 見こみのある順に、ていねいに読む。公式ページ → AIと無料がはっきり → 締切が近い
  const rank = ({ r }) => (r.page_by === 'organizer' ? 4 : 0) + (r.ai_status === 'allowed' ? 2 : 0) + (r.fee_status === 'free' ? 1 : 0); const end = ({ r }) => r.deadline_date || '9';
  good.sort((a, b) => rank(b) - rank(a) || end(a).localeCompare(end(b)));
  const done = []; const sameOne = (a, b) => similar(a.r.name, b.r.name) > 0.55 && (!a.r.deadline_date || !b.r.deadline_date || Math.abs(Date.parse(a.r.deadline_date) - Date.parse(b.r.deadline_date)) <= 3 * DAY);
  for (const x of good) {
    const { l, g } = x; const twins = done.filter((d) => sameOne(d, x));
    if (twins.some((d) => d.closed) || twins.length > 1) { note(l, [`同じコンテスト「${twins[0].r.name.slice(0, 40)}」の別のページ`], 30); continue; }
    if (reader.st.stopped || out.reads >= conf.maxReads * 2) { later(l, '読む順番まち'); continue; }
    try {
      const a = await judge(g, taken); done.push(x);
      if (!a.entry) { x.closed = Boolean(a.final); note(l, a.no, a.final ? 60 : 27); continue; }
      const c = a.entry; const t = twin(c, open()); const more = [];
      if (t) { x.closed = true; note(l, [`もうのっている「${t.name}」と同じらしい`], 30); continue; }
      if (c.fee === 'unstated' && l.paid) more.push('公式に参加費の記載がなく、まとめサイトには有料らしい言葉がある');
      if (l.deadline && Math.abs(Date.parse(`${l.deadline}T23:59:00+09:00`) - Date.parse(c.deadline)) > 4 * DAY) more.push(`締切が、まとめサイト（${l.deadline}）と大きくちがう（${c.deadline.slice(0, 10)}）`);
      if (Date.parse(c.deadline) < now + DAY) more.push('締切まで1日もない');
      if (more.length) { note(l, more, 20); continue; }
      x.closed = true; list.push(c); taken.add(c.id); ev[c.id] = { ...a.evidence, body_moved: moved(g.body) }; out.added.push(c); log.log(`[contests] のせた：${c.name}`);
    } catch (e) { if (reader.st.stopped) later(l, '読む順番まち'); else note(l, [e.message], 6); }
  }

  // 4 check.py に通す。新しい1件のせいで落ちるなら、その1件だけ外してもう一度
  const gate = () => {
    const d = { version: 1, updated: today, contests: list.sort((a, b) => a.deadline.localeCompare(b.deadline)) }; const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ct-')), 'new.json'); fs.writeFileSync(tmp, `${JSON.stringify(d, null, 1)}\n`);
    try { return { ok: true, tmp, msg: execFileSync('python3', ['-I', f('tools/check.py'), tmp, '--old', f('public/contests.json'), '--today', today, '--allow-change', ...allowChange, '--allow-remove', ...allowRemove], { encoding: 'utf8' }) }; } catch (e) { return { ok: false, msg: e.stdout || e.message }; }
  };
  let r = gate();
  if (!r.ok) {
    for (const c of [...out.added]) if (r.msg.includes(`× ${c.id}:`)) { list = list.filter((x) => x.id !== c.id); out.added = out.added.filter((x) => x !== c); delete ev[c.id]; out.skipped.push({ title: c.name, url: c.url, why: r.msg.split('\n').filter((x) => x.startsWith(`× ${c.id}:`)), music: true }); }
    r = gate();
  }
  if (!r.ok) throw new Error(`check.py に落ちたので、何も書きかえない\n${r.msg}`);
  const dead = out.health.filter((h) => h.error).length;
  out.waiting = [...new Set(out.waiting)]; out.stopped = reader.st.stopped; out.calls = wallet.run.calls; out.cost = { ...wallet.run, week: wallet.spent, max: wallet.max }; out.open = open().length;
  if (dead === out.health.length) out.stopped ??= 'まとめサイトがどれも読めない';
  fs.mkdirSync(f('data/state'), { recursive: true });
  const save = (p, d) => fs.writeFileSync(f(p), `${JSON.stringify(d, null, 1)}\n`);
  fs.copyFileSync(r.tmp, f('public/contests.json')); save('data/evidence.json', ev); save('data/state/seen.json', seen); save('data/state/items.json', items);
  save('data/state/runs.json', [...runs, { on: today, open: out.open, found: out.found, fresh: out.fresh, reads: out.reads, calls: out.calls, usd: wallet.run.usd, searches: wallet.run.searches, models: wallet.run.models, searched: Boolean(out.searched), busy: Boolean(reader.st.busy && out.waiting.length), added: out.added.map((c) => c.id), changed: out.changed.map((c) => c.id), removed: out.removed.map((c) => c.id), unread: out.unread.length, waiting: out.waiting.length, queue: out.queue ?? {}, opened: out.opened, sources: out.health.map((h) => `${h.name}:${h.n}`) }].slice(-120));
  const lf = f('data/log.md'); fs.writeFileSync(lf, `${report(out)}\n${fs.existsSync(lf) ? fs.readFileSync(lf, 'utf8') : ''}`.slice(0, 200_000));
  if (notifyFile) fs.writeFileSync(notifyFile, JSON.stringify(notice(out)));
  log.log(`[contests] 終わり：募集中${out.open}・足した${out.added.length}・変えた${out.changed.length}・外した${out.removed.length}・AI ${out.calls}回・${usd(out.cost.usd)}・持ちこし${out.waiting.length}`);
  return out;
}

/** 延長・変更・中止らしい言葉の数。前の週より増えたら、読み直す */
function moved(body, before) {
  const n = (body.match(/延長|延期|締切変更|中止|연장|변경 공고|취소되|延長|延期|取消|extended|postponed|cancell?ed|verlängert|abgesagt/gi) ?? []).length;
  return before === undefined ? n : n > before;
}

const usd = (n) => `${n.toFixed(2)}ドル`;
const models = (c) => Object.entries(c.models).map(([m, v]) => `${m} ${usd(v)}`).join('、') || 'AIは使っていない';
export function report(o) {
  const L = [`## ${o.today}`, `- 募集中と募集前：${o.open}件。見直して変わりなし：${o.same}件。AIを呼んだ回数：${o.calls}回${o.stopped ? `（途中まで：${o.stopped}）` : ''}`, `- 使ったお金：今回 ${usd(o.cost.usd)}、今週の合計 ${usd(o.cost.week)}（上限 ${usd(o.cost.max)}）。うちネット検索 ${o.cost.searches}回で ${usd(o.cost.searches * 0.01)}。モデル：${models(o.cost)}`];
  for (const c of o.added) L.push(`- 足した：**${c.name}** 締切 ${c.deadline.slice(0, 16).replace('T', ' ')} ${c.url}`);
  for (const c of o.changed) L.push(`- 変えた：${c.name}（${c.what}）`);
  for (const c of o.removed) L.push(`- 外した：${c.id}（${c.why}）`);
  for (const c of o.unread) L.push(`- 確かめられなかった（一覧はそのまま）：${c.id}（${c.why}）`);
  if (o.waiting.length) L.push(`- 次に持ちこし：${o.waiting.length}件（${Object.entries(o.queue ?? {}).map(([k, v]) => `${k} ${v}`).join('、')}）`, ...o.waiting.slice(0, 20).map((u) => `  - ${u}`));
  const s = o.skipped.filter((x) => x.music); if (s.length) L.push(`- のせなかったもの（音楽の手がかりがあるもの）：${s.length}件`, ...s.map((x) => `  - ${x.title} ${x.url}\n    - ${x.why.join(' / ')}`));
  if (o.skipped.length > s.length) L.push(`- ほかに、音楽の手がかりがないもの：${o.skipped.length - s.length}件`);
  L.push(`- 探した場所：${o.health.map((h) => `${h.name} ${h.error ? `×（${h.error}）` : `${h.n}件`}`).join('、')}`, '');
  return L.join('\n').replaceAll('@', '＠');
}
export function notice(o) {
  const b = []; if (o.added.length) b.push(`新しく${o.added.length}件`); if (o.changed.length) b.push(`変わった${o.changed.length}件`); if (o.removed.length) b.push(`外した${o.removed.length}件`);
  const dead = o.health.filter((h) => h.error).length;
  return [{ type: 'explainer', label: `AI音楽コンテスト：${b.join('・') || '変わりなし'}（募集中${o.open}件）。${usd(o.cost.usd)}・${Object.keys(o.cost.models).join('＋') || 'AIなし'}${o.stopped && o.waiting.length ? `。${o.stopped}ので${o.waiting.length}件は次に` : ''}${dead ? `。探す場所${dead}か所が読めません` : ''}`.slice(0, 118),
    links: [{ title: 'ページ', url: PAGE }, ...o.added.slice(0, 3).map((c) => ({ title: c.name, url: c.url })), { title: 'のせなかった理由', url: LOG }] }];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { makeClaude } = await import('./lib/claude.mjs'); let makeAi = null;
  if (process.env.ANTHROPIC_API_KEY) { const { default: Anthropic } = await import('@anthropic-ai/sdk'); const client = new Anthropic({ maxRetries: 2, timeout: 300_000 }); makeAi = (o) => makeClaude({ client, ...o }); } else console.warn('[contests] ANTHROPIC_API_KEY がない。AIを使わない見直しだけをする');
  try { await run({ makeAi, force: process.argv.includes('--force') }); } finally { await closeChrome(); }
}
