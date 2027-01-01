// 日付・時刻・時間帯を、AIにまかせずコードで計算する
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, dez: 12, mär: 3, maerz: 3, ene: 1, abr: 4, ago: 8, dic: 12 };
const M = 'jan(?:uary|uar)?|feb(?:ruary|ruar)?|mar(?:ch)?|märz|apr(?:il)?|may|mai|june?|juni|july?|juli|aug(?:ust)?|sept?(?:ember)?|o[ck]t(?:ober)?|nov(?:ember)?|de[cz](?:ember)?';
const mon = (s) => MON[s.toLowerCase().slice(0, 3)];
const pad = (n) => String(n).padStart(2, '0');
export const DAY = 86_400_000;
export const jstDay = (t) => new Date(+new Date(t) + 9 * 3_600_000).toISOString().slice(0, 10);

/** 文の中の日付を全部。年がないものは、today に近いほうの年にする（12月の締切を、1月に「来年の12月」と読まないため） */
export function datesIn(s, today) {
  const t = String(s ?? '').normalize('NFKC'); const out = [];
  const add = (i, len, y, m, d) => {
    m = Number(m); d = Number(d); if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return;
    let year = y ? Number(y) : null; if (year && year < 100) year += 2000;
    const guessed = !year;
    if (!year) { year = Number(today.slice(0, 4)); const gap = () => (Date.UTC(year, m - 1, d) - Date.parse(today)) / DAY; if (gap() < -120) year++; else if (gap() > 240) year--; }
    const x = new Date(Date.UTC(year, m - 1, d)); if (x.getUTCDate() !== d) return;
    if (out.some((o) => i < o.end && i + len > o.at)) return;
    out.push({ date: x.toISOString().slice(0, 10), at: i, end: i + len, guessed });
  };
  for (const m of t.matchAll(/(20\d\d)\s*[-./年년]\s*(\d{1,2})\s*[-./月월]\s*(\d{1,2})(?!\d)/g)) add(m.index, m[0].length, m[1], m[2], m[3]);
  for (const m of t.matchAll(new RegExp(`\\b(${M})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?!\\d|:)(?:\\s*,?\\s*(20\\d\\d))?`, 'gi'))) add(m.index, m[0].length, m[3], mon(m[1]), m[2]);
  for (const m of t.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th|\\.)?\\s+(?:de\\s+|of\\s+)?(${M})\\b\\.?(?:\\s*,?\\s*(20\\d\\d))?`, 'gi'))) add(m.index, m[0].length, m[3], mon(m[2]), m[1]);
  for (const m of t.matchAll(/(?<!\d)(\d{1,2})\s*[月월]\s*(\d{1,2})\s*[日일]/g)) add(m.index, m[0].length, null, m[1], m[2]);
  return out.sort((a, b) => a.at - b.at);
}

/** 文の中の時刻を全部（24:00 は 23:59 と書く） */
export function timesIn(s) {
  const t = String(s ?? '').normalize('NFKC'); const out = [];
  const add = (at, h, m, ap) => { h = Number(h); m = Number(m || 0); if (/p|午後|오후|下午|晚/i.test(ap ?? '') && h < 12) h += 12; if (/^a|午前|오전|上午/i.test(ap ?? '') && h === 12) h = 0; if (h === 24) { h = 23; m = 59; } if (h < 24 && m < 60 && !out.some((o) => Math.abs(o.at - at) < 4)) out.push({ time: `${pad(h)}:${pad(m)}`, at }); };
  for (const m of t.matchAll(/(午前|午後|오전|오후|上午|下午|晚上)?\s*(?<!\d)(\d{1,2}):(\d{2})(?::\d{2})?\s*(a\.?m\.?|p\.?m\.?)?/gi)) add(m.index + m[0].search(/\d/), m[2], m[3], m[4] || m[1]);
  for (const m of t.matchAll(/(?<![\d:])(\d{1,2})\s*(a\.?m\.?|p\.?m\.?)\b/gi)) add(m.index, m[1], 0, m[2]);
  for (const m of t.matchAll(/(午前|午後|오전|오후|上午|下午|晚上)?\s*(?<!\d)(\d{1,2})\s*[時时시點点](?!間|间|간)\s*(?:(\d{1,2})\s*[分분])?/g)) add(m.index + m[0].search(/\d/), m[2], m[3], m[1]);
  for (const m of t.matchAll(/\b(\d{1,2})(?:\.(\d{2}))?\s*Uhr/g)) add(m.index, m[1], m[2]);
  for (const m of t.matchAll(/end of (?:the |that )?day|midnight|Ende des (?:genannten )?Tages/gi)) if (!out.length) add(m.index, 24, 0);
  return out.sort((a, b) => a.at - b.at);
}

const ZONES = [
  [/pacific|\bP[SD]?T\b/i, 'America/Los_Angeles'], [/eastern|\bE[SD]?T\b|new york/i, 'America/New_York'], [/mountain time|\bM[SD]T\b/i, 'America/Denver'], [/central time|\bC[D]?T\b/i, 'America/Chicago'],
  [/日本時間|日本標準時|\bJST\b|(?:GMT|UTC)\s*\+\s*0?9|japan (?:standard )?time/i, 'Asia/Tokyo'], [/한국\s*시간|\bKST\b|korea(?:n)? (?:standard )?time/i, 'Asia/Seoul'],
  [/台灣時間|台湾時間|臺灣時間|taiwan time|台北時間/i, 'Asia/Taipei'], [/hong kong time|\bHKT\b|香港時間/i, 'Asia/Hong_Kong'], [/北京时间|北京時間|beijing time/i, 'Asia/Shanghai'], [/(?:GMT|UTC)\s*\+\s*0?8/i, 'Asia/Taipei'],
  [/deutsche(?:r|n)? (?:orts)?zeit|europe\/berlin|\bME?S?Z\b|\bCES?T\b|berlin/i, 'Europe/Berlin'], [/\bBST\b|london time|uk time/i, 'Europe/London'], [/\bIST\b/i, 'Asia/Kolkata'],
  [/\bAoE\b|anywhere on earth/i, 'Etc/GMT+12'], [/\bUTC\b|\bGMT\b/i, 'UTC'],
];
export const COUNTRY_ZONE = { JP: 'Asia/Tokyo', KR: 'Asia/Seoul', TW: 'Asia/Taipei', HK: 'Asia/Hong_Kong', CN: 'Asia/Shanghai', SG: 'Asia/Singapore', IN: 'Asia/Kolkata', US: 'America/New_York', CA: 'America/New_York', MX: 'America/Mexico_City', BR: 'America/Sao_Paulo', GB: 'Europe/London', IE: 'Europe/Dublin', DE: 'Europe/Berlin', FR: 'Europe/Paris', IT: 'Europe/Rome', ES: 'Europe/Madrid', PT: 'Europe/Lisbon', NL: 'Europe/Amsterdam', BE: 'Europe/Brussels', CH: 'Europe/Zurich', AT: 'Europe/Vienna', PL: 'Europe/Warsaw', CZ: 'Europe/Prague', SE: 'Europe/Stockholm', AU: 'Australia/Sydney', NZ: 'Pacific/Auckland', AE: 'Asia/Dubai', TR: 'Europe/Istanbul' };
/** ページ全体で、はっきり書かれた時間帯が1つだけならそれ */
export const onlyZone = (s) => { const t = String(s ?? '').normalize('NFKC'); const z = [...new Set([[/pacific (?:standard |daylight )?time|\bP[SD]T\b/i, 'America/Los_Angeles'], [/eastern (?:standard |daylight )?time|\bE[SD]T\b/i, 'America/New_York'], ...ZONES.slice(4)].filter(([re]) => re.test(t)).map((x) => x[1]))]; return z.length === 1 ? z[0] : null; };
export const zoneIn = (s) => ZONES.find(([re]) => re.test(String(s ?? '').normalize('NFKC')))?.[1] ?? null;

function offsetMin(zone, t) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000) / 60_000);
}
/** その土地の日付と時刻を、日本時間の文字にする */
export function toJst(date, time, zone) {
  const local = Date.parse(`${date}T${time}:00Z`); let t = local - offsetMin(zone, local) * 60_000; t = local - offsetMin(zone, t) * 60_000;
  return `${new Date(t + 9 * 3_600_000).toISOString().slice(0, 16)}:00+09:00`;
}

/**
 * 締切の文（ページからの引用）とAIの読んだ日付から、日本時間の締切を決める。
 * AIの日付と時刻は、引用の中に本当にあるときだけ使う。時間帯は引用か、ページの中の時間帯の文から。なければ主催の国の時刻として計算し、その旨を書く
 */
export function deadlineFrom({ quote, date, time, zoneQuote, country, body }, today) {
  const ds = datesIn(quote, today); const hit = ds.filter((d) => d.date === date).at(-1);
  if (!hit) return { error: `締切の日付が、引用の中にない（${date}）` };
  const ts = timesIn(quote).filter((t) => t.at >= hit.at - 12); const next = ds.find((d) => d.at > hit.at)?.at ?? Infinity;
  const own = ts.find((t) => t.at >= hit.end - 2 && t.at < next && t.at - hit.end < 45) ?? (ds.length === 1 ? timesIn(quote)[0] : null);
  if (time && !own) return { error: `締切の時刻が、引用の中にない（${time}）` };
  if (time && own.time !== time && !(time === '24:00' && own.time === '23:59')) return { error: `締切の時刻が、引用とちがう（${time} と ${own.time}）` };
  if (!own) { const z = zoneIn(quote) ?? zoneIn(zoneQuote) ?? onlyZone(body); return { deadline: z ? toJst(date, '23:59', z) : `${date}T23:59:00+09:00`, time_stated: false, pageZone: Boolean(z) && z !== 'Asia/Tokyo' && z !== 'Asia/Seoul', guessedYear: hit.guessed }; }
  const zone = zoneIn(quote) ?? zoneIn(zoneQuote); const used = zone ?? COUNTRY_ZONE[country] ?? 'Asia/Tokyo';
  return { deadline: toJst(date, own.time, used), zone: used, assumedZone: !zone && used !== 'Asia/Tokyo' && used !== 'Asia/Seoul', guessedYear: hit.guessed };
}
