// 「今週の話」の検査と組み立て。AIの書いた文を信じず、記事の本文と突き合わせる
import { AI_NAMES, norm, normCompany, numbersIn } from './check.mjs';

const D = { 〇: 0, 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
/** 漢数字を数に直す。五千五百 → 5500、二十四 → 24、一五 → 15 */
export function kanjiNumber(s) {
  if (!/[十百千万億]/.test(s)) return Number([...s].map((c) => D[c]).join(''));
  let all = 0; let part = 0; let n = 0;
  for (const c of s) {
    if (c in D) n = D[c];
    else if (c === '万' || c === '億') { all += (part + n || 1) * (c === '万' ? 1e4 : 1e8); part = 0; n = 0; }
    else { part += (n || 1) * { 十: 10, 百: 100, 千: 1000 }[c]; n = 0; }
  }
  return all + part + n;
}
/** 見出しの漢数字を取り出す。「一人」「一つ」「二つ」「一番」のような、数の話でない言葉は見ない */
export const kanjiNumbersIn = (s) => (s.replace(/一人ひとり|一番|一緒|一日中|第一|一部|一回|一つ|二つ|三つ|一気|一目|十分|万が一/g, '').match(/[〇一二三四五六七八九十百千万億]+/g) ?? []).filter((x) => x !== '万' && x !== '千').map(kanjiNumber);

const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const plus = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** その日をふくむ週の月曜日 */
export const mondayOf = (d) => plus(d, -((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7));
const len = (s) => [...s.replace(/\{.+?\}/g, '字')].length;

export function checkWeek(w, { body, name, props, rules, ngWords = [] }) {
  const bad = [];
  const nb = norm(body);
  const inBody = new Set(numbersIn(body));
  const quoted = (q) => q && nb.includes(norm(q));

  if (w.h1.length < 3 || w.h1.length > 4) bad.push(`見出しは3〜4行（いま${w.h1.length}行）`);
  for (const l of w.h1) {
    if (!len(l) || len(l) > 7) bad.push(`見出しの1行は7文字まで：${l}`);
    if (/[0-9０-９]/.test(l)) bad.push(`見出しの数字は漢数字で：${l}`);
    if (/[A-Za-z]/.test(l.replace(/\{[A-Za-z]{1,3}\}/g, ''))) bad.push(`見出しの英字は {AI} のように囲む（3文字まで）：${l}`);
  }
  for (const n of kanjiNumbersIn(w.h1.join(''))) if (!inBody.has(String(n))) bad.push(`見出しの数字が記事にない：${n}`);

  const L = [...w.lead].length;
  if (L < 80 || L > 200) bad.push(`本文は100〜180文字（いま${L}文字）`);
  if (!w.lead.includes(name)) bad.push(`本文に会社名「${name}」がない`);
  for (const n of numbersIn(w.lead)) if (!inBody.has(n)) bad.push(`本文の数字が記事にない：${n}`);
  for (const a of AI_NAMES) if (norm(w.lead).includes(norm(a)) && !nb.includes(norm(a))) bad.push(`記事にないAIの名前：${a}`);
  if (w.lead_quotes.length < 2) bad.push('本文の元になった一節が足りない');
  for (const q of w.lead_quotes) if (!quoted(q)) bad.push(`元の一節が記事に見つからない：${q.slice(0, 40)}`);

  if (w.moon.kind === 'part') {
    const { total, on, whole, part, quote_total: qt, quote_on: qo } = w.moon;
    if (!(Number.isInteger(total) && Number.isInteger(on) && total >= 5 && on >= 1 && on <= total && on / total >= 0.01)) bad.push(`月の数がおかしい：${on}/${total}`);
    for (const [n, q, t] of [[total, qt, whole], [on, qo, part]]) {
      if (!quoted(q) || !numbersIn(q).includes(String(n))) bad.push(`月の数の元の一節が記事にない：${n}`);
      if (!numbersIn(t).includes(String(n))) bad.push(`月の説明に数がない：${t}`);
      if ([...t].length > 30) bad.push(`月の説明が長い：${t}`);
    }
  }

  if (w.rain.length < 8 || w.rain.length > 10) bad.push(`ふる文は8〜10本（いま${w.rain.length}本）`);
  for (const r of w.rain) {
    if ([...r].length < 6 || [...r].length > 30 || !/[。！？]$/.test(r)) bad.push(`ふる文は8〜26文字で「。」まで：${r}`);
    if (norm(r).includes(normCompany(name))) bad.push(`ふる文に会社名：${r}`);
    if (/[A-Za-z]{3,}/.test(r)) bad.push(`ふる文に英字の名前：${r}`);
  }
  if (new Set(w.rain).size !== w.rain.length) bad.push('ふる文に同じものがある');
  if (!w.rain_what || [...w.rain_what].length > 10) bad.push(`ふる文の名前は10文字まで：${w.rain_what}`);

  if (!props.some((p) => p.id === w.prop)) bad.push(`小物が選べない：${w.prop}`);
  if (!rules.some((r) => r.id === w.rule)) bad.push(`ルールのカードが選べない：${w.rule}`);

  const all = [...w.h1, w.lead, w.moon.whole, w.moon.part, ...w.rain, w.rain_what].join('\n');
  for (const n of ngWords) if (all.includes(n)) bad.push(`入れない言葉：${n}`);
  if (/ぼく|僕|私は|わたしは|弊社|当社/.test(`${w.h1.join('')}${w.lead}`)) bad.push('書き手や会社の一人称が入っている');
  if (/[<>`]|https?:|@@/.test(all)) bad.push('文の中に記号かURLが入っている');
  if (/今週の/.test(w.lead + w.h1.join(''))) bad.push('「今週の」は自動で付くので書かない');
  return [...new Set(bad)];
}

/** サイトの weeks.json の1週分の形にする */
export function toWeek(w, { start, name, url, props, rules }) {
  const p = props.find((x) => x.id === w.prop);
  const r = rules.find((x) => x.id === w.rule);
  const part = w.moon.kind === 'part';
  return {
    key: `w${start}`, tab: `${md(start)}の週`, prop: p.name, start, auto: true, source: url, company: name, propId: p.id, ruleId: r.id,
    label: `面白い事例　${md(start)}〜${md(plus(start, 6))}の週`,
    h1: w.h1,
    moon: part ? { kind: 'part', total: w.moon.total, on: w.moon.on } : { kind: 'phase', date: start },
    cap: !part ? `月の文字は、集めた事例の文。数字がない週なので、${Number(start.slice(5, 7))}月${Number(start.slice(8, 10))}日の本物の月の形です。`
      : w.moon.on === w.moon.total ? `月の文字は、集めた事例の文。ぜんぶこいのは、${w.moon.part}ぶんです。`
        : `月の文字は、集めた事例の文。こい所は、${w.moon.whole}のうち、${w.moon.part}ぶんです。`,
    capProp: `てっぺんにあるのは、${p.name}。`,
    lead: w.lead,
    link: `#case=${encodeURIComponent(name)}`,
    img: { src: p.src, w: p.w, h: p.h, alt: `${p.name}。押すとはねる`, m: p.m, d: p.d, am: p.am, ad: p.ad, ax: p.ax, ay: p.ay, tilt: p.tilt, say: p.say, bits: p.bits },
    rain: w.rain,
    rainNote: `ふっている${w.rain_what}の文は、つくった見本です。`,
    rule: { ...(r.until ? { until: r.until, after: r.after } : {}), h: r.h, p: r.p, links: r.links },
  };
}

/** 使ってよい小物：いちばん長く使っていないものから8つ。毎週、前とちがう絵になる */
export function freeProps(props, weeks) {
  const last = (p) => { const i = weeks.findIndex((w) => w.propId === p.id); return i < 0 ? Infinity : i; };
  const never = props.filter((p) => last(p) === Infinity);
  return never.length >= 4 ? never : [...props].sort((a, b) => last(b) - last(a)).slice(0, 8);
}
/** 使ってよいルールのカード：期限が切れていない・最近使っていないもの */
export function freeRules(rules, weeks, { start, gap = 5 }) {
  const live = rules.filter((r) => r.review_by >= plus(start, 7) && (!r.until || r.until >= start));
  const recent = new Set(weeks.slice(0, gap).map((w) => w.ruleId));
  const fresh = live.filter((r) => !recent.has(r.id));
  return fresh.length ? fresh : live;
}

export function validateWeeks(weeks, { ngWords = [], hasImg = () => true } = {}) {
  const e = [];
  weeks.forEach((w, i) => {
    const at = w.key ?? i;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(w.start ?? '')) e.push(`${at}：start がおかしい`);
    if (i && !(weeks[i - 1].start > w.start)) e.push(`${at}：新しい週がいちばん前になっていない`);
    if (!hasImg(w.img?.src)) e.push(`${at}：絵がない ${w.img?.src}`);
    for (const n of ngWords) if (JSON.stringify(w).includes(n)) e.push(`${at}：入れない言葉「${n}」`);
    for (const [, u] of w.rule?.links ?? []) if (!/^https:\/\/[^\s"'<>]+$/.test(u)) e.push(`${at}：リンクがおかしい ${u}`);
    if (!/^#[^\s"'<>]+$/.test(w.link ?? '')) e.push(`${at}：行き先がおかしい`);
  });
  return e;
}
