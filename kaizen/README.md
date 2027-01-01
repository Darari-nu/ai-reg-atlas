# darari-nu.com/kaizen/ の週1の自動更新

毎週月曜（日本時間 2:23 に予約。GitHub の混みぐあいで、実際は朝から昼すぎになることがある）に `.github/workflows/kaizen-weekly.yml` が動きます。

1. ニュース検索で会社の生成AIの記事を集める（`sources.yaml` にあるサイトだけ）
2. AIが読む → 数字・会社名・日付・引用が記事にあるかを機械で調べる → 別のAIの回が見直す
3. 通った事例を `data/cases.json` に足し、「今週の話」を1つ選んで書く。同じ検査を通ったものだけのせる
4. ページを `public/` に作る → `cf-deploy.yml` が公開する → Discord に知らせる

通らないものはのせず、理由を `data/log.md` に残します。途中で落ちたときは何も公開せず、ページは前の週のままです。
ルールの文は `rules.json`（公式の資料で確かめたカード）、月の小物は `props.json`（先に描いた絵）から選ぶだけで、毎週は作りません。

## 止める・戻す
- 止める：`config.json` の `auto` を `false` にする
- 今週の話を取り下げる：`node kaizen/scripts/undo.mjs week 2027-01-04`（週の月曜の日付）
- 事例を取り下げる：`node kaizen/scripts/undo.mjs case <記事のURL>`
- どれも main に入れると公開ページに出る

## 費用
1回の上限は `config.json` の `maxUsd`。実際の額は `data/state/runs.json` に残ります。
ページの文やデザインは `site/build/` を直し、`node --input-type=module -e "import {build} from './kaizen/scripts/lib/site.mjs';build('kaizen')"` で作り直します。
