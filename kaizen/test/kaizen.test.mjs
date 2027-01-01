// 外には出ない。記事も会社もAIの返事も、ぜんぶ架空
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { numbersIn } from '../scripts/lib/check.mjs';
import { extractBody } from '../scripts/lib/net.mjs';
import { build, cards, validate } from '../scripts/lib/site.mjs';
import { load, save } from '../scripts/lib/store.mjs';
import { checkWeek, freeProps, freeRules, kanjiNumber, kanjiNumbersIn, mondayOf } from '../scripts/lib/week.mjs';
import { undo } from '../scripts/undo.mjs';
import { run } from '../scripts/weekly.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [props, rules] = cards(ROOT);
const filler = '架空の記事の本文です。読みやすさのために、同じ説明を何度かくり返しています。'.repeat(15);
const story = (n) => `2030年1月4日 ${n}は、点検の記録をまとめるAIアプリを自社でつくった。使ったのは Claude で、版は公表していない。点検の記録を書く時間は、月120時間から30時間になった。工場の200人のうち80人が毎日使っている。${filler}`;
const read = (n, o = {}) => ({ usable: true, reason: '', company: n, country: 'JP', room: 'maintenance', what: '点検の記録をまとめるAIアプリを、自社でつくった。', ai: 'Claude（版は非公開）', model_level: 'vendor', scale: '工場の80人が毎日使う', effect_kind: 'act', effect: '記録を書く時間が月120時間から30時間に', mixed: false, published: '2030-01-04',
  quotes: { company: `${n}は、点検の記録`, what: '点検の記録をまとめるAIアプリを自社でつくった', ai: '使ったのは Claude で', scale: '80人が毎日使っている', effect: '月120時間から30時間になった', published: '2030年1月4日' }, ...o });
const week = (n, o = {}) => ({ h1: ['点検の記録、', '月百二十時間が', '三十時間に'], lead: `${n}の工場では、点検の記録を紙に書いて、あとでまとめ直していました。そこで、点検の記録をまとめるAIアプリを自分たちでつくりました。記録を書く時間は、月120時間から30時間になりました。いまは80人が毎日使っています。`,
  lead_quotes: ['点検の記録をまとめるAIアプリを自社でつくった', '月120時間から30時間になった'], moon: { kind: 'part', total: 200, on: 80, whole: '工場の200人', part: '毎日使う80人', quote_total: '工場の200人のうち80人', quote_on: '200人のうち80人が毎日' },
  rain: ['ポンプの音、いつもどおり。', '油が少しにじんでいます。', '三番のメーター、よし。', 'ねじを一本、しめ直しました。', 'あしたもう一度見ます。', '手袋、左だけ見つかりません。', '異常なし。空は晴れ。', 'ベルトの交換は来月です。'], rain_what: '点検メモ', prop: 'clipboard', rule: 'jisaku', ...o });
const body = (n) => `題名 ${story(n)}`;
const ck = (o) => checkWeek(week('アオバ試作', o), { body: body('アオバ試作'), name: 'アオバ試作', props, rules, ngWords: ['中小企業', '町工場'] });

function setup({ pages, answer, conf = {}, today = '2030-01-08' }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kz-'));
  fs.cpSync(ROOT, root, { recursive: true });
  fs.writeFileSync(path.join(root, 'config.json'), JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'))), auto: true, ...conf }));
  save(root, 'state/seen.json', {});
  fs.writeFileSync(path.join(root, 'rules.json'), JSON.stringify(rules.map((r) => ({ ...r, review_by: '2031-12-31' })))); // 架空の日付で動かすため
  const asked = []; const logs = [];
  const url = (k) => `https://news.itmedia.co.jp/${k}`;
  const rss = `<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>${Object.keys(pages).map((k) => `<item><title>生成AIの事例 ${k}</title><link>${url(k)}</link><pubDate>Fri, 04 Jan 2030 00:00:00 GMT</pubDate></item>`).join('')}</channel></rss>`;
  const opts = { root, today, waits: [], env: { ANTHROPIC_API_KEY: 'test-not-real' }, notifyFile: path.join(root, 'n.json'), log: { log: (s) => logs.push(s), warn: (s) => logs.push(s) },
    fetchImpl: async (u) => {
      const x = new URL(u);
      if (x.hostname === 'www.bing.com') return new Response(rss);
      if (x.pathname === '/robots.txt') return new Response('');
      const p = pages[x.pathname.slice(1)];
      if (!p) throw new Error('開けない');
      return new Response(`<html><title>生成AIの事例</title><body><article>${p}</article><aside>関連記事 999件</aside></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    },
    createClient: () => ({ messages: { create: async (a) => {
      const s = a.system[0].text; const c = a.messages[0].content;
      const kind = /校閲者/.test(s) ? 'audit' : /候補の中から/.test(s) ? 'pick' : /書き手です/.test(s) ? 'write' : 'read';
      asked.push(kind);
      const v = answer[kind]?.(c, asked.filter((k) => k === kind).length) ?? { problems: [] };
      return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(v) }], usage: { input_tokens: 5000, output_tokens: 1500 } };
    } } }) };
  return { root, opts, asked, logs, url };
}
const pickNew = (c) => ({ order: c.split('\n').filter((l) => /"new":true/.test(l)).map((l) => ({ id: JSON.parse(l).id, why: '' })) });
const before = () => load(ROOT, 'cases.json', []).length;

describe('部品', () => {
  it('数を読む', () => {
    assert.deepEqual(numbersIn('月1万5000人、31万件、1,200分、1.5万社、2億3000万円、約97％'), ['15000', '310000', '1200', '15000', '230000000', '97']);
    assert.deepEqual(['五千五百', '百五十五', '二十四', '一万三千', '十'].map(kanjiNumber), [5500, 155, 24, 13000, 10]);
    assert.deepEqual(kanjiNumbersIn('一人ひとりに、二つ、百五十社'), [150]);
    assert.equal(mondayOf('2027-01-10'), '2027-01-04');
  });
  it('本文だけを取り出し、関連記事の数字をまぜない', () => {
    const t = extractBody(`<title>題</title><header>999</header><article><p>${story('ア')}</p><script>var a=777</script><div>関連記事 888件</div></article><footer>666</footer>`);
    assert.doesNotMatch(t.text, /999|888|777|666/);
    assert.match(t.text, /月120時間から30時間/);
    assert.equal(extractBody('<p>続きは会員登録が必要です</p>').partial, true);
  });
  it('今週の話：正しい文は通り、あやしい文は理由つきで止まる', () => {
    assert.deepEqual(ck({}), []);
    assert.match(ck({ h1: ['点検の記録、', '月百五十時間が', '三十時間に'] }).join(), /見出しの数字が記事にない：150/);
    assert.match(ck({ h1: ['点検の記録をまとめる', '長い', '見出し'] }).join(), /7文字まで/);
    assert.match(ck({ lead: week('アオバ試作').lead.replace('30時間', '20時間') }).join(), /本文の数字が記事にない：20/);
    assert.match(ck({ lead_quotes: ['大きく減ったと胸を張る', '月120時間から30時間になった'] }).join(), /元の一節が記事に見つからない/);
    assert.match(ck({ moon: { ...week('ア').moon, on: 90 } }).join(), /月の数の元の一節/);
    assert.match(ck({ lead: `${week('アオバ試作').lead}ChatGPTも使います。` }).join(), /記事にないAIの名前/);
    assert.match(ck({ rain_what: '町工場' }).join(), /入れない言葉/);
    assert.match(ck({ lead: `ぼくも驚きました。${week('アオバ試作').lead}` }).join(), /一人称/);
    assert.match(ck({ prop: 'pikachu' }).join(), /小物が選べない/);
  });
  it('小物とルールは、前の週と同じにならない。期限切れのカードは使わない', () => {
    let weeks = [];
    for (let i = 0; i < 40; i++) { const p = freeProps(props, weeks)[0]; assert.ok(!weeks.slice(0, 7).some((w) => w.propId === p.id)); weeks = [{ propId: p.id }, ...weeks]; }
    assert.ok(new Set(weeks.slice(-props.length + 3).map((w) => w.propId)).size >= props.length - 3);
    assert.ok(!freeRules(rules, [{ ruleId: 'jisaku' }], { start: '2027-01-04' }).some((r) => r.id === 'jisaku'));
    assert.equal(freeRules(rules, [], { start: '2030-01-01' }).length, 0);
  });
});

describe('1週分', () => {
  it('正しい話はのって、ページができる。知らせに出典と行き先が入る', async () => {
    const t = setup({ pages: { a: story('アオバ試作') }, answer: { read: () => read('アオバ試作'), pick: pickNew, write: () => week('アオバ試作') } });
    const n = load(t.root, 'cases.json', []).length;
    const o = await run(t.opts);
    assert.equal(o.week.company, 'アオバ試作', JSON.stringify(o));
    assert.equal(load(t.root, 'cases.json', []).length, n + 1);
    const html = fs.readFileSync(path.join(t.root, 'public/index.html'), 'utf8');
    assert.match(html, /アオバ試作の工場では/);
    assert.match(html, /rel="canonical" href="https:\/\/darari-nu\.com\/kaizen\/"/);
    assert.ok(fs.existsSync(path.join(t.root, 'public/img/clipboard.webp')));
    assert.match(fs.readFileSync(path.join(t.root, 'n.json'), 'utf8'), /今週の話をのせました（アオバ試作）/);
    // 同じ週にもう一度動いても、話は増えない
    const again = await run(t.opts);
    assert.equal(again.week, null);
    // 取り下げると、事例も話も元にもどる
    undo(t.root, 'week', o.start); undo(t.root, 'case', t.url('a'));
    assert.equal(load(t.root, 'cases.json', []).length, n);
    assert.doesNotMatch(fs.readFileSync(path.join(t.root, 'public/index.html'), 'utf8'), /アオバ試作/);
    assert.equal((await run(t.opts)).added.length, 0);
  });
  it('まちがいは1回だけ直させて、直れば通す。直らなければのせず、前の週のまま', async () => {
    const wrong = { problems: [{ kind: 'fact', where: '30時間', why: '記事とちがう' }] };
    const ok = setup({ pages: { a: story('アオバ試作') }, answer: { read: () => read('アオバ試作'), audit: (c, i) => (i === 1 ? wrong : { problems: [] }), pick: pickNew, write: () => week('アオバ試作') } });
    assert.equal((await run(ok.opts)).week.company, 'アオバ試作');
    assert.equal(ok.asked.filter((k) => k === 'read').length, 2);
    const ng = setup({ pages: { a: story('アオバ試作') }, answer: { read: () => read('アオバ試作'), audit: () => wrong, pick: pickNew } });
    const top = load(ng.root, 'weeks.json', [])[0].start;
    const o = await run(ng.opts);
    assert.equal(o.week, null); assert.equal(o.added.length, 0);
    assert.equal(load(ng.root, 'weeks.json', [])[0].start, top);
    assert.match(fs.readFileSync(path.join(ng.root, 'data/log.md'), 'utf8'), /見直しで指摘：30時間/);
    assert.match(fs.readFileSync(path.join(ng.root, 'n.json'), 'utf8'), /前の週のまま/);
  });
  it('本文にない数字、広告、同じ会社、作り話の引用は、事例にのらない', async () => {
    const known = load(ROOT, 'cases.json', [])[0].n;
    const t = setup({ pages: { num: story('イチョウ試作'), ad: story('ウメ試作'), dup: story(known), quote: story('エノキ試作') }, answer: { pick: () => ({ order: [] }), read: (c) => {
      if (c.includes('イチョウ')) return read('イチョウ試作', { effect: '記録を書く時間が75%減' });
      if (c.includes('ウメ')) return read('ウメ試作', { usable: false, reason: '広告' });
      if (c.includes('エノキ')) return read('エノキ試作', { quotes: { ...read('エノキ試作').quotes, effect: '大きく減ったと胸を張る' } });
      return read(known);
    } } });
    const o = await run(t.opts);
    assert.equal(o.added.length, 0);
    assert.equal(o.dropped.length, 4);
  });
  it('費用の上限に届いたら、そこで止まる。スイッチを切ると、AIを呼ばない', async () => {
    const pages = Object.fromEntries([...'abcdefgh'].map((k) => [k, story(`${k}試作`)]));
    const t = setup({ pages, conf: { maxUsd: 0.05 }, answer: { read: (c) => read(/ ([a-h]試作)は/.exec(c)[1]), pick: () => ({ order: [] }) } });
    const o = await run(t.opts);
    assert.ok(o.usd <= 0.08, String(o.usd));
    const off = setup({ pages, conf: { auto: false }, answer: {} });
    assert.equal((await run(off.opts)).off, true);
    assert.equal(off.asked.length, 0);
  });
  it('記事や返事にページのしかけが入っていても、画面のプログラムにならない', async () => {
    const t = setup({ pages: { a: story('アオバ試作') }, answer: { read: () => read('アオバ試作'), pick: pickNew, write: () => week('アオバ試作', { rain: [...week('ア').rain.slice(1), '</script><b>よし。'] }) } });
    assert.equal((await run(t.opts)).week, null);
  });
});

describe('いまのデータ', () => {
  it('検査に合格し、そのまま組み立てられる', () => {
    assert.deepEqual(validate(ROOT), []);
    assert.ok(before() >= 49);
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kz-'));
    fs.cpSync(ROOT, root, { recursive: true });
    build(root);
    assert.equal(fs.readFileSync(path.join(root, 'public/index.html'), 'utf8'), fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8'), 'public/ が古い。build し直して入れる');
  });
});
