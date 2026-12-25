// 日次パイプライン Step3-5,8: 確証→要約→data反映→Issue起票（§5-2, §14-4）
// 新着ゼロ・キー未設定でも meta.json は必ず更新する（60日無活動停止の防止 §15-3）
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { fetchArticleText } from './lib/fetchArticle.mjs';
import { FALLBACK_SUMMARIZE, geminiJSONWithRetry, geminiStats, hasApiKey, isGeminiStop, MODEL_SUMMARIZE } from './lib/gemini.mjs';
import {
  LEGAL_STAGES,
  RECENCY_DAYS,
  appendDrop,
  buildUpdateRecord,
  classifySourceKind,
  decideDiffChanged,
  dedupeByEvent,
  ensureJapaneseTitle,
  existingEventKeys,
  findNonJapaneseFields,
  findSimilarRecord,
  isDuplicateRecord,
  isGoogleNewsUrl,
  loadJSON,
  loadSourceDomains,
  mechanicalGate,
  publicationDateGate,
  pushIssue,
  isDryRun,
  readDataJSON,
  shouldAutoApplyPatch,
  writeDataJSON,
} from './lib/pipeline.mjs';
import { pushUpdatesNotification } from './lib/updatesNotice.mjs';
import {
  dequeueItems,
  enqueue,
  markSeen,
  mergeByUrl,
  pruneSeenUrls,
  readState,
  sortForSummarize,
  toQueueItem,
  writeState,
} from './lib/state.mjs';

const ROOT = process.cwd();
const IN_FILE = '/tmp/triaged.json';
const NOTIFY_FILE = '/tmp/pipeline_notifications.json'; // notify-discord.mjs が読む
const SEEN_URLS_NAME = 'seen_urls.json';
const QUEUE_NAME = 'queue.json';
// 機械ゲート落ちのうち記憶する理由（blocked-or-js-only-page は一時的なので SKIP_VERDICTS には入れない）
const GATE_SEEN_REASONS = ['body-too-short', 'no-ai-reg-keyword', 'blocked-or-js-only-page'];
const MAX_PER_RUN = Number(process.env.SUMMARIZE_MAX_PER_RUN || 8); // バッチ原則・無料枠保護（§5-3）
const STATUS_ORDER = ['proposed', 'draft', 'consultation', 'enacted', 'in_force'];

const today = process.env.SWEEP_DATE || new Date().toISOString().slice(0, 10);
const nowIso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');

// その回に新しく保存した更新を Discord に知らせる（国旗・国名は config/countries.yaml から）。DRY_RUN では積まない。失敗しても何も変えない
function pushUpdatesNote(records) {
  try {
    if (isDryRun() || records.length === 0) return;
    let flags = {};
    let names = {};
    try {
      const y = yaml.load(fs.readFileSync(path.join(ROOT, 'config', 'countries.yaml'), 'utf8'));
      flags = Object.fromEntries((y?.countries ?? []).map((c) => [c.code, c.flag]));
      names = Object.fromEntries((y?.countries ?? []).map((c) => [c.code, c.name_ja]));
    } catch {
      // 国旗が取れなくても通知は出す
    }
    pushUpdatesNotification(records, {
      flagOf: (cc) => flags[cc],
      nameOf: (cc) => names[cc],
      read: () => fs.readFileSync(NOTIFY_FILE, 'utf8'),
      write: (text) => fs.writeFileSync(NOTIFY_FILE, text),
    });
  } catch (e) {
    console.warn(`[summarize] updates notification skipped (${e?.name ?? 'Error'})`);
  }
}

function writeMeta(status) {
  writeDataJSON(['meta.json'], { last_sweep: nowIso, status });
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    axis: {
      type: 'STRING',
      enum: ['risk_classification', 'prohibited_uses', 'gpai_obligations', 'transparency', 'penalties', 'enforcement_body', 'timeline', 'general'],
    },
    change_type: {
      type: 'STRING',
      enum: ['new_regulation', 'status_change', 'guideline_draft', 'deadline_change', 'diff_change', 'other'],
    },
    title: { type: 'STRING', description: '日本語の見出し（40文字前後）。原文が英語でも必ず日本語にする' },
    summary: {
      type: 'OBJECT',
      properties: {
        what: { type: 'STRING', description: '日本語' },
        who: { type: 'STRING', description: '日本語' },
        when_impact: { type: 'STRING', description: '日本語' },
      },
      required: ['what', 'who', 'when_impact'],
    },
    detail: { type: 'STRING', description: '日本語' },
    so_what: { type: 'STRING', description: '日本語' },
    legal_stage: {
      type: 'STRING',
      enum: ['in_force', 'enacted', 'final_guidance', 'bill', 'draft_or_consultation', 'announcement', 'other'],
      description: '本文が示す法的段階。in_force=施行済み・適用開始、enacted=議会で可決・公布済み（未施行含む）、final_guidance=確定版の公式指針・標準・フレームワークの公表（版上げを含む）、閣議決定された国家計画・戦略、bill=法案・法改正案の提出・審議・委員会可決・一院可決、行政府の立法提案、draft_or_consultation=指針や法案の草案公表、意見募集の開始、announcement=方針表明・首脳の発言・記者会見・議会答弁・会議の開催・事件の公表・提言や要請・書簡、other=特定企業への処分・勧告・執行命令、統計・報告書、協定・MOU・署名、任命、事業の開始、非公式な解説',
    },
    diff_items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          bucket: { type: 'STRING', enum: ['stricter', 'looser', 'absent', 'unique'] },
          topic: { type: 'STRING' },
          action: { type: 'STRING', enum: ['add', 'update', 'remove'] },
        },
        required: ['bucket', 'topic', 'action'],
      },
      description: '対象国の現行 diff_vs_eu（stricter/looser/absent/unique）のうち、この記事の内容で追加・更新・削除される項目。変化が無ければ空配列',
    },
    diff_changed: {
      type: 'BOOLEAN',
      description:
        'true にしてよいのは、legal_stage が in_force/enacted/final_guidance のいずれか、かつ diff_items に1件以上ある場合だけ。「EUと違う話だ」というだけでは true にしない',
    },
    diff_note: { type: 'STRING' },
    usable: { type: 'BOOLEAN' },
    publication_date: { type: 'STRING', nullable: true },
    effective_date: { type: 'STRING', nullable: true },
    deadline_date: { type: 'STRING', nullable: true },
    regulation_patch: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        status: { type: 'STRING', enum: ['proposed', 'draft', 'consultation', 'enacted', 'in_force'] },
        timeline_add: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              date: { type: 'STRING' },
              event: { type: 'STRING' },
              source: { type: 'STRING' },
            },
            required: ['date', 'event', 'source'],
          },
        },
      },
    },
  },
  required: [
    'axis',
    'change_type',
    'title',
    'summary',
    'so_what',
    'legal_stage',
    'diff_changed',
    'usable',
    'publication_date',
    'effective_date',
    'deadline_date',
  ],
};

// 先頭から limit 件ぶん通るまで fetch する。fetch すらしていない残りは untouched（attempts を増やさず繰り越す）
async function prepareItems(ordered, seenUrls, limit) {
  const gated = [];
  const retry = []; // fetch失敗（一時的なので attempts+1 で繰り越す）
  let cursor = 0;
  for (; cursor < ordered.length && gated.length < limit; cursor++) {
    const item = ordered[cursor];
    try {
      new URL(item.url);
    } catch {
      appendDrop({ ...item, reason: 'invalid-url' });
      continue;
    }
    let articleText = '';
    try {
      articleText = await fetchArticleText(item.url);
    } catch (e) {
      appendDrop({ ...item, reason: `fetch-failed:${e.message}` });
      retry.push(item);
      continue;
    }
    const gate = mechanicalGate(item, articleText);
    if (!gate.ok) {
      appendDrop({ ...item, reason: gate.reason });
      if (gate.reason === 'garbled-text') retry.push(item); // 既読にせず、次の回に取り直す（attempts の上限まで）
      if (GATE_SEEN_REASONS.includes(gate.reason)) markSeen(seenUrls, item.url, gate.reason, today); // ゲート落ちは queue に入れない
      continue;
    }
    gated.push({ ...item, articleText });
  }
  return {
    gated: dedupeByEvent(gated, existingEventKeys({ days: RECENCY_DAYS })),
    retry,
    untouched: ordered.slice(cursor),
  };
}

// month（YYYY-MM）の前月・当月・翌月を返す。報道由来レコードの類似タイトル判定で月をまたぐ重複を拾うため
function adjacentMonths(month) {
  const [y, m] = month.split('-').map(Number);
  const fmt = (yy, mm) => `${yy}-${String(mm).padStart(2, '0')}`;
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  const nextY = m === 12 ? y + 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  return [fmt(prevY, prevM), month, fmt(nextY, nextM)];
}

async function main() {
  const sourceDomains = loadSourceDomains(ROOT);
  const triaged = loadJSON(IN_FILE, []);
  // 前日までのあふれ（TTL7日・attempts<3）と今日の triaged を混ぜる。URL重複は今日の情報を優先
  const carried = dequeueItems(readState(QUEUE_NAME, []), today);
  const merged = mergeByUrl(carried, triaged);
  if (merged.length === 0 || !hasApiKey()) {
    // 生き残りが1件も無いなら、期限切れ・打ち切り済みのエントリだけ残っている状態なので掃除する
    if (merged.length === 0) writeState(QUEUE_NAME, carried);
    writeMeta('ok');
    console.log(`[summarize] nothing to do (items=${merged.length}, key=${hasApiKey()}), meta updated`);
    return;
  }

  const euBaseline = readDataJSON(['eu_baseline.json'], {});
  const seenUrls = readState(SEEN_URLS_NAME, {});
  // 並び: high→low、同順位は公式→watch→報道、その次に古い繰り越しから（＝今日の high は昨日の low より先）
  const ordered = sortForSummarize(merged, today);
  const { gated: items, retry, untouched } = await prepareItems(ordered, seenUrls, MAX_PER_RUN);
  const carryOver = [
    ...untouched.map((i) => toQueueItem(i, { today })), // fetch していないので attempts は増やさない
    ...retry.map((i) => toQueueItem(i, { today, bumpAttempts: true })),
  ];

  let okCount = 0;
  let failCount = 0;
  const newRecords = []; // この回に保存した更新（Discord の「新しい更新」用）

  for (const [idx, item] of items.entries()) {
    const cc = item.countries[0];
    try {
      if (isGoogleNewsUrl(item.url)) {
        appendDrop({ ...item, reason: 'google-news-source' });
        continue;
      }
      const articleText = item.articleText; // 確証: 実URLfetch済み本文（§5-2 Step3）
      const current = readDataJSON(['regulations', `${cc}.json`], {});
      // diff_items の判定材料。note/source はトークン節約のため渡さず {bucket, topic} だけに縮める
      const diffVsEu = Object.entries(current.diff_vs_eu ?? {}).flatMap(([bucket, entries]) =>
        (entries ?? []).map((e) => ({ bucket, topic: e.topic }))
      );

      const prompt = `あなたはAI法規制の専門アナリストです。以下の一次ソース本文から、更新レコードを生成してください。事実のみを書き、推測には「〜の見込み」と明記。

制約:
- usable=false は、本文がAI規制の新着更新として使えない場合、または出典本文から日付・事象を確認できない場合
- publication_date は公表日・発表日。YYYY-MM-DDで本文から抽出し、不明なら null
- effective_date は施行日、deadline_date は期限日。本文に無ければ null
- title は**必ず日本語**の見出し（40文字前後）。一次ソースが英語でも翻訳する。「主体、何をした」の形（例: 「欧州データ保護会議（EDPB）、GDPR制裁金の算定ガイドラインを採択」）。機関名は日本語の通称に略称を括弧で添える
- title・summary（what/who/when_impact）・detail・so_what はすべて日本語で書く。一次ソースが中国語・英語など日本語以外でも翻訳する。機関名は日本語の通称（例: 數位發展部→デジタル発展部）
- summary.what / who / when_impact は各60文字以内・体言止め可
- so_what は企業のAIガバナンス担当者向けの実務インパクト1文
- diff_changed（差分変化）は次の**両方**を満たすときだけ true。片方でも欠けたら false
  - legal_stage が「施行（in_force）」「成立（enacted: 議会で可決済み／公布済み）」「確定した公式指針（final_guidance: 草案・意見募集でない最終版）」のいずれか
  - 対象国の現行 diff_vs_eu（添付。stricter/looser/absent/unique の項目）のどれかが、本文の内容で追加・更新・削除される（diff_items に1件以上、bucket/topic/action で挙げる）。既存の任意指針の版上げなど、内容が diff_vs_eu の項目を変えない場合は diff_items を空にする（diff_items が空なら diff_changed は false）
  - legal_stage の判定: 法案・法改正案の提出・審議・委員会可決・一院可決、行政府の立法提案は bill、指針や法案の草案公表・意見募集の開始は draft_or_consultation、確定版の公式指針・標準・フレームワークの公表（版上げを含む）と閣議決定された国家計画・戦略は final_guidance、方針表明・首脳の発言・記者会見・議会答弁・会議の開催・事件の公表・提言や要請・書簡は announcement、特定企業への処分・勧告・執行命令、統計・報告書、協定・MOU・署名、任命、事業の開始、非公式な解説は other
  - 「EUと違う話だ」というだけでは diff_changed=true の理由にならない。上記の法的段階と差分項目の変化が両方揃わない限り false にする
  - 対象は AI 規制に関する差分項目だけ。個人情報保護法・サイバー法・消費者法など一般法の改正は、AI 固有の規定を新設・変更する場合に限る
- 出典は与えられたURLのみ。本文にない情報を書かない
- regulation_patch は null が基本。status は、対象国の主たるAI規制（対象国の現行データの regulation_name）そのものの段階が変わったと本文で確認できるときだけ入れる。別の法令・指針・草案の記事で国の status を変えない。timeline_add も同じく、その主たるAI規制の施行日・適用日など、本文で確定した節目だけ

eu_baseline: ${JSON.stringify(euBaseline.axes)}
対象国の現行データ: ${JSON.stringify({ status: current.status, approach: current.approach, regulation_name: current.regulation_name, diff_vs_eu: diffVsEu })}
記事URL: ${item.url}
一次ソース本文: ${articleText}`;

      let rec = await geminiJSONWithRetry({ model: MODEL_SUMMARIZE, prompt, schema: RESPONSE_SCHEMA, fallbackModels: FALLBACK_SUMMARIZE });
      // 差分変化の機械ゲートと見出しの日本語化（呼び直しの後にも同じ処理を掛けるので関数にしてある）
      const applyGates = () => {
        // 差分変化の機械ゲート（法的段階＋差分項目の変化が両方揃わなければ false に落とす。§定義参照）
        const gatedDiff = decideDiffChanged(rec, cc);
        if (rec.diff_changed && !gatedDiff) {
          console.warn(`[summarize] diff_changed demoted (legal_stage=${rec.legal_stage ?? '-'} items=${rec.diff_items?.length ?? 0}): ${item.url}`);
        }
        rec.diff_changed = gatedDiff;
        // 見出しが日本語でなければ summary.what に差し替える（2026-09-21 に英語の見出しがサイトに出た）
        const jaTitle = ensureJapaneseTitle(rec.title, rec.summary?.what);
        if (jaTitle.replaced) console.warn(`[summarize] title was not Japanese, replaced with summary.what: ${item.url}`);
        rec.title = jaTitle.title;
      };
      applyGates();
      // 日本語でない欄（中国語のまま等）があれば1回だけ言い直させ、それでもだめなら公開しない（2026-10-22-tw-001）
      let nonJa = rec.usable === false ? [] : findNonJapaneseFields(rec);
      if (nonJa.length > 0) {
        console.warn(`[summarize] non-Japanese fields (${nonJa.join(',')}), retrying once: ${item.url}`);
        rec = await geminiJSONWithRetry({
          model: MODEL_SUMMARIZE,
          prompt: `${prompt}\n\n前回の出力は ${nonJa.join('、')} が日本語ではなかった。すべて日本語で出し直す`,
          schema: RESPONSE_SCHEMA,
          fallbackModels: FALLBACK_SUMMARIZE,
        });
        applyGates();
        nonJa = rec.usable === false ? [] : findNonJapaneseFields(rec);
        if (nonJa.length > 0) {
          console.warn(`[summarize] still non-Japanese after retry (${nonJa.join(',')}), dropped: ${item.url}`);
          appendDrop({ ...item, country: cc, reason: 'not-japanese' });
          markSeen(seenUrls, item.url, 'not-japanese', today);
          continue;
        }
      }
      if (rec.usable === false) {
        appendDrop({ ...item, country: cc, reason: 'gemini-unusable' });
        markSeen(seenUrls, item.url, 'gemini-unusable', today);
        continue;
      }
      const pubGate = publicationDateGate(rec.publication_date, today);
      if (!pubGate.ok) {
        appendDrop({ ...item, country: cc, reason: pubGate.reason });
        markSeen(seenUrls, item.url, pubGate.reason, today); // stale / missing-publication-date
        continue;
      }

      // 反映: updates/{YYYY-MM}.json へ追記
      const month = rec.publication_date.slice(0, 7);
      const updates = readDataJSON(['updates', `${month}.json`], []);
      if (isDuplicateRecord(updates, item.url, rec.publication_date)) {
        appendDrop({ ...item, country: cc, reason: 'duplicate-existing-url' });
        continue;
      }
      const sourceKind = classifySourceKind(item.url, sourceDomains);
      // 報道由来だけ、同じ出来事の二重登録を防ぐため類似タイトル判定をかける（前後1か月・3日以内・類似度0.2以上）。
      // 公式ソースには適用しない（公式の取りこぼしを避けるため）§追加指示 必須3b
      if (sourceKind === 'media') {
        const nearbyUpdates = adjacentMonths(month).flatMap((m) => (m === month ? updates : readDataJSON(['updates', `${m}.json`], [])));
        const similar = findSimilarRecord(nearbyUpdates, { country: cc, date: rec.publication_date, title: rec.title });
        if (similar) {
          appendDrop({ ...item, country: cc, reason: 'duplicate-similar-record' });
          console.log(`[summarize] similar to ${similar.id}: ${item.url}`);
          continue;
        }
      }
      if (!LEGAL_STAGES.includes(rec.legal_stage)) {
        console.warn(`[summarize] legal_stage missing or invalid (${rec.legal_stage ?? '-'}), record will not appear on the timeline: ${item.url}`);
      }
      const record = buildUpdateRecord({ updates, country: cc, item, rec, discoveredAt: today, sourceKind }); // sourcesはcollectがfetchしたURLのみ
      updates.push(record);
      writeDataJSON(['updates', `${month}.json`], updates);
      newRecords.push(record);

      // regulation_patch: 矛盾チェック付き適用（§5-4）。報道由来（sourceKind==='media'）は自動適用せず、
      // needs-review Issue に回す（§追加指示 必須1）。official・未設定は従来どおり自動適用する
      let changed = false;
      if (rec.regulation_patch && shouldAutoApplyPatch(sourceKind)) {
        const p = rec.regulation_patch;
        if (p.status && p.status !== current.status) {
          if (STATUS_ORDER.indexOf(p.status) < STATUS_ORDER.indexOf(current.status)) {
            pushIssue({
              title: `needs-review: ${cc} のstatus後退提案（${current.status}→${p.status}）`,
              body: `自動上書きせず保留。出典: ${item.url}`,
              labels: ['needs-review'],
            });
          } else {
            current.status = p.status;
            changed = true;
          }
        }
        for (const t of p.timeline_add ?? []) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(t.date) && !current.axes.timeline.some((x) => x.date === t.date && x.event === t.event)) {
            current.axes.timeline.push({ date: t.date, event: t.event, source: item.url });
            changed = true;
          }
        }
      } else if (rec.regulation_patch && !shouldAutoApplyPatch(sourceKind)) {
        const p = rec.regulation_patch;
        const hasStatusProposal = Boolean(p.status && p.status !== current.status);
        const hasTimelineAdd = Array.isArray(p.timeline_add) && p.timeline_add.length > 0;
        if (hasStatusProposal || hasTimelineAdd) {
          const statusLine = hasStatusProposal ? `status: ${current.status}→${p.status}` : '';
          const timelineLines = hasTimelineAdd ? p.timeline_add.map((t) => `- ${t.date}: ${t.event}`).join('\n') : '';
          const proposalSection = [statusLine, timelineLines].filter(Boolean).join('\n');
          pushIssue({
            title: `needs-review: ${cc} 報道ベースの規制状況・年表の提案`,
            body: `${proposalSection}\n\n出典: ${item.url}\n\n報道ベースのため自動適用していない。公式発表で確認してから data/regulations/${cc}.json を直すこと`,
            labels: ['needs-review'],
          });
        }
      }
      current.last_checked = nowIso;
      if (changed) current.last_changed = nowIso;
      writeDataJSON(['regulations', `${cc}.json`], current);

      if (rec.diff_changed) {
        const diffItemsSection =
          Array.isArray(rec.diff_items) && rec.diff_items.length > 0
            ? `\n\n変化した差分項目（data/regulations/${cc}.json の diff_vs_eu を人が直すための手がかり）:\n${rec.diff_items
                .map((d) => `- ${d.bucket} / ${d.topic} / ${d.action}`)
                .join('\n')}`
            : '';
        // 報道由来のdiff-changeは、人が diff_vs_eu を直す前に一次情報で確認できるよう明記する
        const mediaNote = sourceKind === 'media' ? '（報道ベース。diff_vs_eu を直す前に公式発表で確認すること）\n\n' : '';
        pushIssue({
          title: `diff-change: ${cc} ${record.title}`,
          body: `${mediaNote}${rec.diff_note ?? ''}${diffItemsSection}\n\n出典: ${item.url}\nフィードID: ${record.id}`,
          labels: ['diff-change'],
        });
      }
      okCount++;
      console.log(`[summarize] ok ${record.id} (${item.url})`);
    } catch (e) {
      if (isGeminiStop(e)) {
        // 待ち予算切れ・全モデル枯渇: 残りは呼んでも無駄。件別Issueを積まず1件にまとめて打ち切る
        const rest = items.slice(idx);
        for (const r of rest) appendDrop({ ...r, country: r.countries[0], reason: 'gemini-unavailable' });
        carryOver.push(...rest.map((r) => toQueueItem(r, { today, bumpAttempts: true }))); // 翌日に回す
        failCount += rest.length;
        console.warn(`[summarize] stop: ${e.message} (remaining ${rest.length} items dropped as gemini-unavailable)`);
        pushIssue({
          title: `needs-review: Gemini利用不可で要約を打ち切り（${rest.length}件）`,
          body: `理由: ${e.message}\n\n未処理URL:\n${rest.map((r) => `- ${r.url}`).join('\n')}`,
          labels: ['needs-review'],
        });
        break;
      }
      failCount++;
      console.warn(`[summarize] skip ${item.url} (${e.message})`);
      pushIssue({
        title: `needs-review: 要約スキップ（${cc}）`,
        body: `URL: ${item.url}\n理由: ${e.message}`,
        labels: ['needs-review'],
      });
    }
  }

  // 巡回していない国も last_checked を更新
  for (const f of fs.readdirSync(path.join(ROOT, 'data/regulations'))) {
    const reg = readDataJSON(['regulations', f], {});
    if (reg.last_checked < nowIso) {
      reg.last_checked = nowIso;
      writeDataJSON(['regulations', f], reg);
    }
  }

  writeState(SEEN_URLS_NAME, pruneSeenUrls(seenUrls, today));
  const { queue: nextQueue, dropped: queueDropped } = enqueue(carryOver, today);
  writeState(QUEUE_NAME, nextQueue);
  console.log(`[summarize] queue in=${carried.length} out=${nextQueue.length}${queueDropped ? ` over_limit_dropped=${queueDropped}` : ''}`);

  writeMeta(failCount > 0 && okCount === 0 ? 'partial' : 'ok');
  pushUpdatesNote(newRecords);
  // drop理由の内訳をログに出す（observability。/tmp/dropped.json は collect/triage/summarize 全段の累積）
  try {
    const drops = JSON.parse(fs.readFileSync('/tmp/dropped.json', 'utf8'));
    const hist = {};
    for (const d of drops) hist[d.reason] = (hist[d.reason] || 0) + 1;
    console.log(`[summarize] drops total=${drops.length} by_reason=${JSON.stringify(hist)}`);
    for (const d of drops.slice(0, 12)) console.log(`[summarize]   drop ${d.reason} | ${(d.url || '').slice(0, 80)}`);
  } catch {
    console.log('[summarize] no drop log');
  }
  console.log(`[summarize] gemini ${JSON.stringify(geminiStats())}`);
  console.log(`[summarize] done ok=${okCount} failed=${failCount}`);
}

main().catch((e) => {
  console.error(`[summarize] fatal: ${e.message}`);
  writeMeta('failed'); // 全体失敗もmetaに刻んで鮮度表示で伝える（§5-2）
  process.exit(1);
});
