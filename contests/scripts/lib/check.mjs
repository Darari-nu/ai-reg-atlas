// AIの答えを信じないための検査。1つでも通らなければ、のせない
import { datesIn, DAY, deadlineFrom, jstDay } from './dates.mjs';
import { AI, CONTEST, MUSIC } from './find.mjs';
import { hasQuote, norm, numbersIn } from './text.mjs';
import { site } from './net.mjs';

const AI_BAN = [/AI[^。.\n]{0,40}(?:対象外|不可|禁止|応募できません|認めません|使用しないで)/i, /(?:no|without|not (?:accept|allow|permit)\w*|prohibit\w*|disqualif\w*|ineligible)[^.\n]{0,40}\b(?:generative AI|AI[- ](?:generated|made|created)|artificial intelligence)/i, /\bAI[- ](?:generated|made|created)[^.\n]{0,60}(?:not (?:be )?(?:accepted|allowed|permitted|eligible)|prohibited|disqualified|ineligible)/i, /(?:AI|인공지능)[^.\n]{0,25}(?:금지|불가|제외)/i, /(?:禁止|不得|不接受)[^。\n]{0,12}(?:AI|人工智)/i];
const FREE = /free\b|없(?:음|습니다|어요|다)|no (?:purchase|payment|entry fee|cost|charge)|not required to (?:enter|pay)|無料|무료|없음|참가비\s*:?\s*(?:0|무)|免費|免费|kostenlos|kostenfrei|gratis|gratuit/i;
const FEE_WORD = /(?:entry|submission|registration|participation)[- ]fees?\b|fee to enter|参加費|応募料|出品料|参加料|참가비|출품료|접수비|응모료|報名費|报名费|參賽費|teilnahmegebühr|startgeld/i;
const FEE_NUM = [/(?:entry|submission|registration|participation)[- ]fees?[^.\n]{0,60}[$€£¥₩]\s?[1-9]/i, /[$€£]\s?[1-9]\d*(?:\.\d\d)?[^.\n]{0,20}(?:per (?:entry|song|submission|track)|entry fee|submission fee|to enter)/i, /(?:参加費|応募料|出品料|参加料)[^。\n]{0,15}[1-9][\d,]*\s*円/, /(?:참가비|출품료|접수비)[^.\n]{0,15}[1-9][\d,]*\s*(?:만\s*)?원/, /(?:報名費|报名费|參賽費)[^。\n]{0,15}[1-9]/];
const NO_JP = /(?:exclud\w*|ineligible|not (?:open|eligible|available)|void|except\w*|other than|restricted)[^.\n]{0,260}\bJapan\b|\bJapan\b[^.\n]{0,80}(?:not eligible|excluded|ineligible)/i;

const ELSEWHERE = /eligible (?:countries|regions|locations|territories|jurisdictions)|(?:country|regional) eligibility|(?:countries|regions) (?:that are|where)[^.\n]{0,30}eligible|対象(?:の)?(?:国|地域)(?:は|に)|참가 가능 국가|대상 국가/i;

/** AIに読ませる価値があるか。お金を使う前に、コードだけで落とす */
export function worthReading(g, today) {
  const t = g.body;
  if (t.length < 250) return 'ページの中身が読めない（画像やファイルだけかもしれない）';
  if (!AI.test(t)) return 'AIの言葉がない';
  if (!MUSIC.test(t)) return '音楽やMVの言葉がない';
  if (!CONTEST.test(t)) return 'コンテストの言葉がない';
  if (!datesIn(t, today).some((d) => d.date >= today)) return 'これから先の日付がない';
  for (const re of AI_BAN) if (re.test(t) && !/AI/i.test(g.title)) return 'AIの作品を断る文がある';
  for (const re of FEE_NUM) if (re.test(t)) return `参加費の金額がある（${re.exec(t)[0].replace(/\s+/g, ' ').slice(0, 60)}）`;
  if (NO_JP.test(t)) return '日本を対象外にする文がある';
  return null;
}

const q4 = (b, r, k, why) => (!r[k] ? [`${k} が空（${why}）`] : hasQuote(b, r[k]) ? [] : [`${k} がページの文と合わない`]);
/** 曲そのものを、主催者の決めた1つのツールで作らないといけないか。自分のAI音楽を持っていけないので、のせない */
const TOOLS = /suno|udio|mureka|eleven\s?labs|riffusion|stable audio|soundraw|aiva|minimax|lyria|musicfx|boomy|beatoven|loudly|sonauto|happyshrimp|ace-?step|天谱乐|海绵音乐|天工/gi;
/** 元の文に、えらべるツールが2つ以上あるか（あれば「1つのツールだけ」ではない） */
const manyTools = (q) => new Set((q.match(TOOLS) ?? []).map((x) => x.toLowerCase().replace(/\s/g, ''))).size > 1 || /\b(?:platforms|any of|one of the)\b|いずれか|どれか|중 (?:하나|택)|任选|任選/i.test(q);
const oneTool = (b, r) => (r.song_from === 'one_tool' && hasQuote(b, r.song_from_quote ?? '') && !manyTools(r.song_from_quote) ? `曲を、決められたツールで作らないといけない（${r.song_from_quote.replace(/\s+/g, ' ').slice(0, 80)}）` : null);
/** 下見の答えのうち、元の文がページにあって、はっきり対象外とわかるものだけ落とす */
export function lookNo(r, g) {
  const b = g.body; const q = (k) => r[k] && hasQuote(b, r[k]);
  if (!r.is_contest) return '下見：応募できるコンテストのページではない'; if (!r.takes.length) return '下見：曲もMVも出せない';
  if (r.ai_status === 'not_allowed' && q('ai_quote')) return `下見：AIで作った作品は出せない（${r.ai_quote.slice(0, 80)}）`;
  if (r.fee_status === 'paid' && q('fee_quote')) return `下見：参加費がかかる（${r.fee_quote.slice(0, 80)}）`;
  if (r.japan_status === 'excluded' && q('japan_quote')) return `下見：日本に住む人は対象外（${r.japan_quote.slice(0, 80)}）`;
  const t = oneTool(b, r); return t && `下見：${t}`;
}
/** 大事な4つ（AI・参加費・締切・日本）を、引用と言葉で確かめる。戻り値 { stop:きっぱり対象外, hold:あやしい } */
export function checkCore(r, g, today) {
  const stop = []; const hold = []; const b = g.body;
  if (r.ai_status === 'not_allowed') stop.push('AIで作った作品は出せない'); else if (r.ai_status !== 'allowed') stop.push('AIで作った作品を出せると書いていない');
  else { hold.push(...q4(b, r, 'ai_quote', 'AIの根拠')); if (r.ai_quote && !/AI|人工|인공|생성|生成|KI|suno|udio|IA\b/i.test(r.ai_quote)) hold.push('ai_quote にAIの言葉がない'); }
  if (r.fee_status === 'paid') stop.push(`参加費がかかる（${r.fee_quote.slice(0, 80)}）`);
  else if (r.fee_status === 'free') { hold.push(...q4(b, r, 'fee_quote', '無料の根拠')); if (r.fee_quote && !FREE.test(r.fee_quote)) hold.push('fee_quote に無料の言葉がない'); } else if (FEE_WORD.test(b)) hold.push(`参加費の言葉があるのに、読み取れていない（${FEE_WORD.exec(b)[0]}）`);
  if (r.japan_status === 'excluded') stop.push(`日本に住む人は対象外（${r.japan_quote.slice(0, 80)}）`);
  else if (r.japan_status === 'open') hold.push(...q4(b, r, 'japan_quote', '日本から出せる根拠'));
  else if (ELSEWHERE.test(b)) hold.push(`出せる国が別の規約にあるらしいのに、読めていない（${ELSEWHERE.exec(b)[0]}）`);
  const tool = oneTool(b, r); if (tool) stop.push(tool);
  hold.push(...q4(b, r, 'deadline_quote', '締切の根拠'));
  let when = null;
  if (r.deadline_quote && r.deadline_date) {
    when = deadlineFrom({ quote: r.deadline_quote, date: r.deadline_date, time: r.deadline_time, zoneQuote: r.zone_quote && hasQuote(b, r.zone_quote) ? r.zone_quote : '', body: b, country: r.host_country }, today);
    if (when.error) hold.push(when.error); else if (jstDay(when.deadline) < today) stop.push(`締切が過ぎている（${r.deadline_date}）`); else if (Date.parse(when.deadline) > Date.parse(today) + 400 * DAY) hold.push('締切が1年以上先');
  } else stop.push('締切が書いていない');
  return { stop, hold, when };
}

/** 主催者の名前が長いときは、はじめの何人かだけにして「ほか」をつける */
export function shortHost(h) {
  if (h.length <= 40) return h;
  const p = h.split(/\s*[、，,;；／/]\s*|\s+[×xX&]\s+/).filter(Boolean); let s = p[0].slice(0, 36); for (const x of p.slice(1)) { if (`${s}、${x}`.length > 36) break; s = `${s}、${x}`; }
  return `${s} ほか`;
}
const COUNTRY_OK = /^[ァ-ヶー一-龠]{2,12}$/;
const bad = (s) => /https?:|www\.|@|[<>]|\d{2,4}-\d{3,4}-\d{4}|\p{Extended_Pictographic}/u.test(s);
/** 全部の検査。通ったら check.py の形の1件を作る */
export function checkRead(r, g, { today, taken = new Set() }) {
  const core = checkCore(r, g, today); const { stop, hold, when } = core; const b = g.body;
  if (!r.is_contest) stop.unshift('応募できるコンテストのページではない');
  const kind = [...new Set(r.takes)]; if (!kind.length) stop.push('曲もMVも出せない'); else hold.push(...q4(b, r, 'takes_quote', '曲かMVを出せる根拠'));
  if (stop.length) return { stop, hold };
  for (const k of ['works_quote', 'public_quote', 'paid_plan_quote', 'prize_quote', 'rights_quote', 'opens_quote']) if (r[k] && !hasQuote(b, r[k])) hold.push(`${k} がページの文と合わない`);
  for (const k of ['works', 'public', 'paid_plan']) if (r[k] !== 'unstated' && !r[`${k}_quote`]) hold.push(`${k}_quote が空`);
  if (!norm(b).includes(norm(r.host).slice(0, 12)) && !r.host.split(/[×x&、,・/()（）\s]+/).some((h) => norm(h).length > 1 && norm(b).includes(norm(h)))) hold.push(`host がページにない（${r.host}）`);
  const inPage = numbersIn(b); const prose = { name_ja: r.name_ja, prize_short_ja: r.prize_short_ja, prize_ja: r.prize_ja, works_note_ja: r.works_note_ja, ai_basis_ja: r.ai_basis_ja, rights_ja: r.rights_ja, japan_note_ja: r.japan_note_ja, caution_ja: r.caution_ja, submit_ja: r.submit_ja.join('\n') };
  for (const [k, v] of Object.entries(prose)) {
    for (const n of numbersIn(v)) if (n > 12 && !inPage.has(n)) { const parts = numbersIn(v); if ([...parts].some((p) => p !== n && inPage.has(p) && (n === p * 1e4 || n === p * 1e8))) continue; if ([...parts].some((p) => p === n * 1e4 && inPage.has(p))) continue; hold.push(`${k} に、ページにない数字（${n}）`); }
    if (bad(v)) hold.push(`${k} にリンク・連絡先・記号が入っている`);
    if (/_ja$/.test(k) && v && !/^(prize_short|name|submit)/.test(k) && !/[ぁ-ん]/.test(v)) hold.push(`${k} が日本語の文ではない`);
    if (/[가-힣]/.test(v)) hold.push(`${k} に韓国語が残っている`);
    if (v.split('\n').some((x) => x.length > 200)) hold.push(`${k} が長すぎる`);
  }
  if (r.name_ja.length > 50 || !r.name_ja) hold.push('name_ja は1〜40文字');
  if (r.prize_short_ja.length > 24 || !r.prize_short_ja) hold.push('prize_short_ja は1〜22文字');
  if (!r.submit_ja.length || r.submit_ja.length > 8) hold.push('submit_ja は1〜5こ');
  for (const k of ['prize_ja', 'rights_ja', 'ai_basis_ja']) if (!r[k]) hold.push(`${k} が空`);
  if (!r.host) hold.push('host が空');
  if (/[가-힣]/.test(r.host_ja ?? '')) hold.push('host_ja に韓国語が残っている');
  if (hold.length) return { stop, hold };

  const note = [];
  const others = [...new Set(r.other_deadlines.filter((x) => hasQuote(b, x)).flatMap((x) => datesIn(x, today)).map((d) => d.date))].filter((d) => d !== r.deadline_date && d >= today);
  const earlier = others.filter((d) => d < r.deadline_date); if (earlier.length) return { stop, hold: [`もっと早い締切の文もある（${earlier.join('、')}）。早いほうを選ぶこと`] };
  const jd = (d) => `${Number(d.slice(5, 7))}月${Number(d.slice(8))}日`;
  if (others.length) note.push(`ページには${others.map(jd).join('、')}という日付もあります。この表は早いほうに合わせました。`);
  if (when.pageZone) note.push('締切の時刻は書かれていません。ページにある時間帯の、その日の終わりとして計算しています。');
  if (when.assumedZone) note.push('時間帯の記載がないため、主催の国の時刻として計算しています。');
  if (when.guessedYear) note.push('締切の年は書かれていないため、いちばん近い日付にしています。');
  let opens = null;
  if (r.opens_date && r.opens_date > today && hasQuote(b, r.opens_quote) && datesIn(r.opens_quote, today).some((d) => d.date === r.opens_date)) opens = `${r.opens_date}T00:00:00+09:00`;
  const cls = r.country_ja && COUNTRY_OK.test(r.country_ja) ? r.country_ja : '';
  const lang = /[가-힣]/.test(b.slice(0, 3000)) ? '（韓国語）' : /[ぁ-ん]/.test(b.slice(0, 3000)) ? '' : /[一-龠]{6}/.test(b.slice(0, 3000)) ? '（中国語）' : /\b(?:und|der|die|mit)\b/.test(b.slice(0, 3000)) ? '（ドイツ語）' : '（英語）';
  const caution = `${r.page_by === 'news' ? '主催者の公式ページではなく、記事をもとにしています。応募の前に公式の案内を確かめてください。' : ''}${r.caution_ja}`;
  const c = { id: idFor(r, g.url, taken), name: r.name_ja, host: shortHost(r.host_ja || r.host), country: cls, kind: ['song', 'video'].filter((k) => kind.includes(k)), ...(opens ? { opens } : {}), deadline: when.deadline, ...(when.time_stated === false ? { time_stated: false } : {}), ...(note.length ? { deadline_note: note.join('') } : {}),
    prize_short: r.prize_short_ja, prize: r.prize_ja, submit: r.submit_ja, works: r.works, ...(r.works_note_ja ? { works_note: r.works_note_ja } : {}), ai_basis: r.ai_basis_ja, fee: r.fee_status === 'free' ? 'free' : 'unstated', public: r.public, paid_plan: r.paid_plan, japan: r.japan_status === 'open' ? 'yes' : 'unstated', ...(r.japan_note_ja ? { japan_note: r.japan_note_ja } : {}), rights: r.rights_ja, url: g.url, link_type: r.page_by === 'news' ? 'news' : 'official', link_label: `${r.page_by === 'news' ? '募集を伝える記事' : '公式の応募案内'}${lang}`, checked: today, ...(caution ? { caution } : {}) };
  if (norm(r.name) !== norm(r.name_ja) && r.name.length <= 120 && hasQuote(b, r.name) && !bad(r.name)) c.original_name = r.name;
  return { stop, hold, entry: c, evidence: { url: g.url, pages: g.pages.map((p) => p.url), quotes: { deadline: r.deadline_quote, ai: r.ai_quote, ...(r.fee_quote && r.fee_status === 'free' ? { fee: r.fee_quote } : {}) }, read: today } };
}

/** 2人目の読みと、大事な4つが同じか */
export function agree(r, v) {
  const why = [];
  if (v.takes && !r.takes.some((k) => v.takes.includes(k))) why.push('2人目の読み：曲もMVも出せない');
  if (v.ai_status !== 'allowed') why.push(`2人目の読み：AIは「${v.ai_status}」`);
  if (v.fee_status === 'paid') why.push(`2人目の読み：参加費は「${v.fee_status}」${v.fee_quote.slice(0, 60)}`);
  if (v.japan_status === 'excluded') why.push(`2人目の読み：日本は対象外 ${v.japan_quote.slice(0, 60)}`);
  if (v.song_from === 'one_tool' && r.song_from !== 'own' && !manyTools(v.song_from_quote ?? '')) why.push(`2人目の読み：曲を、決められたツールで作らないといけない ${(v.song_from_quote ?? '').slice(0, 60)}`);
  if (v.deadline_date !== r.deadline_date) why.push(`2人目の読み：締切は ${v.deadline_date || 'なし'}（1人目 ${r.deadline_date}）`);
  else if (v.deadline_time && r.deadline_time && v.deadline_time !== r.deadline_time) why.push(`2人目の読み：時刻は ${v.deadline_time}（1人目 ${r.deadline_time}）`);
  return why;
}
export const proseOf = (c) => [`賞：${c.prize}`, c.works_note, c.ai_basis, /記載がありません/.test(c.rights) ? '' : `権利：${c.rights}`, c.japan_note, c.caution, `出すもの：${c.submit.join('、')}`, `賞：${c.prize_short}`].filter(Boolean);

export function idFor(r, url, taken) {
  const y = (r.deadline_date || '').slice(0, 4);
  let s = r.name.normalize('NFKD').replace(/[^\x20-\x7e]/g, ' ').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').split('-').slice(0, 6).join('-').slice(0, 44).replace(/-$/, '');
  if (s.replace(/\d+|ai|cm|mv|sns|st|th|-/g, '').length < 5) s = `${site(url).split('.')[0]}-${s}`.replace(/[^a-z0-9]+/gi, '-').toLowerCase().replace(/^-+|-+$/g, '');
  if (!s.includes(y)) s += `-${y}`;
  let id = s; for (let i = 2; taken.has(id); i++) id = `${s}-${i}`; return id;
}
const PLAIN = /film|festival|music|video|award|contest|competition|challenge|international|global|season|annual|generative|original|song|creator|creative|コンテスト|コンペ|大会|映画祭|映像|音楽|楽曲|作曲|作品|募集|創作|生成|国際|シーズン|第\d+回|공모전|공모|영화제|영상|음악|대회|콘테스트|제\d+회|大賽|大赛|創作|ai|mv|20\d\d/gi;
const grams = (s) => { const t = norm(s).replace(PLAIN, '').replace(/[^\p{L}\p{N}]/gu, ''); return new Set([...t].slice(1).map((c, i) => t[i] + c)); };
export const similar = (a, b) => { const x = grams(a); const y = grams(b); if (!x.size || !y.size) return 0; return [...x].filter((g) => y.has(g)).length / Math.min(x.size, y.size); };
/** もう載っているコンテストの別の入口ではないか */
export const twin = (c, list) => list.find((o) => Math.abs(Date.parse(o.deadline) - Date.parse(c.deadline)) <= 2 * DAY && (similar(`${o.name}${o.original_name ?? ''}`, `${c.name}${c.original_name ?? ''}`) > 0.45 || similar(o.host, c.host) > 0.7));
