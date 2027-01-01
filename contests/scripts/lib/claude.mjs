// Claude への入口。使ったお金を1回ごとに数え、1週間の上限（config.json の maxUsdPerWeek）に届く前に自分で止まる
// 鍵は環境変数 ANTHROPIC_API_KEY だけ。コードにもログにも出さない
import fs from 'node:fs';
import path from 'node:path';
import { DAY } from './dates.mjs';

// 100万トークンあたりのドル（2026-12 時点の公式の料金表）。表にないモデルは使わない
export const PRICE = {
  'claude-sonnet-5-5': { in: 2, out: 10, read: 0.1, write: 2.5 }, 'claude-sonnet-5-6': { in: 2, out: 10, read: 0.1, write: 2.5 },
  'claude-opus-5-5': { in: 4, out: 20, read: 0.2, write: 5 }, 'claude-opus-5-6': { in: 4, out: 20, read: 0.2, write: 5 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5, read: 0.01, write: 0.125, over: 100_000, times: 5 }, // 10万トークンをこえる頼みごとは5倍
};
export const SEARCH_USD = 0.01; // ネット検索1回（1,000回で10ドル）
const priceOf = (model) => { const k = Object.keys(PRICE).find((m) => String(model).startsWith(m)); if (!k) throw new Error(`料金のわからないモデル（${model}）`); return PRICE[k]; };
export function costUsd(model, u = {}) {
  const p = priceOf(model); const i = u.input_tokens ?? 0; const r = u.cache_read_input_tokens ?? 0; const w = u.cache_creation_input_tokens ?? 0;
  const x = p.over && i + r + w > p.over ? p.times : 1;
  return (x * (i * p.in + r * p.read + w * p.write + (u.output_tokens ?? 0) * p.out)) / 1e6 + (u.server_tool_use?.web_search_requests ?? 0) * SEARCH_USD;
}
/** 頼む前の、いちばん高くついたときの額。文字数からトークンを多めに見つもる */
export function worstUsd(model, text, maxTokens, searches = 0) {
  let wide = 0; for (const c of text) if (c > '\u02ff') wide++;
  const input = (text.length - wide) / 2.5 + wide * 1.3 + 4000 + searches * 22_000;
  return costUsd(model, { input_tokens: input, output_tokens: maxTokens, server_tool_use: { web_search_requests: searches } }) * 1.1;
}

/** その日をふくむ1週間の、はじめの土曜 */
export const weekOf = (today) => { const t = Date.parse(today); return new Date(t - ((new Date(t).getUTCDay() + 1) % 7) * DAY).toISOString().slice(0, 10); };

/** 1週間の財布。土曜の回・予備の回・手で動かした回を、ぜんぶ合わせて数える。1回使うごとにファイルへ書く（途中で落ちても、使った額は消えない） */
export function makeWallet({ file, today, max }) {
  const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []; const week = weekOf(today);
  let w = all.find((x) => x.week === week); if (!w) { w = { week, usd: 0, calls: 0, searches: 0, models: {} }; all.push(w); }
  const run = { usd: 0, calls: 0, searches: 0, models: {} };
  return {
    week, max, run, get spent() { return w.usd; }, get left() { return max - w.usd; },
    add(model, usd, searches = 0) {
      for (const x of [w, run]) { x.usd = Math.round((x.usd + usd) * 1e6) / 1e6; x.calls++; x.searches += searches; x.models[model] = Math.round(((x.models[model] ?? 0) + usd) * 1e6) / 1e6; }
      fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, `${JSON.stringify(all.slice(-60), null, 1)}\n`);
    },
  };
}

export class Stop extends Error {}
/** 待っても、次を頼んでもむだなとき（鍵・残高・混雑） */
const stopWhy = (e) => {
  const s = e?.status; const m = String(e?.message ?? '');
  if (s === 401 || s === 403) return 'ClaudeのAPIの鍵が使えない';
  if (/credit balance|billing|spend(?:ing)? limit|usage limit/i.test(m)) return 'ClaudeのAPIの残高か上限が足りない';
  if (s === 429 || s === 529) return 'ClaudeのAPIが混んでいる';
  return null;
};

/** client は new Anthropic()。試験ではさしかえる */
export function makeClaude({ client, wallet, maxCalls = 80 }) {
  const st = { stopped: null, busy: false };
  const halt = (why) => { st.stopped = why; st.busy = /混んで/.test(why); throw new Stop(why); };
  async function send({ model, system, content, maxTokens, searches = 0, ...rest }) {
    if (st.stopped) throw new Stop(st.stopped);
    if (wallet.run.calls >= maxCalls) halt(`1回に頼む数の上限（${maxCalls}回）に届いた`);
    const worst = worstUsd(model, system + content + JSON.stringify(rest), maxTokens, searches);
    if (worst > wallet.left) halt(`1週間の上限（${wallet.max}ドル）に近づいた`);
    let msg;
    try {
      msg = await client.messages.create({ model, max_tokens: maxTokens, system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }], messages: [{ role: 'user', content }], ...rest });
    } catch (e) {
      if (!e?.status) wallet.add(model, worst * ((client.maxRetries ?? 0) + 1)); // 返事がとちゅうで切れたときは、やり直した回数分のお金がかかったものとして数える
      const why = stopWhy(e); if (why) halt(why);
      throw new Error(`AIを呼べない（${e?.status ?? e?.name ?? 'error'}）`);
    }
    const used = msg.model ?? model; wallet.add(used, costUsd(used, msg.usage), msg.usage?.server_tool_use?.web_search_requests ?? 0);
    return msg;
  }
  const words = (m) => m.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return {
    st, wallet,
    /** 決まった形（JSON Schema）で答えてもらう */
    async json({ model, effort = 'medium', schema, ...o }) {
      const m = await send({ model, ...o, output_config: { effort, format: { type: 'json_schema', schema } } });
      if (m.stop_reason !== 'end_turn') throw new Error(`AIの返事が使えない（${m.stop_reason}）`);
      try { return JSON.parse(words(m)); } catch { throw new Error('決まった形で返ってこなかった'); }
    },
    /** ネットで探してもらう。返すのは、検索の結果に本当に出てきた住所だけ */
    async search({ model, effort = 'low', max = 2, country, ...o }) {
      const tool = { type: 'web_search_20260318', name: 'web_search', max_uses: max, allowed_callers: ['direct'], ...(country ? { user_location: { type: 'approximate', country } } : {}) };
      const m = await send({ model, ...o, searches: max, tools: [tool], output_config: { effort } });
      const hits = m.content.filter((b) => b.type === 'web_search_tool_result' && Array.isArray(b.content)).flatMap((b) => b.content).filter((r) => r.type === 'web_search_result').map((r) => ({ url: r.url, title: r.title ?? '' }));
      const err = m.content.find((b) => b.type === 'web_search_tool_result' && !Array.isArray(b.content))?.content?.error_code;
      return { hits, text: words(m), error: hits.length ? null : (err ?? '結果がない') };
    },
  };
}
