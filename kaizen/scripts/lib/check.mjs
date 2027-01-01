// 載せる前の機械の検査。AIの言うことは信じず、本文と突き合わせる。
//  stop … 載せない（data/state/seen.json に残し、くり返し読まない）
//  hold … あやしい。全部自動なので、これものせない（理由を残す）
import { FLAGS, ROOMS } from './schema.mjs';

/** 突き合わせ用に、全角半角・空白・桁区切りのちがいをそろえる */
export const norm = (s) => String(s ?? '').normalize('NFKC').replace(/(\d)[,，](?=\d{3})/g, '$1').replace(/\s+/g, '').toLowerCase();
/** 文の中の数。「1万5000人」は 15000、「31万件」は 310000 として読む */
export const numbersIn = (s) => String(s ?? '').normalize('NFKC').replace(/(\d)[,，](?=\d{3})/g, '$1')
  .replace(/(?:(\d+(?:\.\d+)?)億)?(?:(\d+(?:\.\d+)?)万)?(\d+(?:\.\d+)?)?/g, (m, o, w, r) => (o || w ? ` ${Math.round((o ? o * 1e8 : 0) + (w ? w * 1e4 : 0) + (r ? Number(r) : 0))} ` : m))
  .match(/\d+(?:\.\d+)?/g) ?? [];
export const normCompany = (s) => norm(s).replace(/株式会社|\(株\)|グループ|ホールディングス|hd$/g, '').replace(/[(（].*$/, '');

// 本文に無いのに書かれたら止める、AIの会社名・製品名
export const AI_NAMES = ['chatgpt', 'gpt-4o', 'gpt-4', 'gpt-5', 'openai', 'azure', 'copilot', 'gemini', 'vertex', 'google', 'claude', 'anthropic', 'bedrock', 'aws', 'llama', 'mistral', 'watson', 'siemens', 'deepseek', 'qwen', 'elyza'];
const EST = /見込|試算|目標|推計|想定|期待|アンケート|予定/;
const TRIAL = /実証|検証|試験|パイロット|poc|トライアル/i;

export function checkRead(r, { body, url, today, cases, ngWords = [], maxAgeDays = 400 }) {
  const stop = [];
  const hold = [];
  const look = []; // 見直しのAIに、とくに確かめてもらう所
  if (!r.usable) return { stop: [`対象外：${r.reason || '理由なし'}`], hold, look };
  const nb = norm(body);

  // 1 日付
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(r.published);
  if (!m) stop.push('発表日が読み取れない');
  else {
    const day = Date.parse(`${m[1]}-${m[2]}-${m[3] ?? '01'}T00:00:00Z`);
    const now = Date.parse(`${today}T00:00:00Z`);
    if (Number.isNaN(day) || day > now + 86_400_000) stop.push(`発表日がおかしい：${r.published}`);
    else if (now - day > maxAgeDays * 86_400_000) stop.push(`古い：${r.published}`);
    if (!r.quotes.published) stop.push('発表日の元の文がない');
  }

  // 2 引用が本文にそのままあるか
  for (const [k, q] of Object.entries(r.quotes)) if (q && !nb.includes(norm(q))) stop.push(`引用が本文に見つからない（${k}）`);
  for (const k of ['company', 'what']) if (!r.quotes[k]) stop.push(`元の文がない（${k}）`);
  if (!nb.includes(normCompany(r.company))) stop.push('会社名が本文に見つからない');

  // 3 数字はぜんぶ本文にあるか
  const inBody = new Set(numbersIn(body));
  for (const k of ['what', 'scale', 'effect']) for (const n of numbersIn(r[k])) if (!inBody.has(n)) stop.push(`本文にない数字（${k}）：${n}`);

  // 4 AIの名前
  for (const a of AI_NAMES) if (norm(`${r.ai}${r.what}`).includes(norm(a)) && !nb.includes(norm(a))) stop.push(`本文にないAIの名前：${a}`);
  if (r.model_level !== 'hidden' && !r.quotes.ai) stop.push('AIの名前の元の文がない');
  if (r.model_level === 'version' && !numbersIn(r.quotes.ai).length) stop.push('版まで公開とあるが、元の文に版の番号がない');

  // 5 数字の種類
  if (r.effect_kind !== 'none') {
    if (!numbersIn(r.effect).length) stop.push('効果の種類があるのに数字がない');
    if (!r.quotes.effect) stop.push('効果の元の文がない');
    const at = r.quotes.effect ? nb.indexOf(norm(r.quotes.effect)) : -1;
    const near = at < 0 ? '' : nb.slice(Math.max(0, at - 60), at + norm(r.quotes.effect).length + 60);
    if (r.effect_kind === 'act' && EST.test(near)) look.push('「実績」としているが、近くに見込み・試算などの言葉がある');
    if (r.effect_kind === 'act' && TRIAL.test(near)) look.push('「実績」としているが、近くに実証・検証などの言葉がある');
  }

  // 6 重なり
  if (cases.some((c) => c.u === url)) stop.push('同じ出典がもう載っている');
  const same = cases.filter((c) => normCompany(c.n) === normCompany(r.company));
  if (same.length) hold.push(`同じ会社の話がもうある：${same.map((c) => c.n).join('、')}`);

  // 7 言葉と形
  const text = [r.company, r.what, r.ai, r.scale, r.effect].join(' ');
  for (const w of ngWords) if (text.includes(w)) stop.push(`入れない言葉：${w}`);
  if (/[<>]|https?:/.test(text)) stop.push('文の中に記号かURLが入っている');
  if (!/[ぁ-ん]/.test(r.what)) stop.push('日本語の文になっていない');
  if (!FLAGS[r.country]) stop.push('サイトに国名の用意がない国（足すときは schema.mjs の FLAGS とサイトの両方）');
  return { stop: [...new Set(stop)], hold, look };
}

/** 並び順の番号。同じ月の中では、あとから足したものが上に来る */
export function nextY(month, cases) {
  const used = cases.filter((c) => c.y.startsWith(month)).map((c) => c.y.slice(7)).filter((s) => /^[a-z]*$/.test(s)).sort();
  const last = used.at(-1) ?? '';
  if (!last) return used.length ? `${month}a` : month;
  return last.endsWith('z') ? `${month}${last}a` : `${month}${last.slice(0, -1)}${String.fromCharCode(last.charCodeAt(last.length - 1) + 1)}`;
}

export function toCase(r, { url, today, cases, partial = false }) {
  const [y, mo] = r.published.split('-');
  const levels = { version: 3, vendor: 2, hidden: 1 };
  return {
    y: nextY(`${y}-${mo}`, cases),
    d: `${y}年${Number(mo)}月${partial ? '（会員限定の記事は見える範囲）' : ''}`,
    g: ROOMS[r.room],
    s: r.country === 'JP' ? 'jp' : 'ov',
    f: FLAGS[r.country],
    n: r.company,
    w: r.what,
    a: r.ai,
    m: levels[r.model_level],
    z: r.scale || '記載なし',
    k: r.effect_kind,
    e: r.effect,
    u: url,
    v: today,
    ...(r.mixed ? { x: 1 } : {}),
  };
}
