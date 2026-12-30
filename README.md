# AI Reg Atlas

> 世界のAI規制を、EU基準の「差分」で読む。

EU AI Actを基準に、35カ国・地域（EU・日本・米国・英国・中国・韓国・シンガポール・カナダ・ブラジル・インド・豪州・台湾・カンボジア・ベトナム・タイ・インドネシア・マレーシア・フィリピン・UAE・サウジアラビア・トルコ・メキシコ・ペルー・カザフスタン・スイス・イスラエル・チリ・コロンビア・アルゼンチン・ニュージーランド・南アフリカ・ナイジェリア・エジプト・ケニア・ロシア）のAI規制の差分が一目でわかる、毎日自動更新される静的サイト。

- **サイト（本番）**: https://darari-nu.com/atlas/
- **サイト（予備・中継を通さない直URL）**: https://ai-reg-atlas.pages.dev/atlas/
- **仕様書**: `REQUESTS.md`（一撃実装仕様 v2.0）。**ホスティングの記述だけは古い**（GitHub Pages 前提のまま。実物は Cloudflare Pages 1本。デプロイ節と改訂履歴が正）
- 一次ソース主義 / 差分主義（stricter・looser・absent・unique の4分類） / 完全自動運用

## 初めて読む人へ（どこを見ればいいか）

| 知りたいこと | 見る場所 |
|---|---|
| 毎日何が起きているのか | 下の「アーキテクチャ」。`pipeline.yml` が1日1回、収集→選別→要約→検証→commit まで自動で行う |
| サイトはどこに出ているのか | 「デプロイ」。公開は Cloudflare Pages の1箇所（GitHub Pages 併載は 2026-09-19 に終了） |
| なぜ今こうなっているのか | 「改訂履歴」（日付順）。判断を覆した経緯もそこに残している |
| 動かなくなったら | 「状態ファイル」の復旧方法、「Gemini のモデルと待ち時間」のログの読み方 |
| 手元で動かすには | 「セットアップ」と「DRY_RUN」（`DRY_RUN=1` を付ければ実データを汚さずに試せる） |

**設計の根っこ**: 出典は、実際に取得できた一次ソース、または許可リストにある信頼できる報道（サイト上で「報道」と明示）だけ。検証を通らないデータは commit しない。
AIの判断は「確認前」と「人が確認済み」を見た目で区別する（年表の○と●）。この3つは崩さないこと。

## アーキテクチャ

```
① pipeline.yml  [ワークフロー名: daily-pipeline]  (cron 21:23 UTC = JST 6:23 / 予備 4:23 UTC = JST 13:23)
  collect.mjs    countries.yaml の全ソース巡回（official_sources / watch_feeds / news_queries）
  triage.mjs     新着を40件ずつ束ねて Gemini Flash-Lite で選別・事象dedupe（一部バッチ失敗でも続行）
  summarize.mjs  実URL本文を機械ゲート → Gemini Flash が3行要約＋差分影響を生成
                 （503/枠切れは予備モデルへ切替。待ち時間は1ステップ累計600秒で打ち切り）
  explain.mjs    直近7日の更新のうち解説が無いものを Claude（claude-sonnet-5-5）で解説記事の「下書き」にする
                 （キー未設定・クレジット切れ・API障害は何もせず続行。下書きはサイトに出ない）
  validate.mjs   JSON Schema検証（失敗ならcommitしない）
  → data/ をcommit&push → 同一ワークフロー内で Astroビルド（通ることの確認のみ）
  → diff_changed / needs-review は Issue 自動起票

② cf-deploy.yml  (① の完了で発火 / workflow_run。①の成否は問わない)
  ASTRO_SITE=https://darari-nu.com ASTRO_BASE=/atlas で再ビルド
  → dist/ を deploy_atlas/atlas/ に詰め替え
  → npx wrangler@4 pages deploy（Cloudflare Pages プロジェクト: ai-reg-atlas）
  → darari-nu.com/atlas/ で公開（ai-kaizen-hub 側の Pages Function が中継）

③ ci.yml  (pull_request / push to main)
  gitleaks でシークレット混入をブロック → npm test → validate.mjs → astro build
```

- DBなし。`data/` のJSONがデータベース（履歴はGit）
- 収集した記事本文・生HTMLは要約後に破棄。保存するのは構造化レコードのみ
- フロント: Astro（静的）＋ Reactアイランド（地球儀 cobe のみ）＋ Tailwind

### 解説記事（Claude API・下書き運用）

`scripts/explain.mjs`（`scripts/lib/explainer.mjs`）が、直近7日の更新レコードのうち `data/explainers/<id>.json` がまだ無いものを、出典ページ本文と合わせて Claude に渡し、構造化 JSON（見出し・リード・事実・誰に効くか・日本への影響・今後の予定・資料から分からないこと・用語）の解説にする。

- **下書きから始める**: 保存時の `status` は `draft`。サイトには出ない（`src/pages/explain/[id].astro` の `getStaticPaths` は `published` だけ）。下書きができると `needs-review: 解説の下書き <id>` の Issue（本文に記事全文）と Discord 通知が出る。確認して OK なら `node scripts/explainer-publish.mjs <id...>` で `published` にしてコミットすると、`/explain/<id>/` が生成され、更新カードに「解説を読む →」が付く
- **事実と解釈を分ける**: ページでは「資料に書いてあること」（`facts`、各項目に出典リンク）と「解釈（AIによる解説）」を見出しと色で分け、末尾に元資料リンクと注意書きを固定表示。報道由来（`source_kind=media`）は「報道ベース」と明示
- **機械チェック**（`checkExplainer`）: `facts` が1件以上で全 `source_url` がレコードの `sources` に含まれる／長さの上下限／公式以外（報道・不明）は出典本文と40字以上連続一致する部分があれば不合格（空白除去後の比較）。落ちたら保存しない
- **止まり方**: `ANTHROPIC_API_KEY` が無ければ `[explain] no key, skip` で終了。400/401/402/403/404 はその回を打ち切り（残りは翌日）、429/529/5xx は SDK の既定リトライ後にその記事だけスキップ。`stop_reason` が `refusal`/`max_tokens` なら保存しない。どんな場合も exit 0。拒否時に高価なモデルへ回す server-side fallback は使わない
- **失敗の記録**: 検査落ち・refusal・max_tokens・parse-failed は `data/state/explainer_attempts.json`（`{id: {tries, last, reasons}}`）に残し、`tries>=2` のレコードは対象外にする（毎日同じ失敗で費用が出るのを防ぐ。最後の失敗から7日で掃除）。`max_tokens` は 16000（Sonnet 5.5 は思考と本文の合算）。400/404 は設定ミスとして打ち切る
- 送るのは公開資料（出典ページ本文とレコード）だけ。費用は 1 本あたり約 $0.05 の見積り（上限は本数・`max_tokens` 4000・入力字数の 3 つで縛る）。実測は未確認

### 週1ダイジェスト原稿（Claude API・この Mac の取り込みつき）

毎週月曜の朝（JST）に、先週（月〜日・JST）の更新・公開済みの解説・これからの期限から、「今週のAI規制の変化3つ＋社内で聞かれたときの一言」の**原稿**を作る。公開はしない。darari の GO・検品OK・承認の3段を通って初めて HP などに出る。

```
GitHub Actions（digest.yml・日曜 22:30 UTC = 月曜 07:30 JST）
  → scripts/digest.mjs が data/digests/YYYY-Www.md を作ってコミット
この Mac の launchd（月曜 08:00 と 12:00）→ scripts/local/digest-intake.sh
  → HP リポ 10_drafts/65_外部原稿/YYYYMMDD_atlas-digest-YYYY-Www.md に「置くだけ」
dispatch の巡回（15分ごとの intake.mjs --scan）→ 企画室に G-xx → darari の GO → 書き手が HP 記事化（mode: sozai）→ 検品室 → 投稿室
```

- **ファイル**: `scripts/digest.mjs`（本体。依存を差し替えられる `run()`）、`scripts/lib/digest.mjs`（対象週・入力・検査・Markdown 化の純関数）、`.github/workflows/digest.yml`、`scripts/local/digest-intake.sh`、`scripts/local/com.darari.ai-reg-atlas.digest-intake.plist`（雛形）、`test/digest.test.mjs`
- **原稿の形**: kiji-intake の決まり（正本 `~/.claude/skills/kiji-intake/SKILL.md`）。frontmatter は `title`（`今週のAI規制：<一言>（YYYY/MM/DD週）`）・`source`・`dare`・`henka`・`mode: sozai`・`summary`（120字以内）。本文は「今週の変化3つ」（見出し・資料に書いてあること・社内で聞かれたときの一言（解釈）・詳しく=Atlas の解説/国別ページ URL と元資料 URL）、「これからの期限（90日以内）」、任意で「今週のその他の動き」（最大5行）。darari の一次体験は書かない（GO 後に書き手が足す）
- **選び方**: 先週分のレコードを、法的段階（成立・施行・確定した指針を優先）・出典の種類（公式優先）で並べた上位 40 件を Claude に渡し、日本企業への関係も見て最大3つ選ばせる。候補が3件未満ならある分だけ。**先週の更新が0件なら API を呼ばない**
- **URL はコードが付ける**: モデルが返すのは `record_id` と文面だけ。`record_id` が入力に無ければ不合格、文面に `http` / `www.` が入っても不合格。解説ページ・国別ページ・元資料・年表の URL はコードが `record_id` から組み立てる。報道由来のレコードは、既存の解説と同じ写し防止（`hasLongCopy`）にかける
- **止まり方**: `ANTHROPIC_API_KEY` が無い・400/401/402/403/404・429/5xx・refusal・max_tokens・検査落ちのときは何も書かず exit 0。`data/digests/YYYY-Www.md` が既にあれば API を呼ばず上書きしない。呼び出しは解説と同じ作り（`max_tokens` 16000・effort medium・`DIGEST_MODEL` で差し替え、既定 `claude-sonnet-5-5`）。usage と費用（Sonnet 5.5 単価換算）をログに出す。実 API での品質・費用は未確認（1回1本・数円の見積り）
- **検査**: `validate.mjs` が `data/digests/*.md` の frontmatter の必須項目（title・source・summary・mode）と本文 200 字以上を見る。`validate` が落ちて原稿がコミットされなかった週は、`DIGEST_DATE` を指定して手動実行（Actions の `weekly-digest` を手動実行、またはローカルで `DIGEST_DATE=その週の翌月曜 node scripts/digest.mjs`）で再生成する
- **通知**: 原稿ができた回だけ Discord に「今週のダイジェスト原稿ができました」の1行（`DISCORD_WEBHOOK_URL` 未登録なら送らない）
- **手動実行**: `ANTHROPIC_API_KEY=... node scripts/digest.mjs`（`DIGEST_DATE=YYYY-MM-DD` で「今日」を差し替えられる。その日の前の週が対象。`DRY_RUN=1` なら `/tmp/dry/data/digests/` に出す）。GitHub なら Actions の `weekly-digest` を手動実行
- **この Mac の取り込み**: `digest-intake.sh` が `git fetch origin main` し（作業ツリーは pull しない。主チェックアウトがどのブランチでも影響を受けない。fetch に失敗したら何もせずログだけ）、`origin/main` の `data/digests/*.md` のうち状態ファイル `~/.local/state/ai-reg-atlas/digest-intake.txt` に無いものを `git show` で HP の `65_外部原稿/` へ書き出す（HP 側に同じ週の `*_atlas-digest-YYYY-Www.md` があればコピーしない。HP の `10_drafts` が見えない＝DevSSD 未マウントなら何もしない）。node には依存せず、日付は macOS の `date` で出す（launchd の PATH でも動く）。HP のコミットはしない（dispatch が行う）。ログ（`~/Library/Logs/ai-reg-atlas-digest-intake.log`）に `copied=N skipped=M` を出す。手動で試すときは `ATLAS_DIR` / `HP_INBOX` / `STATE_FILE` / `LOG_FILE` で場所を差し替えられる
- **launchd の入れ方（未実施・darari の OK 後に）**: `cp scripts/local/com.darari.ai-reg-atlas.digest-intake.plist ~/Library/LaunchAgents/` → `launchctl load ~/Library/LaunchAgents/com.darari.ai-reg-atlas.digest-intake.plist`。外すときは `launchctl unload` してファイルを消す。雛形のパスは本線の置き場（`/Volumes/DevSSD/Vibe_Website/260612_ai-reg-atlas`）を向いている
- **サイトの週報ページ（2026-11-18〜）**: `data/digests/*.md` をビルド時に読み、`/digest/`（一覧・新しい週が先）と `/digest/YYYY-Www/`（各週）を出す。原稿が main に入れば次のデプロイで自動で載る（Atlas のデータのまとめページとして自動公開。HP 記事の流れとは別。2026-11-18 darari 裁定）。本文は Markdown をそのまま流さず `src/lib/digests.mjs` で節に分解して描く（「今週の変化3つ」「これからの期限」「今週のその他の動き」。Atlas の絶対 URL は base 付きの内部リンクに直す）。読めない原稿の週はページを作らずに飛ばす（ビルドは落とさない）。図解はビルド時の SVG で、①動いた国の地図（陸地は Natural Earth 1:110m＝`world-atlas`、`src/lib/worldLand.mjs`。PC は世界、スマホは動いた国のまわりを拡大）②変化3つのカード（段階・種類・差分変化・報道の印は `data/updates` のレコードから）③直近8週の更新件数。入口は PC ヘッダーとスマホのヘッダーの「週報」、トップの WEEKLY 枠（最新号）。検査は `test/digests.test.mjs`（実原稿が全部読める・record_id の実在・作る側 `digestToMarkdown` の出力を読めるか・拡大枠が点を含むか）。**原稿の見出しや箇条書きの形（`scripts/lib/digest.mjs` の `digestToMarkdown`）を変えるときは、このテストも通すこと**

### 状態ファイル（data/state/）

日をまたいで持ち越す状態は `data/state/*.json`（`data/.cache/` は .gitignore 済みで CI では毎回空になるため使わなくなった）。読み書きは `scripts/lib/state.mjs` に集約。

| ファイル | 内容 | 読み書きするスクリプト |
|---|---|---|
| `last_seen.json` | `{ feedURL: ISO日時 }`。フィードごとの最終収集時刻 | `collect.mjs` が読み書き。遡り上限は `threshold = max(前回, 今 − LAST_SEEN_MAX_LOOKBACK_DAYS日)`（`clampLookback`） |
| `seen_urls.json` | `{ url: { verdict, date } }`。既知URLの選別結果 | `triage.mjs` / `summarize.mjs` が書き込み、`triage.mjs` がバッチを作る前に `isSkippable` で除外。TTL `SEEN_URL_TTL_DAYS`（既定30日）を超えた分は毎回 `pruneSeenUrls` で捨てる |
| `source_health.json` | `{ 情報源URL: { label, country, fail_days, first_failed, last_failed, last_ok, last_reason, alerted } }`。情報源ごとの稼働監視 | `collect.mjs` が読み書き（`scripts/lib/sourceHealth.mjs` の `recordOutcome` / `pruneHealth`）。下記「情報源の稼働監視」 |
| `queue.json` | その日に要約しきれなかった候補の繰り越し配列 | `summarize.mjs` が読み書き。TTL 7日・`attempts` 3回未満・上限50件（`QUEUE_TTL_DAYS` / `QUEUE_MAX_ATTEMPTS` / `QUEUE_MAX`、`enqueue` / `dequeueItems`） |

いずれも壊れたら中身を `{}`（`last_seen.json` / `seen_urls.json`）か `[]`（`queue.json`）に戻せば安全に再開できる（`readStateFile` は壊れたJSONを warn して fallback を返すので、パイプライン自体は止まらない）。

`isSkippable` が再 triage・再要約を止める `SKIP_VERDICTS`（`scripts/lib/state.mjs`）: `gemini-unusable` / `no-ai-reg-keyword` / `body-too-short` / `stale-publication-date` / `triage-irrelevant`。`blocked-or-js-only-page` や fetch 失敗は一時的な失敗として含めず、翌日また試す。`not-japanese`（言い直させても日本語にならなかった）もモデルの一時的な失敗とみなして含めない。

公式ソース（`official_sources`）だけは、1回目の判定で `relevant=false` でもすぐには `triage-irrelevant` を記録しない。RSS（`watch_feeds`/`news_queries`）は `last_seen` の仕組みで `pub <= last_seen` の記事を二度と候補に出さないため一度きりの判定で確定してよいが、一次情報は temperature 既定(1.0)による1回ごとの判定の揺れで取りこぼすと再挑戦の機会が来ない。そこで同じ実行の中でもう一度だけ判定し（セカンドルック）、どちらかで `relevant=true` なら残す。ログは `[triage] second_look in=N rescued=M`（Nがセカンドルックに回した件数、Mが救済した件数）、救済分は `second_look rescued:`、2回とも落ちたものは `second_look still irrelevant:`（週次の確認用、それぞれ最大10行）。

報道由来の更新（`source_kind: media`）は `regulation_patch` を自動適用しない（`shouldAutoApplyPatch`）。status変更やtimeline追記の提案があれば `needs-review` Issue に回し、`data/regulations/{cc}.json` は人が公式発表で確認してから直す。同じ出来事の二重登録を防ぐため、報道由来のレコードだけは書き込み直前に類似タイトル判定（`titleBigramSimilarity` / `findSimilarRecord`。前後1か月・3日以内・類似度0.2以上）をかけ、見つかれば `duplicate-similar-record` として捨てる（公式ソースには適用しない）。

## デプロイ

ワークフローは3本。**表示名とファイル名が違うので注意**（`workflow_run` は表示名で紐づく）。

| ファイル | ワークフロー名 | 起動条件 |
|---|---|---|
| `.github/workflows/pipeline.yml` | `daily-pipeline` | cron 21:23 UTC・4:23 UTC / 手動 |
| `.github/workflows/cf-deploy.yml` | `cf-deploy` | `daily-pipeline` の完了 / 手動 |
| `.github/workflows/ci.yml` | `ci` | PR / main への push |

**公開先は1箇所。** `astro.config.mjs` の既定値が本番（`https://darari-nu.com` / `/atlas`）で、
`cf-deploy.yml` は同じ値を環境変数でも明示している。

| 出力先 | ワークフロー | URL |
|---|---|---|
| Cloudflare Pages（本番） | `cf-deploy.yml` | https://darari-nu.com/atlas/ |
| 同上・中継を通さない直URL（予備） | 同上 | https://ai-reg-atlas.pages.dev/atlas/ |

`darari-nu.com/atlas/` は ai-kaizen-hub 側の Pages Function が中継している。
**その中継が壊れても `ai-reg-atlas.pages.dev/atlas/` で同じサイトが見える**（実測で確認済み）。

**パイプラインとデプロイは独立している。**`cf-deploy` は `workflow_run: completed` で発火するので、
`daily-pipeline` が Gemini の 429 等で途中失敗しても、最後に commit された `data/` は
必ず Cloudflare 側に反映される（デプロイをパイプラインから切り離した理由がこれ）。

### 定期実行が「ちょうどの時刻」だと取りこぼされる（2026-09-22 判明）

GitHub の scheduled workflow は混雑時に遅延し、**実行そのものが捨てられることがある**。
`0 21 * * *`（毎時0分）は世界中の利用者が集中するため影響が大きい。

- 実測: 2026-09-11〜20 の定期実行は **毎回 106〜165 分遅れて** 開始していた
- そして 2026-09-21・22 は実行記録そのものが無い（ワークフローは有効、定義も正常、Actions も有効）

対策は2つ:

1. cron を半端な分に置く（`23 21 * * *` = JST 6:23）
2. 昼にもう1本（`23 4 * * *` = JST 13:23）置き、**当日すでに巡回済みならスキップ**する。
   判定は `guard` ジョブが `data/meta.json` の `last_sweep` の日付と UTC の当日を比べるだけ
   （手動実行 `workflow_dispatch` は常に走る）

`guard` がスキップした場合も daily-pipeline 自体は success で終わるため、`cf-deploy` は
いつもどおり発火して同じ内容を再デプロイする（40秒程度。実害はないので許容している）。

### GitHub Pages 併載をやめた（2026-09-19 判断）

`darari-nu.github.io/ai-reg-atlas/` への併載を停止し、公開ページを1つにした。
2026-09-04 には「止めない」と判断していたが、その根拠が2つとも消えたため覆した。

- 「外部リンクが切れる」→ オーナー判断で許容（貼り先に心当たりがない）
- 「予備の出口が無くなる」→ **`ai-reg-atlas.pages.dev/atlas/` が予備として機能する**ことを実測で確認。
  こちらは中継を通さないぶん依存が少ない
- 併載していた理由（同じ内容が2ドメインに出て取り違える）の実害の方が大きいと判断した

停止にあたって先に済ませたこと（順番に意味がある）:

1. 巡回ロボットの User-Agent の名乗り先を `darari-nu.com/atlas/about/` に変更
   （`collect.mjs` / `summarize.mjs`。各国政府サイトに提示する自己紹介URLなので、404 にすると
   身元不明のボットとして弾かれうる）
2. `astro.config.mjs` の既定値を本番の site / base に変更
3. `pipeline.yml` から `upload-pages-artifact` / `deploy-pages` と `pages`・`id-token` 権限、
   `environment: github-pages` を削除（ビルドは「通ることの確認」として残す）
4. GitHub Pages 自体を無効化（リポジトリ設定）

### 触るときの注意

- **`atlas/` サブフォルダへの詰め替えは必須。** Astro の `base` は HTML 内リンクの表記を
  変えるだけで、ビルド出力の物理ディレクトリ構造は変えない。`dist/` をそのまま置くと
  `/atlas/` 配下に実ファイルが無く、CSS/JS が全滅する（過去にスタイル崩壊した実績あり）
- **`CLOUDFLARE_API_TOKEN` に空白や改行を混ぜない。** Authorization ヘッダが不正になり、
  Cloudflare は「ヘッダ無し」扱いの `9106` を返す。原因が分かりにくいので
  `cf-deploy.yml` の中で事前に弾いている
- `wrangler-action@v3` は使わない（古い wrangler を入れた上にトークンを渡し損ねて 9106 で落ちた）。
  素の `npx wrangler@4` を直接叩く

### 旧方式（廃止済み・残骸に注意）

`scripts/deploy-cloudflare.sh` は、このMacの LaunchAgent
`com.darari.ai-reg-atlas-cf-deploy` から定期実行していた**旧デプロイ方式**。
2026-08-23 に `cf-deploy.yml`（GitHub Actions）へ移行し、plist は `.disabled` に
リネームして停止済み。スクリプトだけリポに残っている。**現在の本番経路ではない。**


## セットアップ

```bash
npm install
npm run dev       # http://localhost:4321/atlas/
npm run build     # dist/ に静的出力
npm run validate  # data/ 全JSONのスキーマ検証
npm test          # 実APIを使わないテスト（品質ゲート・triage分割・Geminiのリトライ/フォールバック・
                  # 鮮度・派生年表・地球儀投影・countries.yaml検証・状態ファイル・差分変化の判定ゲート・
                  # legal_stage による年表の絞り込み・重複レコードの機械チェック・enum の整合・Gemini usage の積算・
                  # source_domains.yaml検証・source_kind の判定と既存データの機械チェック・
                  # regulation_patch自動適用の判定（報道は不適用）・出来事の重複排除のsource_group順・
                  # 類似タイトル判定（titleBigramSimilarity/findSimilarRecord）。183件）
```

### Gemini APIキー（人間がやること）

1. [Google AI Studio](https://aistudio.google.com/) でキー発行
2. ローカル: `.env` を作成（`.env.example` をコピーして値を入れる）
3. GitHub: 自分のターミナルで対話実行する

```bash
gh secret set GEMINI_API_KEY --repo Darari-nu/ai-reg-atlas
```

キーはこの2箇所のみ。コード・Issue・コミットメッセージに書かない。
**漏えい時**: AI Studioで失効 → 再発行 → `gh secret set` → `.env` 更新。

### リポジトリに登録済みの Secrets

| 名前 | 用途 | 使うワークフロー |
|---|---|---|
| `GEMINI_API_KEY` | triage / summarize の要約生成 | `pipeline.yml` |
| `CLOUDFLARE_API_TOKEN` | Cloudflare Pages へのデプロイ | `cf-deploy.yml` |
| `ANTHROPIC_API_KEY`（任意） | 解説記事の生成（Claude）。未登録なら `explain`・`digest` は何もしない。workspace・支出上限・金庫での名前は全プロジェクト共通の台帳 `~/Claudecode/tama/memory/reference_api_keys_ledger.md`「Claude API の割り付け」節が正（ここには書かない） | `pipeline.yml`（`explain`）、`digest.yml` |
| `DISCORD_WEBHOOK_URL`（任意） | 情報源の停止・復旧の Discord 通知。未登録なら通知しないだけ | `pipeline.yml`（`notify discord`）、`digest.yml` |

`CLOUDFLARE_ACCOUNT_ID` は Secret ではなく `cf-deploy.yml` に平文で直書きしてある
（機密ではないが、Secrets を探しても見つからないので迷わないよう明記）。

### キーが未設定でも壊れない

`triage.mjs` / `summarize.mjs` はキー未設定を検知すると安全にスキップし、
`meta.json` の更新だけ行う（scheduled workflow の60日停止対策も兼ねる）。

### Gemini のモデルと待ち時間（Repository Variables で差し替え可）

コードを触らずに、GitHub の Settings → Secrets and variables → Actions → **Variables** で変えられる。
未設定ならコードの既定値が使われる。`-latest` エイリアスは指す先が予告なく変わり、混雑・無料枠が読めないので既定にしない
（2026-09 時点で `gemini-flash-latest` の中身は最新の 3.8-flash で、503 が連日続いていた）。2.5 系は新規キーでは 404（提供終了）。

| 名前 | 既定値 | 意味 |
|---|---|---|
| `GEMINI_MODEL_TRIAGE` | `gemini-3.5-flash-lite` | triage の主モデル |
| `GEMINI_FALLBACK_TRIAGE` | `gemini-3.1-flash-lite,gemini-3.8-flash,gemini-3.5-flash` | 主モデルが混雑・日次枠切れ・404 のとき順に使う（カンマ区切り） |
| `GEMINI_MODEL_SUMMARIZE` | `gemini-3.6-flash` | summarize / bootstrap の主モデル |
| `GEMINI_FALLBACK_SUMMARIZE` | `gemini-3.8-flash,gemini-3.5-flash,gemini-3.5-flash-lite` | 同上のフォールバック |
| `GEMINI_WAIT_BUDGET_SEC` | `600` | 1ステップでバックオフに使ってよい待ち時間の累計。超えたら残りを打ち切る |
| `GEMINI_MAX_ATTEMPTS` | `3` | モデル列を何周するか（1周＝列の全モデルを待たずに1回ずつ試す） |

`TRIAGE_BATCH_SIZE` など収集・選別側の変数は次の表にまとめてある。

失敗時のログは `[gemini] HTTP 429 model=... kind=quota-daily quota=GenerateRequestsPerDay...` の形で出る。
`kind=quota-daily` なら日次無料枠切れ（その日はそのモデルを使わない）、`http-retryable` なら一時的な混雑。

`temperature` は既定(1.0)のままにしている。Gemini 3 系は 1.0 未満だとループや性能低下が起きうると公式ガイドが強く推奨しているため
（出力のぶれは構造化出力・enum・機械ゲートで受け止める設計）。
成功時のログは、選別が `[triage] ... gemini={... "usage":{calls,prompt,output,thoughts}}`、要約が `[summarize] gemini {... "usage":{...}}` の形で出る（要約側は `=` なし）。`calls` は成功した呼び出し回数、
`prompt`/`output`/`thoughts` は `usageMetadata` から積算したトークン数の累計（無料枠の消費見積もり用。HTTPエラーは数えない）。

### パイプラインの環境変数（Repository Variables で差し替え可）

| 名前 | 既定値 | 意味 |
|---|---|---|
| `SUMMARIZE_MAX_PER_RUN` | `8` | summarize が1回の実行で要約する件数の上限（バッチ原則・無料枠保護）。超えた分は `queue.json` に繰り越す |
| `EXPLAINER_MODEL` | `claude-sonnet-5-5` | 解説に使う Claude のモデル。日付接尾辞は付けない |
| `EXPLAINER_MAX_PER_RUN` | `3` | explain が1回で解説する本数の上限 |
| `EXPLAINER_MAX_INPUT_CHARS` | `40000` | Claude に送る出典本文の上限字数（超えたら切ってログに出す） |
| `EXPLAINER_AUTO_PUBLISH` | 未設定（オフ） | `1` のときだけ下書きを経ず最初から `published` にする。既定オフ |
| `LAST_SEEN_MAX_LOOKBACK_DAYS` | `14` | `last_seen.json` の遡り上限日数。状態が古くても `今 − この日数` より前は再収集しない |
| `SEEN_URL_TTL_DAYS` | `30` | `seen_urls.json` に記録した選別結果を覚えておく日数。切れたら忘れてもう一度拾い直す |
| `SCRAPE_HASH_MAX_AGE_DAYS` | `30` | `scrape_hash` ソースで候補化する日付付きリンクの上限鮮度（collect.mjs） |
| `TRIAGE_BATCH_SIZE` | `40` | triage 1リクエストあたりの候補数（出力が 8192 トークンで切れないように） |

**混雑時は「待つ」より「隣のモデル」。** どのモデルが空いているかは時間帯で入れ替わる
（2026-09-19 の実測: 同じ内容を4回ずつ投げて 3.5-flash 0/4・3.8-flash 2/4・3.6-flash 3/4 成功。
数日前のログでは逆に 3.5-flash が救世主だった）。そのため主モデル1本に賭けず、
**列を待たずに1周し、全部が混雑していたときだけバックオフして次の周回に入る**
（`geminiJSON`。周回数は `GEMINI_MAX_ATTEMPTS`、待ち合計は `GEMINI_WAIT_BUDGET_SEC` で頭打ち）。

## 国の追加

1. `config/countries.yaml` に1ブロック追記
2. `npm run bootstrap -- --country=xx` でシードJSONドラフト生成
3. 人間レビュー → PR → マージ。翌日から自動監視に入る

### ソースの増やし方

国ブロック内に次の3種をyamlで追加する。コード側に国別・媒体別の分岐は足さない。

- `official_sources`: 権威ソース。`{ url, type: rss|scrape_hash }`。更新レコードの出典にできる。
- `watch_feeds`: 任意。個別に選んだ報道・専門機関の RSS。`{ url, type: rss }`。許可リスト（`trusted_media`）を通さずに出典になるので、追加は慎重に。
- `news_queries`: Bingニュース検索RSS（`collect.mjs`の`newsRssUrl`）。Bingのリンクは`bing.com/news/apiclick.aspx?...&url=<元記事>`の形で転送されるので、`unwrapBingNewsUrl`で`url`パラメータから元記事のURLを取り出す。取り出した候補は`config/source_domains.yaml`の許可リスト（`trusted_media`）に載っているドメインか、公式ドメイン（政府系TLD・`source_domains.yaml`の`official`・`countries.yaml`の`official_sources`のホスト）でなければ`collect`で落とす（`isTrustedMediaUrl` / `classifySourceKind`）。許可リストに無い報道は出典にできない。落ちた候補の上位ホストは`[collect] dropped_untrusted top hosts: ...`にログが出るので、実在する報道機関なら`config/source_domains.yaml`の`trusted_media`に追記して許可リストを育てる運用にする。

国ブロックには任意で `subregions:`（地域・州レベル）も追記できる。国の下位区分（米国の州・EU加盟国・中国の直轄市など）を地球儀のマーカー表示専用に載せるためのもので、`official_sources` / `watch_feeds` は持たず自動監視の対象にはならない。現在は米国5州（カリフォルニア・コロラド・ニューヨーク・テキサス・ユタ）、EU5カ国（ドイツ・フランス・イタリア・スペイン・オランダ）、中国3市（北京・上海・深圳）、カナダのケベック州を初期データとして収録済みで、いずれも**AIが下書きした人間レビュー前のドラフト**（`config/countries.yaml` 内のコメント参照）。成立日・施行日・所管機関は一次ソースで裏を取るまで確定値として扱わないこと。

`scrape_hash`はページ全体の変化を検知した後、日付付きリンク・見出しを個別候補化する。リンクの日付（URL→タイトル→周辺の順に読む）が `SCRAPE_HASH_MAX_AGE_DAYS`（既定30日）より古いものは候補にしない。構造抽出できない場合は`needs-review`に回し、全文をGeminiへ渡さない。

### 情報源の稼働監視と Discord 通知

`collect` は情報源（`official_sources` / `watch_feeds` / `news_queries` の全部）ごとの成否を `data/state/source_health.json` に記録する。
**失敗**は (a) 取得の例外、(b) `scrape_hash` でページは取れたのに日付付きリンクが0件（`no-dated-links`。ハッシュの変化に関係なく毎回判定する）。RSS が取れて新着0件は成功。

- 失敗した日が **3日（UTC日付、`SOURCE_DOWN_DAYS`）続いたら**「止まった」を1回、止まっていたものが成功したら「復旧した」を1回だけ通知する。同じ日に何度失敗しても1日扱い。毎日は送らない。数えるのは巡回が実際に走った日なので、cron の遅れで UTC の日付をまたいで巡回が1日抜けると、通知は1日遅れることがある
- 止まったときは `needs-review: 情報源が3日続けて読み取れない（<国名 種別 URL>）` の Issue も情報源ごとに1件立てる（旧: `scrape_hash` の抽出0件で即時に立てていた Issue は廃止。月替わりの空ページで誤検知した #17 の原因）
- 通知は `scripts/notify-discord.mjs` が `/tmp/pipeline_notifications.json` を読んで Discord webhook に POST（1回に最大10件・2000字まで）。**Secret `DISCORD_WEBHOOK_URL` が未登録なら何もしない**。送信失敗でもパイプラインは落とさない（その場合「通知済み」の記録は残るので再送はしない。Issue の方で気づける）。URL はログに出さない
- 検証用に `SWEEP_DATE=YYYY-MM-DD` で日付を進めて `DRY_RUN=1 node scripts/collect.mjs` を回せる（状態は `/tmp/dry` に残るので、日付を変えて3回回すと3日目に down が出る）

### DRY_RUN

`DRY_RUN=1`を付けると、`data/`への書き込みは`/tmp/dry/data/`へ退避される。監査用dropログは通常どおり`/tmp/dropped.json`に出る。

```bash
DRY_RUN=1 npm run sweep
DRY_RUN=1 npm run validate
```

## 運用

| 頻度 | 担当 | 作業 |
|---|---|---|
| 日次 | Actions | 巡回→選別→要約→検証→commit→Cloudflareへデプロイ（全自動） |
| 週次 | 人間 | `diff-change` / `needs-review` Issueの確認、要約品質の抜き取り、年表の○（未確認の派生イベント）で●へ昇格させたいものがないか |
| 月次 | 人間 | ソース死活確認（`[collect] skip` が続くソース）、Gemini枠消費確認、`data/state/` の肥大チェック、国追加検討 |

## 仕様書からの意図的な簡略点（Phase 1）

- 地球儀のクリックは、cobeにヒットテストが無いため canvas の上に重ねたHTMLリンク（`<a>`）で実現している。座標変換（緯度経度→画面座標、回転量からの逆算）は `src/lib/globeProjection.mjs` の純関数。Tabキーで国のリンクを辿ると、その国が正面に回る（`Globe.tsx` の `focusin` ハンドラ）。
  **cobe 0.6.5 には、`onRender` で `markers` を差し替えるとマーカー数のuniformに `length*2` ではなく `length` がそのまま入るバグがあり、後半のマーカーが描画されなくなる**（初期化時の描画は正しい）。`Globe.tsx` では `size: 0` のダミーマーカーを本数ぶん追加してuniformの辻褄を合わせて回避している（同ファイルの `buildMarkers` / `DUMMY_MARKER` のコメント参照）。
- `/updates/` の検索はReactアイランドでなく素のJS（サーバーレンダリングしたカードをdata属性でフィルタ。表示は同等）
- 比較表のセル分類はシードデータから人手導出した初期値（自動再計算はPhase 3）
- `design/sample.html`（承認済みモック）は未受領のため未同梱。受領後に追加する

## データの注意

`data/` のシード（35カ国・地域の規制サマリー）はAIが下書きした**人間レビュー前のドラフト**を含む。
誤りを見つけたらPRかIssueで指摘してほしい。出典のない記述は受け付けない。

更新レコードには `discovered_at`（サイトが発見した日。`summarize.mjs` がレコード生成時に `buildUpdateRecord` 経由で付与）を持つものがある。無い旧レコードはトップのNEW欄や鮮度計算で `date`（公表日）を代用する（`src/lib/freshness.mjs` の `discoveryDate`）。年表（`/timeline` や国別ページ）に○で出る「派生イベント」は、更新レコードから機械的に生成した**更新フィード由来・人間による確認前の自動検知**であり、`axes.timeline` に人手で載せた種データ（seed）とは扱いが異なる（`src/lib/derivedTimeline.mjs`）。

更新レコードは `legal_stage`（法的段階。要約AIが本文から判定し `scripts/summarize.mjs` が付与）を持つ。値は次の7つ: `in_force`（施行済み・適用開始）、`enacted`（議会で可決・公布済み。未施行を含む）、`final_guidance`（草案・意見募集でない確定版の公式指針・ガイドライン・標準、閣議決定された国家計画・戦略）、`bill`（法案・法改正案の提出・審議・委員会可決・一院可決、行政府の立法提案）、`draft_or_consultation`（指針や法案の草案公表、意見募集の開始）、`announcement`（方針表明・首脳の発言・記者会見・議会答弁・会議の開催・事件の公表・提言や要請・書簡）、`other`（特定企業への処分・勧告・執行命令、統計・報告書、協定・MOU・署名、任命、事業の開始、非公式な解説）。年表の○（派生イベント）は、このうち**法令の節目にあたる5段階**（施行=in_force・成立=enacted・確定指針=final_guidance・法案=bill・草案/意見募集=draft_or_consultation）のレコードからだけ作る（`announcement`・`other`・legal_stage 無しは年表に出さない。`src/lib/derivedTimeline.mjs` の `TIMELINE_LEGAL_STAGES`）。更新一覧（`/updates/`）は legal_stage に関わらず全レコードを今までどおり出す（役割分担: 年表＝法令の節目、更新一覧＝ニュース全部）。

同じ出典URLかつ同じ公表日のレコードが既にある場合、summarize は新規登録をせずに `duplicate-existing-url` として drop する（`scripts/lib/pipeline.mjs` の `isDuplicateRecord`）。同じURLでも公表日が違えば別の出来事として扱う（EUの政策ハブページのように1つのURLから複数の出来事が出るため）。

差分変化（`impact.diff_changed`）は「法的な変化があり、かつEUとの差分一覧（`diff_vs_eu`）の項目が実際に動く」ときだけ true にする。法案の提出・審議、草案・意見募集、方針表明・会見・会議、事件の公表だけでは true にしない（「EUと違う話だ」は理由にならない）。要約AIの判定はそのままレコードに書かず、`scripts/lib/pipeline.mjs` の機械ゲート `decideDiffChanged`（legal_stage が in_force/enacted/final_guidance のいずれか、かつ diff_items が1件以上）を通した値を使う。

### サイト側の変更

国別ページの「この国の最近の更新」節、トップの「今週の動き」帯、鮮度表示（地球儀の点の大きさ・色、ステータスバーの経過日数）は、いずれも規制サマリーの `last_changed` ではなく更新レコード（発見日基準）を根拠にするよう切り替えた。

## 改訂履歴

構成を変えたら**必ずここに1行足す**。README とワークフローの実物がズレると、
後から見た人間もAIも本番経路を読み違える（2026-09-03 に実際に起きた）。

| 日付 | 変更 |
|---|---|
| 2026-06-12 | リポジトリ開設。GitHub Pages 単独で公開開始 |
| 2026-08-23 | darari-nu.com/atlas（Cloudflare Pages）を追加。当初は Mac の LaunchAgent + `scripts/deploy-cloudflare.sh` で運用 |
| 2026-08-23 | デプロイを `cf-deploy.yml`（GitHub Actions）へ移行。LaunchAgent は停止 |
| 2026-09-03 | README を実物に合わせて全面更新（Cloudflare 経路が未記載のままだった）。`ci.yml` とワークフロー対応表を追記、「6カ国」→「13カ国・地域」を訂正。この改訂履歴を新設 |
| 2026-09-04 | GitHub Pages を止めるか検討し、**止めない**と決定。のちに 2026-09-19 で覆した |
| 2026-09-13 | Gemini 障害対策。既定モデルを `-latest` から固定名へ（予備モデルへの自動切替つき）、429/503 のエラー本文をログに出す、待ち時間に累計上限、triage を40件ずつ分割、RSS の相対リンクを絶対化、`pipeline.yml` に `timeout-minutes: 90`、`ci.yml` で `npm test` を実行 |
| 2026-09-13 | summarize の記事取得にも r.jina.ai 中継を追加（cac.gov.cn が Actions から取れず全滅していた）。scrape_hash の一覧リンクは日付を読み、30日より古いものを collect で落とす。Issue 起票ステップが `hashFiles('/tmp/...')` で常にスキップされていたのを修正し、同名の開いた Issue は重ねて立てない。ラベル `needs-review` / `diff-change` を作成 |
| 2026-09-19 | **GitHub Pages 併載を終了し公開ページを1つに**（理由はデプロイ節）。ロボットの名乗り先と astro の既定値を本番URLへ移し、pipeline.yml から Pages デプロイと関連権限を削除 |
| 2026-09-19 | Geminiのモデル列に 3.8-flash を追加し、リトライを「待つ前に全モデルを1周」方式へ変更（混雑モデルは1分待っても混雑、空きモデルは即答のため。9/16・9/18 は主モデルの503で157〜204秒待っていた） |
| 2026-09-22 | 更新レコードの見出しを日本語に統一。要約プロンプトに title の言語と書き方（「主体（略称）、何をした」）の指示が無く、英語の一次ソースだと英語の見出しがサイトに出ていた（2026-09-21-eu-001）。プロンプト・スキーマに明記し、それでも日本語でなければ `summary.what` に差し替える安全装置（`ensureJapaneseTitle`）を追加。該当1件の見出しを手で日本語化 |
| 2026-09-22 | 定期実行の cron を `0 21` から `23 21`（＋昼に取りこぼし拾いの `23 4`）へ変更し、当日巡回済みならスキップする `guard` ジョブを追加。毎時0分は混雑で106〜165分遅れており、9/21・9/22 は実行が消えていた |
| 2026-09-19 | `data/state/`（last_seen・seen_urls・queue）に日次状態を持ち越し、既知URLの再triageと要約のあふれを解消（`data/.cache/` は不使用に）。地球儀に地域・州レベルのマーカーとHTMLオーバーレイのクリック遷移を追加（cobe 0.6.5のマーカー差し替えバグを回避）。国別ページ・トップ・鮮度表示を更新レコード（discovered_at）基準に統一し、派生年表（更新フィード由来の未確認イベント）を年表に合流 |
| 2026-09-24 | 差分変化（`diff_changed`）の誤判定を修正。要約プロンプトに対象国の現行 diff_vs_eu を渡し、`legal_stage`（法的段階）と `diff_items`（変化した差分項目）をモデルに出させ、機械ゲート `decideDiffChanged`（`scripts/lib/pipeline.mjs`）で両方揃ったときだけ true にする。既存12件のうち法的な変化が無かった10件を false に付け直した |
| 2026-09-25 | 年表を「法令の節目」だけにした。更新レコードに `legal_stage`（7値）を保存し、年表の派生イベント（○）は施行・成立・確定指針・法案・草案/意見募集の5段階のレコードからだけ作る（`src/lib/derivedTimeline.mjs` の `TIMELINE_LEGAL_STAGES`）。更新一覧は今までどおり全件表示。既存42件（重複2件を削除した残り）に legal_stage を付与。今後の重複防止に、同じ出典URL・同じ公表日のレコードが既にあれば書かない機械チェック（`isDuplicateRecord`）を summarize に追加 |
| 2026-09-25 | `/claude-api prompt-audit` の指摘を反映。temperature 0.2 を外し既定(1.0)へ（Gemini 3 系への公式ガイド推奨）、Gemini のトークン消費を `usage`（calls/prompt/output/thoughts）としてログに記録、triage の「関係あり」判定を要約側と同じ基準（AI固有の規定を含む場合だけ true）に統一、summarize の `regulation_patch.status` を「対象国の主たるAI規制そのものの段階変化」に限定（Issue #13 の誤提案対策）、bootstrap の下書きプロンプトをスキーマが返す3項目（regulation_name/status/approach）だけの指示に整理。取り下げ: triage に `thinkingLevel: 'low'` を付ける案は、実APIで確認したところ flash-lite 系はもともと思考0で、3.1-flash-lite はむしろ low 指定で思考が増えた（0→124）ため見送り |
| 2026-09-25 | 選別の取りこぼし対策（Fable監査の追い作業2点）。(A) triage の「関係あり」基準に一文追加: ディープフェイク・AI生成物・自動化された意思決定の規定は、刑法・選挙法・消費者法などの中にあってもAI固有の規定として true。(B) 公式ソース（`official_sources`）の候補で `relevant=false` になったものだけ、同じ実行の中でもう一度選別にかけ、どちらかで `relevant=true` なら残す「セカンドルック」を追加（`irrelevantItems` / `needsSecondLook` / `SECOND_LOOK_GROUPS`、`scripts/lib/pipeline.mjs`）。temperature を既定(1.0)に戻したことで1回ごとの判定が揺れ、RSSの記事は last_seen の仕組みで一度しか候補に出ないため、一次情報だけは1回の揺れで取りこぼさないようにした。取り下げ: 当初案の「公式ソースは seen_urls に記憶しない」は採らなかった。RSSは `pub <= last_seen` の記事を二度と候補にしない（`collect.mjs` の `collectRss`）ので、記憶しなくても再挑戦の機会が来ない（効くのは scrape_hash の一覧が変わって同じリンクが再抽出される場合だけ） |
| 2026-09-26 | オーナー裁定で出典の原則を「一次ソースだけ」から「一次ソース＋許可リストにある信頼できる報道」へ広げた。Google ニュース検索（`news_queries`）を Bing ニュースRSSへ置き換え、転送URL（`bing.com/news/apiclick.aspx?...&url=<元記事>`）を`unwrapBingNewsUrl`で元記事URLに展開。許可リスト（`trusted_media`）と公式ドメイン（`official`）は新設の`config/source_domains.yaml`の1箇所で管理し、`isTrustedMediaUrl`/`classifySourceKind`で候補を絞る（`collect.mjs`、ログ`[collect] news kept=N dropped_untrusted=M`）。更新レコードに出典の種別`source_kind`（`official`|`media`）を追加し、報道由来のときサイトに「報道」バッジを出す。報道由来の`diff-change` Issueには「公式発表で確認すること」の一文を追記。既存42件（official 38・media 4: `artificialintelligenceact.eu` 2件・`dataprivacybr.org` 2件）に`source_kind`を機械的に付け直した。**Fable監査の指摘を反映**（同日追加コミット）: 報道由来のレコードは`regulation_patch`を自動適用せず`needs-review` Issueに回すよう変更（`shouldAutoApplyPatch`）。`OFFICIAL_TLD_RE`の`gov`系ccTLDを`gov`単独と`gov.(uk\|in\|br\|au\|sg\|cn\|tw\|kh\|hk\|nz\|ie)`に限定し（`gov.ai`等の誤判定を修正）、`source_domains.yaml`の`official`に`ico.org.uk`等10件を追加（既存42件の判定は不変と確認済み）。同じ出来事の二重登録対策として`dedupeByEvent`と`sortForSummarize`の同順位判定にsource_group順を追加し、報道由来のレコードには書き込み直前に類似タイトル判定（`titleBigramSimilarity`/`findSimilarRecord`）を追加した。類似判定のしきい値は実測で0.2（重複3組0.24〜0.27、別の出来事14組は最大0.18）、選別（`triage.mjs`）で同一出来事に同じ`canonical_event`を付けさせるようプロンプトを1文追記した |
| 2026-09-26 | 報道(media)候補の選別基準を厳格化。triageの候補ペイロードに`source_kind`（official\|media、`classifySourceKind`で機械判定・`buildTriagePayload`、`scripts/lib/pipeline.mjs`）を載せ、プロンプトに「mediaは対象国自身の政府・議会・規制当局・裁判所が主体の法規制の動きに限る（論説・寄稿・解説・インタビュー・提言・政治家や首脳の発言/姿勢表明・国際会議での主張だけは false）」を追加。countryの定義文を「その規制・決定を行う国・地域。記事で言及されるだけの国、country_hintの国ではない」と明確化した。誤登録1件（トランプ発言が`cn`に登録されていた`2026-09-24-cn-001`）を削除し、出典URLを`seen_urls`に`triage-irrelevant`として記憶した。source_kind は出典URLのホストで決まるので、watch_feeds のうち政府系でない媒体（artificialintelligenceact.eu・dataprivacybr.org・medianama 等）の記事にも同じ厳格基準がかかる |
| 2026-10-04 | 情報源の稼働監視と Discord 通知を追加（`source_health.json`・`sourceHealth.mjs`・`notify-discord.mjs`）。失敗が3日続いたら通知＋`needs-review` Issue、復旧したら通知。`scrape_hash` の抽出0件の即時 Issue は廃止し、毎回抽出して稼働判定に使う（候補化の条件は従来どおり）。`collect` に検証用 `SWEEP_DATE` を追加 |
| 2026-10-07 | 稼働監視の初回通知で、9月から1件も取れていなかった情報源3本（韓国 MSIT RSS bbsSeqNo=84・インド medianama の watch_feeds 2本）を `countries.yaml` から外した。medianama.com は `trusted_media` にあるので Bing ニュース経由の記事は引き続き出典にできる |
| 2026-10-07 | シンガポール IMDA 報道発表一覧（scrape_hash）を読めるようにした。GitHub Actions からの取得は 200 でも本文が script だけで、一覧のハッシュが 8/6 から空文字列のSHA256のまま、中継（jina）へのフォールバックも例外時しか働かなかった。(1) 直接取得が成功しても `stripHtml` 後に本文が空なら、r.jina.ai を HTML 形式（`X-Return-Format: html`）で取り直す（ログ `via jina proxy (empty body, html)`。markdown 形式は aria-label だけの空アンカーが落ちるため使わない。既存の「例外時に markdown 形式で中継」は不変）。(2) `countries.yaml` の scrape_hash に任意の `context_window`（既定400）を追加し、IMDA だけ 800（日付 div がアンカーの約470字後ろにあるため）。抽出関数は単体テストのため `scripts/lib/scrape.mjs` に移した（`test/scrape.test.mjs`）。他の情報源の抽出結果は不変（全情報源の DRY_RUN で変更前後を比較）。初回はハッシュが「変化した」扱いで直近30日の記事が候補に出る |
| 2026-10-09 | 解説記事（Claude API）を追加。`explain.mjs`＋`lib/explainer.mjs`＋`explainer-publish.mjs`、`schema/explainer.schema.json`、`/explain/<id>/` ページ、更新カードの「解説を読む」リンク、`pipeline.yml` の `explain` ステップ（`continue-on-error`、キー無しなら何もしない）。下書き運用で開始（公開は `explainer-publish.mjs`）。`summarize.mjs` の本文取得を `lib/fetchArticle.mjs` に出した（挙動は不変）。依存に `@anthropic-ai/sdk`・`zod` を追加。実 API での品質・費用・キャッシュ効果は未確認（キー発行後） |
| 2026-10-31 | 21カ国を一度に追加（35カ国・地域に）: タイ・インドネシア・マレーシア・フィリピン・UAE・サウジアラビア・トルコ・メキシコ・ペルー・カザフスタン・スイス・イスラエル・チリ・コロンビア・アルゼンチン・ニュージーランド・南アフリカ・ナイジェリア・エジプト・ケニア・ロシア。下調べは Claude API（Opus 5.5・Web 検索つき、手元の読み取り専用ツール api-worker）で1国ずつ行い、`data/regulations/<cc>.json`・`countries.yaml` のブロック・`source_domains.yaml`（政府系 TLD 規則に無い公式ドメインと各国の主要報道）・比較表の行を作った。**どれも人の確認前のドラフト**で、割れている点・未確認の点は各国ブロックのコメントに残した。中心になる法律が施行済みなのはペルー・カザフスタン・ロシアで、ほかは法案・戦略・指針の段階。情報源は Mac から1本ずつ取得を試し、403・404・タイムアウト・中身なしの10本はコメントにして外した（タイ・ケニアなどは公式の監視先が今は無く `official_sources: []`。報道検索だけで拾う）。GitHub Actions 上での取得は未実測 |
| 2026-10-09 | ベトナムを追加（14カ国目）。`countries.yaml` に vn（MOST デジタル変革ニュースと官報 MOST 分の scrape_hash 2本、VnExpress 英語RSS、Bing ニュース検索2語）、`source_domains.yaml` に .gov.vn 系3ドメイン（chinhphu.vn・baochinhphu.vn・mst.gov.vn）と英語版のある主要紙5社を追加。政府英語ニュース（en.baochinhphu.vn）の scrape_hash は米国式 mm/dd/yyyy を dd/mm と誤読して全件が古い扱いになるため入れていない（`date_order` オプションを足してから戻す）。`data/regulations/vn.json` は人工知能法 No.134/2025/QH15 と政令142/2026/ND-CP を、政府英語ニュース掲載の法本文英訳・法律事務所の記事で確認した範囲だけで書いた**人の確認前のドラフト**（制裁金額・首相の高リスク一覧・処罰政令は未確認）。比較表に vn の行を追加 |
| 2026-10-10 | 解説記事の初回3本（Sonnet 5.5・1本約$0.027）を darari が確認して公開し、以後は自動公開に切り替えた（リポジトリ変数 `EXPLAINER_AUTO_PUBLISH=1`。下書き運用に戻すときはこの変数を消す）。解説がある更新カードに「解説あり」の印を追加 |
| 2026-10-10 | **「これからの期限」（施行日カウントダウン）を追加**（公開前に darari の確認待ち）。仕様: (1) `data/deadlines.json` は**人が出典を開いて確認した期限だけ**を手で育てる一覧（日付・対象・「やること（解釈）」・出典URL・確認日。`schema/deadlines.schema.json` と `validate.mjs` で検査）。(2) 加えて、更新レコードのうち**意見募集・案の段階**（`legal_stage` が `draft_or_consultation`、または `change_type` が `guideline_draft`）の `deadline_date`（意見募集の締切）が今日以降のものだけを**自動**で拾い（`effective_date` は拾わない）、「更新から自動」の印と `summary.when_impact` の1行を付ける（やることは付けない）。確定した法令の日付は自動で拾わず、人が確認して curated に入れる。(3) 同じ**国＋日付**は curated を優先して1件にする（出典URLが違っても）。(4) 「今日」は Asia/Tokyo の日付（`todayJst`）。当日の期限は「今日まで」と表示して残し、翌日から消える。残り日数はビルド時に計算するので毎日の再ビルドで更新される。(5) トップは**人が確認した期限だけ**を日付順に3件（`NEXT`「次の期限」）。年表ページ先頭に全件（`DeadlineList.astro`）。90日以内の金の罫線の強調は人が確認した期限だけ。ロジックは `src/lib/upcomingDeadlines.mjs`、`getUpcomingDeadlines`。確認できなかった候補は入れない運用 |
| 2026-10-11 | **週1ダイジェスト原稿を追加**（公開前に darari の確認待ち）。`scripts/digest.mjs`＋`lib/digest.mjs`、`.github/workflows/digest.yml`（日曜 22:30 UTC）、`data/digests/YYYY-Www.md`、`validate.mjs` に原稿の検査、この Mac 用の `scripts/local/digest-intake.sh` と launchd 雛形（未インストール）。先週分の更新から「今週の変化3つ」の原稿を Claude（Sonnet 5.5）で作り、kiji-intake の形で HP の `65_外部原稿/` に置くだけ。実 API での品質・費用は未確認 |
| 2026-10-11 | **EU AI法 徹底解説ページ `/eu-ai-act/` を追加**（公開前に Fable の事実確認と darari の確認待ち）。中身は `data/guides/eu-ai-act.json`（条文 EUR-Lex の規則 (EU) 2024/1689・改正規則 (EU) 2026/1744 と欧州委員会の公式ページで確認した文だけ。自動生成しない）、`schema/guide.schema.json` と `validate.mjs` の検査（出典が EUR-Lex・欧州委員会のドメインだけか、章 id、表の列数）。日程表は `deadlines.json` の EU 分を流用。Header・スマホのタブバー（5列に）・`/country/eu/` から導線。あわせて `data/regulations/eu.json` を改正後の内容（新しい禁止・機械のセクションB移動・SMC・AI Office の権限など）に更新 |
| 2026-10-11 | **EU AI法ガイドを本体＋子ページに分割し、`/eu-ai-act/high-risk/`（高リスクAIの書類と手続き 実務ガイド）を追加**（本体と一緒に公開予定・darari 確認待ち）。データは `data/guides/eu-ai-act-high-risk.json`（`parent: eu-ai-act`、具体例は `example` ブロックで「架空の例」と明示）。描画を `GuideArticle`／`GuideBlock` コンポーネントと `src/lib/guideView.ts` に共通化し、本体は `src/pages/eu-ai-act/index.astro` へ移動（URL 不変）。`guide.schema.json` に `parent`・`summary_title`・`children`・`example`・`flow` を追加、`validate.mjs` に親ガイドの実在と流れの出典の検査。本体の6章（高リスクAI）などを要点にまとめ、子ページへの入口を付けた |
| 2026-10-11 | EU AI法ガイドに図解5枚（立場・高リスク判定・4区分・日程の時間軸・提供者の手続き）を追加。`src/components/diagrams/` と guide の `diagram` ブロック（id は schema で列挙）。日程の日付は `src/lib/euTimeline.mjs` が guide と deadlines.json から読み、`test/euTimeline.test.mjs` が改正前の旧期限との一致を検査する |
| 2026-10-24 | 台湾の更新レコード（2026-10-22-tw-001）の見出し・要約・詳細が繁体字中国語のままサイトに出た。`hasJapanese` が漢字だけで通していたのが原因。(1) `hasJapanese` を「かな必須（10字未満の漢字だけの短い表記は可）」に変更。(2) `findNonJapaneseFields` を新設し、summarize が title・summary.what・detail・so_what に日本語でない欄を見つけたら（summary.who / when_impact は固有名詞・日付だけでかな無しが普通なので見ない）1回だけ言い直させ、それでも日本語でなければ `not-japanese` で落とす（公開しない。seen には記録するが `SKIP_VERDICTS` には入れないので、再候補になれば翌日また試す）。(3) 要約プロンプトとスキーマに「全欄日本語」を明記 |
| 2026-11-18 | **週報ページ `/digest/` を追加**。`data/digests/*.md` を各週のページにし、図解3つ（動いた国の地図・変化3つのカード・8週の件数）をビルド時の SVG で描く。陸地のデータに `world-atlas`・`topojson-client` を追加（ビルド時だけ使う）。PC・スマホのヘッダーとトップから導線 |
| 2026-12-26 | 文字化けした本文から誤った見出しを出した件を修正。総務省の発表（2026-12-15-jp-001）は Shift_JIS で、`fetchArticle.mjs` が UTF-8 と決めつけて読んでいた。(1) `collect.mjs` の文字コード判定を `lib/decodeHtml.mjs` に移し、summarize と explain の本文取得でも使う。(2) `looksGarbled`（読めない文字が10個以上かつ1%以上）を追加。summarize は `garbled-text` で落として次の回に取り直し、explain はその出典を使わない。(3) 該当の更新・解説・週報 W51 を総務省の表記に合わせて書き直した。(4) About の「週次レビューを経て公開」を実際の運用に合わせ、対象の国・地域を `countries.yaml` から自動で出すようにした |
| 2026-12-26 | 全ページのフッターの「人間による週次レビュー運用」「公開前に人が確認」を、About と同じく実際の運用（自動で生成・公開、公開前の人の確認なし）に合わせた |
| 2026-12-30 | 日本の内容を3か所直した（darari が文を見て承認）。(1) 期限の一覧に、選挙でAIを使って作った画像・動画の表示義務（改正公職選挙法 第142条の5、2027-03-01）を追加。(2) `jp.json` の表示義務の要約・詳細・差分の注記を、選挙の義務に合わせた。(3) 2026-11-27-jp-001 の更新・解説・週報 W48 で、義務の対象を「高性能AIを開発する企業」から「高性能AIを使ったサービスを提供する会社」に訂正し、立入検査を「規定の要否を検討」に直した（内閣府のWG資料を出典に追加） |

## ライセンス

- コード: MIT（`LICENSE`）
- `data/` 配下: CC BY 4.0（出典明記で再利用可）

## 免責

本サイト・本リポジトリはAIによる自動要約を含む情報提供であり、法的助言ではありません。
実務判断は必ず一次ソースと専門家の確認を経てください。
