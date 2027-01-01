// 事例1件の形。data/cases.json の中身は、サイトの build/rooms.js の C と同じ短い名前を使う（変換を挟まないため）
//  y 並び順 / d 発表の時期 / g 部屋の番号 / s jp・ov・sme / f 国旗 / n 会社 / w 何をしたか / a 使ったAI
//  m 3=版まで公開 2=会社・系統まで 1=非公開 / z 規模 / k act・trial・est・none / e 効果 / u 出典 / v 確かめた日 / x 1=AI以外の効果も含む
import { z } from 'zod';

const plain = (max) => z.string().min(1).max(max).refine((s) => !/[<>]/.test(s), '< と > は使えない');
export const FLAGS = { JP: '🇯🇵', DE: '🇩🇪', FR: '🇫🇷', US: '🇺🇸' }; // サイトが国名を出せるのはこの4つ

export const CaseSchema = z.strictObject({
  y: z.string().regex(/^\d{4}-\d{2}[a-z]{0,3}$/),
  d: plain(60),
  g: z.number().int().min(0).max(4),
  s: z.enum(['jp', 'ov', 'sme']),
  f: z.enum(Object.values(FLAGS)),
  n: plain(60),
  w: plain(160),
  a: plain(120),
  m: z.number().int().min(1).max(3),
  z: plain(100),
  k: z.enum(['act', 'trial', 'est', 'none']),
  e: plain(120),
  u: z.string().regex(/^https:\/\/[^\s<>"']+$/),
  v: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  x: z.literal(1).optional(),
});

// 自動で足した分の裏づけ。サイトには出さず、data/evidence.json に残す
export const EvidenceSchema = z.strictObject({
  u: z.string(),
  n: z.string(),
  model: z.string(),
  read_at: z.string(),
  published: z.string(),
  quotes: z.record(z.string(), z.string()),
});

// Claude に返させる形
export const ReadSchema = z.object({
  usable: z.boolean().describe('会社が生成AIを自社の仕事で実際に使っている話なら true。商品の宣伝だけ、予定だけ、解説記事なら false'),
  reason: z.string().describe('usable が false のときの理由。true なら空文字'),
  company: z.string().describe('会社名。正式な株式会社などは付けない'),
  country: z.enum(['JP', 'DE', 'FR', 'US', 'OTHER']),
  room: z.enum(['design', 'quality', 'maintenance', 'supply', 'company']).describe('design=設計・研究開発 / quality=品質・安全 / maintenance=設備保全・現場 / supply=調達・受注・顧客対応 / company=全社で使う'),
  what: z.string().describe('何をしたか。1〜2文、120字まで。やさしい日本語'),
  ai: z.string().describe('使ったAI。本文にある製品名・会社名だけ。無ければ「非公開」'),
  model_level: z.enum(['version', 'vendor', 'hidden']).describe('version=モデルの版まで本文にある / vendor=会社や系統まで / hidden=書かれていない'),
  scale: z.string().describe('規模。本文に無ければ「記載なし」'),
  effect_kind: z.enum(['act', 'trial', 'est', 'none']).describe('act=実際の業務の数字 / trial=実証・試験 / est=試算・見込み・アンケート / none=効果の数字なし'),
  effect: z.string().describe('効果。数字は本文のとおり。無ければ「効果の数字は公表なし」'),
  mixed: z.boolean().describe('AI以外の取り組みもふくめた効果なら true'),
  published: z.string().describe('本文に書かれた発表日か掲載日。YYYY-MM-DD。日が無ければ YYYY-MM。無ければ空文字'),
  quotes: z.object({
    company: z.string(), what: z.string(), ai: z.string(), scale: z.string(), effect: z.string(), published: z.string(),
  }).describe('それぞれの元になった本文の一節。本文から一字一句そのまま、60字まで。無い項目は空文字'),
});
export const ROOMS = { design: 0, quality: 1, maintenance: 2, supply: 3, company: 4 };

export const AuditSchema = z.object({
  problems: z.array(z.object({
    kind: z.enum(['fact', 'word']),
    where: z.string().describe('問題のある文'),
    why: z.string().describe('どこが、記事とどうちがうか'),
  })),
});
export const PickSchema = z.object({ order: z.array(z.object({ id: z.string(), why: z.string() })).describe('向いている順に、3つまで') });
export const weekSchema = (props, rules) => z.object({
  h1: z.array(z.string()).describe('縦書きの見出し。3〜4行、1行7文字まで'),
  lead: z.string(),
  lead_quotes: z.array(z.string()),
  moon: z.object({ kind: z.enum(['part', 'none']), total: z.number(), on: z.number(), whole: z.string(), part: z.string(), quote_total: z.string(), quote_on: z.string() })
    .describe('none のときは、数字は0、文字は空文字'),
  rain: z.array(z.string()),
  rain_what: z.string(),
  prop: z.enum(props),
  rule: z.enum(rules),
});
