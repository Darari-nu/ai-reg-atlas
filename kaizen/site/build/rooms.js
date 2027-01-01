{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// k: act=実績 trial=実証 est=試算・見込み none=数字なし / m: 3=版まで 2=会社・系統まで 1=非公開
const K={act:['実績','実際の業務で出た数字'],trial:['実証','実験や試験運用での数字'],est:['試算・見込み','計算やアンケートからの推計'],none:['効果の数字なし','取り組みの中身だけ公開']};
const M={3:'版まで公開',2:'会社・系統まで',1:'非公開'};
const G=['設計・研究開発','品質・安全','設備保全・現場','調達・受注・顧客対応','全社で使う'];
const C=[
{y:'2024-11',d:'2024年11月',g:0,s:'jp',f:'🇯🇵',n:'トヨタ自動車（O-Beya）',w:'エンジン・駆動系の開発で、9分野のベテランの知見に答えるAIエージェント群。設計報告書、法規、手書き文書を参照する。',a:'Azure OpenAI Service（モデル名は非公開）',m:2,z:'技術者 約800人が利用可能、月に数百回',k:'none',e:'効果の数字は公表なし',u:'https://news.microsoft.com/ja-jp/features/241120-toyota-is-deploying-ai-agents-to-harness-the-collective-wisdom-of-engineers-and-innovate-faster/'},
{y:'2025-09',d:'2025年（技報 9号）',g:0,s:'jp',f:'🇯🇵',n:'三菱電機（Metriever）',w:'社内の技術文書を検索し、その中身をもとに回答を作る社内ツール。コンタクトセンターの回答づくりにも使う。',a:'非公開',m:1,z:'全社への展開を進めている',k:'none',e:'効果の数字は公表なし',u:'https://www.giho.mitsubishielectric.co.jp/giho/pdf/2025/2509106.pdf'},
{y:'2023-09',d:'2023年9月',g:0,s:'jp',f:'🇯🇵',n:'三井化学',w:'特許・ニュース・SNSから、自社製品の新しい使い道を探す。専門用語の辞書づくりと用途の抜き出しにGPTを使用。',a:'Azure OpenAI の GPT（版は非公開）＋ IBM Watson',m:2,z:'4か月の実証',k:'trial',e:'新しい用途の発見数が約2倍、辞書の作成数が約10倍',u:'https://jp.mitsuichemicals.com/content/dam/mitsuichemicals/sites/mci/documents/release/2023/230913.pdf'},
{y:'2024-12a',d:'2024年12月',g:0,s:'jp',f:'🇯🇵',n:'旭化成',w:'大量の文献から材料の使い道の候補を6,000件以上出し、生成AIで絞り込む。',a:'非公開',m:1,z:'材料の新規用途探索',k:'act',e:'候補を選ぶ時間が従来の約40%に短縮',u:'https://www.asahi-kasei.com/jp/news/2024/ze241209.html'},
{y:'2025-06',d:'2025年6月',g:1,s:'jp',f:'🇯🇵',n:'日立製作所 大みか事業所',w:'故障の問い合わせに、似た過去事例の検索・分析・最初の報告書の下書きをAIエージェントが手伝う。',a:'非公開',m:1,z:'鉄道分野で実証（2024年10月〜2025年3月）',k:'trial',e:'情報を探す時間が約9割減、分析と報告書づくりが8割以上減',u:'https://www.hitachi.com/content/dam/hitachi/global/ja_jp/press/articles/2025/06/0626/0626.pdf'},
{y:'2025-03a',d:'2025年3月',g:1,s:'jp',f:'🇯🇵',n:'中外製薬',w:'薬の安全性に関する40点以上の手順書を、生成AIで検索できるようにした。',a:'Google Cloud の Gemini（版は非公開）、Vertex AI Search',m:2,z:'社内AIアシスタントは全従業員 約7,600人が対象',k:'none',e:'効果の数字は公表なし',u:'https://cloud.google.com/blog/ja/topics/customers/chugai-pharm-generating-ai-to-drive-operational-efficiency-and-value-creation'},
{y:'2024-11b',d:'2024年11月',g:1,s:'jp',f:'🇯🇵',n:'日立製作所（危険の洗い出しの審査）',w:'現場が書いたリスクアセスメント（作業の危険を洗い出す書類）を生成AIが点検し、改善案を返す。',a:'非公開',m:1,z:'社内で実証し、社外にも提供',k:'trial',e:'不適切な記述を約9割の精度で指摘',u:'https://www.hitachi.com/content/dam/hitachi/global/ja_jp/press/articles/2024/11/1101/1101.pdf'},
{y:'2026-07',d:'2026年7月（取材記事）',g:1,s:'jp',f:'🇯🇵',n:'住友化学',w:'社内問い合わせの最初の聞き取りをAIエージェントに。化学物質の法規や過去の事故を調べるエージェントも開発中。最後の判断は人がする。',a:'社内サービス ChatSCC（モデル名は非公開）',m:1,z:'全従業員 約6,500人',k:'none',e:'効果の数字は公表なし',u:'https://aismiley.co.jp/ai_news/sumitomo-chem-ai-interview/'},
{y:'2025-04b',d:'2025年4月',g:2,s:'jp',f:'🇯🇵',n:'ダイキン工業 × 日立製作所',w:'設備の故障の原因と対策をAIエージェントが示す。設備の図面と保全の記録を組み合わせて使う。',a:'非公開',m:1,z:'堺製作所 臨海工場で試験運用',k:'trial',e:'10秒以内に90%以上の精度で回答（5種類の設備×5件を熟練者2名が評価）',u:'https://www.hitachi.com/ja-jp/press/articles/2025/04/0422/'},
{y:'2024-09b',d:'2024年9月',g:2,s:'jp',f:'🇯🇵',n:'日立パワーソリューションズ',w:'保守マニュアルや指示書を検索し、報告書づくりを手伝う「Power AI Ground」。',a:'Amazon Bedrock（Claudeに合わせて設計、版は非公開）、Amazon Kendra',m:2,z:'報告書づくりに絞って検証',k:'trial',e:'回答の精度が40%から90%に向上',u:'https://aws.amazon.com/jp/blogs/news/hitachi-power-solutions-genai'},
{y:'2026-09',d:'2026年9月（講演の記事）',g:2,s:'jp',f:'🇯🇵',n:'旭鉄工',w:'設備の稼働データをAIが毎朝分析して報告を下書き。「AI製造部長」など役割を分けたAIが、点検や見直しを促す。',a:'出典の記事に記載なし',m:1,z:'記載なし',k:'act',x:1,e:'労働生産性41%向上（トヨタ生産方式とデジタル化を合わせた全体の成果）',u:'https://news.mynavi.jp/techplus/article/20260925-4971368/'},
{y:'2026-03c',d:'2026年3月（JEITA資料）',g:2,s:'sme',f:'🇯🇵',n:'樋口製作所',w:'熟練者のノウハウを伝える「Hawk AI」と、過去のトラブルから注意点を助言する「Lai-ser」。図面などを外に出さないよう社内で動かすAIも使う。',a:'主に ChatGPT（版は非公開）＋社内で動かすローカルLLM',m:2,z:'従業員292人',k:'act',x:1,e:'一人当たり生産性が25%超アップ（デジタル化全体の成果）',u:'https://home.jeita.or.jp/it/file/jirei0316.pdf'},
{y:'2026-03b',d:'2026年3月（JEITA資料）',g:2,s:'sme',f:'🇯🇵',n:'岡田研磨',w:'役員の一人がChatGPTでコードを書いてみたのが始まり。社内アプリを約20種類以上そろえ、作業手順書はAIが採点する。',a:'ChatGPT など（版は非公開）＋ AppSheet',m:2,z:'従業員85人',k:'act',e:'データ化の時間が約90%減、手順書が5か月で240個に',u:'https://home.jeita.or.jp/it/file/jirei0316.pdf'},
{y:'2024-06',d:'2024年度（県の共同研究）',g:1,s:'sme',f:'🇯🇵',n:'WELCON',w:'過去の不適合の分析、似た案件の検索、社内規程への質問、請求書の読み取りを、社内で動かすAIで検証。',a:'Llama-3-ELYZA-JP-8B',m:3,z:'従業員61人',k:'trial',e:'社内規程への質問で正答率90%以上（母数の記載なし）',u:'https://www.pref.niigata.lg.jp/uploaded/attachment/456922.pdf'},
{y:'2026-11',d:'2026年11月',g:3,s:'jp',f:'🇯🇵',n:'日立製作所（調達AI）',w:'資材調達の納期管理などを、複数のAIエージェントが分担する。社外向けにも提供。',a:'非公開',m:1,z:'自社で先に使ってから商品化',k:'est',e:'納期管理の作業時間を最大65%減（試算）',u:'https://it.impress.co.jp/articles/-/29981'},
{y:'2026-03a',d:'2026年3月（JEITA資料）',g:3,s:'sme',f:'🇯🇵',n:'フライスター',w:'パン粉などの食品メーカー。FAXで届く注文の手入力をAIエージェントに任せ、つなげない基幹システムにはRPAで入力する。',a:'受注AIエージェント Knowfa（モデル名は非公開）',m:1,z:'従業員166人（2024年4月）',k:'act',e:'月約15,000件の受注のうち、約5,500件の入力をAIに置き換え',u:'https://home.jeita.or.jp/it/file/jirei0316.pdf'},
{y:'2025-07b',d:'2025年7月',g:3,s:'jp',f:'🇯🇵',n:'トヨタ自動車（社内文書の検索基盤）',w:'技術的な問い合わせの調べものをAI検索で手伝う。20以上のプロジェクトで共通の仕組みを使う。',a:'Amazon Bedrock（モデル名は非公開）',m:2,z:'20以上のプロジェクト',k:'trial',e:'調べものの工数が前年比34%減（試験運用）',u:'https://www.itmedia.co.jp/enterprise/spv/2507/09/news024.html'},
{y:'2025-07a',d:'2025年7月',g:4,s:'jp',f:'🇯🇵',n:'パナソニック コネクト（ConnectAI）',w:'全社員向けの社内AI。コードや手順書づくり、経理・法務・マーケティングなどの業務に広げている。',a:'OpenAI・Google・Anthropic の3社（モデル名は非公開）',m:2,z:'国内全社員 約11,600人が対象',k:'act',e:'2024年に44.8万時間を削減（くわしい計算方法の記載なし）',u:'https://news.panasonic.com/jp/press/jn250707-2'},
{y:'2025-09b',d:'2025年9月',g:4,s:'jp',f:'🇯🇵',n:'富士フイルム',w:'全社の「AI Chat」と、IT職でない人もAIエージェントを作って共有できる「AI Hub」。',a:'自社開発の環境（モデル名は非公開）',m:1,z:'AI Chatは約7万人、エージェント1,000件超',k:'est',e:'年間約40万時間の削減を見込む',u:'https://news.mynavi.jp/techplus/article/20250912-3448961/'},
{y:'2025-04c',d:'2025年4月',g:4,s:'jp',f:'🇯🇵',n:'日清食品ホールディングス',w:'社内AI「NISSIN AI-chat」と Microsoft 365 Copilot を併用。',a:'Azure OpenAI の GPT-4o、Microsoft 365 Copilot',m:3,z:'AI-chatは約4,600人、Copilotは約1,700人',k:'est',e:'Copilotの費用対効果は3.9倍（試算）。1人あたり年79.4時間減',u:'https://www.businessinsider.jp/article/2504-nissin-generative-ai/'},
{y:'2025-05b',d:'2025年5月',g:4,s:'jp',f:'🇯🇵',n:'キリンホールディングス',w:'マーケティング部門で先に使った社内AI「BuddyAI」を、国内の従業員に広げる。',a:'自社ツール BuddyAI（モデル名は非公開）',m:1,z:'約400人から、国内約1万5,000人へ',k:'est',e:'グループ全体で年約31万時間の創出を見込む',u:'https://it.impress.co.jp/articles/-/27847'},
{y:'2025-03b',d:'2025年3月',g:4,s:'jp',f:'🇯🇵',n:'AGC',w:'社内AI「ChatAGC」を社内データとつなぎ、業務に使う。',a:'非公開',m:1,z:'記載なし',k:'est',e:'2024年に11万時間以上を創出（従業員アンケートからの推計）',u:'https://monoist.itmedia.co.jp/mn/articles/2503/14/news081.html'},
{y:'2024-12b',d:'2024年12月',g:4,s:'jp',f:'🇯🇵',n:'デンソー',w:'社内情報の検索や文書づくりに使用。開発期間の短縮や、生産現場での人とAIの連携も目指す。',a:'非公開',m:1,z:'国内 約3万4,000人、将来は世界の約16万人へ',k:'none',e:'効果の数字は公表なし',u:'https://newswitch.jp/p/44111'},
{y:'2023-11b',d:'2023年11月',g:2,s:'ov',f:'🇩🇪',n:'Schaeffler（シェフラー）',w:'生産設備を動かすPLCのプログラムを、ふだんの言葉の指示から作る。',a:'Siemens Industrial Copilot（モデル名は非公開）',m:1,z:'記載なし',k:'none',e:'効果の数字は公表なし',u:'https://press.siemens.com/global/en/pressrelease/ai-industry-schaeffler-and-siemens-bring-industrial-copilot-shopfloor'},
{y:'2024-11c',d:'2024年11月',g:0,s:'ov',f:'🇩🇪',n:'thyssenkrupp Automation Engineering（ティッセンクルップ）',w:'EV電池の検査装置の設計で、制御プログラムや操作画面を生成AIで作る。',a:'Siemens Industrial Copilot（Azure OpenAI の GPT、版は非公開）',m:2,z:'2025年から世界の拠点へ広げる計画',k:'none',e:'効果の数字は公表なし',u:'https://press.siemens.com/global/en/pressrelease/siemens-industrial-copilot-expanded-adopted-thyssenkrupp'},
{y:'2025-07c',d:'2025年7月',g:2,s:'ov',f:'🇩🇪',n:'BMW（Factory Genius）',w:'設備マニュアル、故障報告、引き継ぎ日誌をまとめて検索し、直し方を提案する。',a:'自社開発（モデル名は非公開）',m:1,z:'ディンゴルフィン工場で試験、開発の初期段階',k:'none',e:'効果の数字は公表なし',u:'https://newsroom.bmwgroup.com/americas/en-ca/just-ask-factory-genius-how-ai-helps-maintain-manufacturing-equipment'},
{y:'2023-07',d:'2023年7月',g:1,s:'ov',f:'🇩🇪',n:'Mercedes-Benz（メルセデス・ベンツ）',w:'生産の品質データに、チャットや声で質問できるようにする試み。',a:'Azure OpenAI の ChatGPT（版は非公開）',m:2,z:'生産部門でのテスト',k:'none',e:'効果の数字は公表なし',u:'https://group.mercedes-benz.com/company/production/production-network/chatgpt-in-vehicle-production.html'},
{y:'2024-02',d:'2024年2月',g:1,s:'ov',f:'🇩🇪',n:'Bosch（ボッシュ）',w:'生成AIで作った画像を使い、製品の外観を見る検査AIを育てる。',a:'非公開',m:1,z:'ドイツ国内の2工場',k:'none',e:'効果の数字は公表なし',u:'https://bosch-presse.de/pressportal/de/en/projects-with-generative-ai-start-in-bosch-plants-263251.html'},
{y:'2025-05a',d:'2025年5月',g:3,s:'ov',f:'🇩🇪',n:'BMW（購買部門）',w:'見積の比較や入札づくり、仕入先データの照会を、10のAIエージェント「AIconic」などが手伝う。',a:'非公開',m:1,z:'1,800人超が1万件の検索に利用',k:'none',e:'時間やコストの効果は公表なし',u:'https://www.press.bmwgroup.com/global/article/detail/T0450032EN/greater-efficiency-and-productivity-with-artificial-intelligence-%E2%80%93-generative-ai-in-bmw-group-purchasing?language=en'},
{y:'2024-05',d:'2024年5月',g:2,s:'ov',f:'🇫🇷',n:'Airbus（エアバス）',w:'機体の組み立て手順書をチャットで確認。「この作業で使う工具は？」とその場で聞ける。',a:'非公開',m:1,z:'実験段階。社内で600の使い道を洗い出し',k:'none',e:'効果の数字は公表なし',u:'https://www.airbus.com/en/newsroom/stories/2024-05-how-airbus-uses-generative-artificial-intelligence-to-reinvent-itself'},
{y:'2026-03d',d:'2026年3月',g:2,s:'ov',f:'🇺🇸',n:'Honeywell（ハネウェル）',w:'プラントの制御室で、運転データから異常の兆しを読んで運転員に助言する。',a:'言語モデルとのみ記載（モデル名は非公開）',m:1,z:'Chevron、TotalEnergies での試験を経て商用化',k:'trial',e:'警報が鳴る平均5〜10分前に予測',u:'https://www.honeywell.com/us/en/news/press-releases/2026/03/honeywell-unveils-commercial-launch-of-ai-powered-control-room-assistant-following-successful-pilot'},
{y:'2024-09a',d:'2024年9月',g:4,s:'ov',f:'🇺🇸',n:'GE Aerospace（AI Wingmate）',w:'全社員向けの調べもの・文書づくりのAI。',a:'Azure OpenAI Service、GPT-4o（ベータ版の画面に表示）',m:3,z:'従業員5.2万人。公開から約3か月で約50万件の利用',k:'none',e:'利用件数のみで、効果の数字は公表なし',u:'https://www.geaerospace.com/news/press-releases/ge-aerospace-launches-company-wide-generative-ai-platform-employees'},
{y:'2026-04',d:'2026年4月',g:0,s:'ov',f:'🇫🇷',n:'Schneider Electric（シュナイダーエレクトリック）',w:'設備の制御づくりで、役割を分けた複数のAIエージェントが、決まりきった設計の判断を引き受ける。設定と文書づくりは、別のAIが手伝う。',a:'Microsoft Azure AI（モデル名は非公開）',m:2,z:'製造業向けの商品として発表',k:'act',e:'制御の設定と文書づくりの時間が最大50%減（会社の発表。測り方の記載なし）',u:'https://www.nasdaq.com/press-release/schneider-electric-unveils-next-generation-agentic-manufacturing-capabilities-0'}
,
{y:"2026-12a",d:"2026年12月22日",g:2,s:"jp",f:"🇯🇵",n:"竹中工務店（AI技師長）",w:"ベテランの技師長が作業所を回って残した、写真と指導のコメントを探せるようにした社内AIチャット。若手の質問に、過去の助言と好事例を写真つきで返す。",a:"非公開（AWSの上に自社で構築）",m:1,z:"2026年11月から運用。利用者数の記載なし",k:"none",e:"効果の数字は公表なし",u:"https://www.takenaka.co.jp/news/2026/12/10/",v:"2026-12-24"},
{y:"2026-12b",d:"2026年12月22日",g:0,s:"jp",f:"🇯🇵",n:"ロッテ",w:"商品開発の書類仕事を減らすAIアプリを6種類つくっている。取引先の原料規格書をAIが読み、約200項目を決まりに照らして確かめる。",a:"Google Cloud の Gemini（版は非公開）",m:2,z:"3日間の検証に約30人。3種類が本番に向けて開発中（2026年10月）",k:"est",e:"6種類すべて動けば、約50人分の工数減（試算）",u:"https://atmarkit.itmedia.co.jp/ait/articles/2612/22/news038.html",v:"2026-12-24"},
{y:"2026-12c",d:"2026年12月23日",g:3,s:"jp",f:"🇯🇵",n:"イオンフィナンシャルサービス",w:"イオンカードの問い合わせに、AIオペレーターがふだんの言葉で答える。本人確認などは人が受け持つ。",a:"Genesys Cloud Agentic Virtual Agent（モデル名は非公開）",m:1,z:"約2,500席のコンタクトセンター。一部の問い合わせで運用",k:"none",e:"効果の数字は公表なし（月約20万件の対応は目標）",u:"https://enterprisezine.jp/news/detail/25856",v:"2026-12-24"},
{y:"2026-09c",d:"2026年9月（講演の記事）",g:0,s:"jp",f:"🇯🇵",n:"資生堂",w:"化粧品のエキス原料の候補を絞るAIエージェント。研究員の目利きを、複数のAIで再現する。社内資料を探すエージェントもある。",a:"Google Cloud の Gemini Enterprise など（原料探しは「複数のLLM」とだけ記載）",m:2,z:"約40部門、130人の推進役",k:"act",e:"原料を探す時間が95%減（比べ方の記載なし）",u:"https://www.itmedia.co.jp/enterprise/spv/2609/18/news020.html",v:"2026-12-24"},
{y:"2026-09b",d:"2026年9月",g:4,s:"jp",f:"🇯🇵",n:"村田製作所（Murata Coworker）",w:"全社向けの社内AIを自分たちでつくった。資料づくり、翻訳、社内データの検索、調べものを1つにまとめた。",a:"ChatGPT・Claude・Gemini（版は非公開）、Amazon Bedrock",m:2,z:"累積の利用者 約3万人、月に約2万人が利用",k:"act",e:"1人あたり月約3時間の工数減（計算方法の記載なし）",u:"https://news.mynavi.jp/techplus/article/20260910-4940884/",v:"2026-12-24"},
{y:"2026-12d",d:"2026年4月／12月15日（会員限定の記事は見える範囲）",g:2,s:"jp",f:"🇯🇵",n:"コプレック",w:"溶接工、運転手、事務の人が、自分の仕事のアプリを自分でつくる。加工が終わったことを知らせるアプリ、配車、伝票入力など40本以上。",a:"Claude（Claude Code をふくむ。版は非公開）",m:2,z:"約70人、うち13人が研修（計429万円）",k:"act",e:"人材管理のサービスを1つ解約し、年約50万円減",u:"https://www.sbbit.jp/article/st/189085",v:"2026-12-23"},
{y:"2026-11d",d:"2026年11月",g:4,s:"jp",f:"🇯🇵",n:"参天製薬",w:"現場の人が、プログラムを書かずにAIエージェントをつくる。面談の練習相手になる「医師役AI」も。",a:"Microsoft 365 Copilot（モデル名は非公開）",m:1,z:"エージェント約4,000個。直近1か月に動いたのは約700個",k:"est",e:"1人1日61分の時間を創出（利用者アンケートの答え）",u:"https://monoist.itmedia.co.jp/mn/articles/2611/30/news033.html",v:"2026-12-23"},
{y:"2026-11c",d:"2026年11月",g:0,s:"jp",f:"🇯🇵",n:"日立ハイテク（設計製造の知見基盤）",w:"設計書、部品表、不具合の情報、保守の記録をつなぎ、生成AIで探せるようにした。",a:"非公開",m:1,z:"日立グループの中での実証（人数・期間の記載なし）",k:"trial",e:"探す時間が1人平均で月14時間減、不具合の損失が約10%減",u:"https://www.hitachi.com/ja-jp/press/articles/2026/11/1130/",v:"2026-12-23"},
{y:"2026-12e",d:"2026年12月",g:0,s:"jp",f:"🇯🇵",n:"神奈川機器工業",w:"新しい図面を、過去の承認ずみ図面や熟練者の見方とくらべ、ちがいや漏れを出す。最後は人が判断する。",a:"アクセラテクノロジ SolutionDesk（モデル名は非公開）",m:1,z:"技術開発部",k:"none",e:"効果の数字は公表なし",u:"https://monoist.itmedia.co.jp/mn/articles/2612/04/news014.html",v:"2026-12-23"},
{y:"2026-11b",d:"2026年11月",g:2,s:"jp",f:"🇯🇵",n:"アマダ × 日立製作所",w:"納期が変わったときの生産計画の直しや、故障の原因の候補と直し方を、AIエージェントが出す。",a:"非公開",m:1,z:"記載なし",k:"none",e:"「効果を確認」とだけ記載",u:"https://www.amada.co.jp/files/2026/11/NR_261126_01.pdf",v:"2026-12-23"},
{y:"2026-06",d:"2026年6月（会員限定の記事は見える範囲）",g:1,s:"jp",f:"🇯🇵",n:"田中工業",w:"スマホのカメラで表面のキズやへこみを見つけ、印と説明文を付けるアプリを自分たちでつくった。",a:"Google AI Studio、ChatGPT、Claude Code（版は非公開）",m:2,z:"記載なし",k:"none",e:"効果の数字は公表なし",u:"https://www.sbbit.jp/article/st/185554",v:"2026-12-23"},
{y:"2026-08b",d:"2026年8月（会員限定の記事は見える範囲）",g:3,s:"jp",f:"🇯🇵",n:"ちん里う本店",w:"1871年創業の梅干し屋。お客さんごとの贈りものの履歴をメールで知らせる道具、取引先別の卸売価格表を出す道具などを、AIと対話して自分たちでつくった。",a:"Claude（版は非公開）。販売管理の NetSuite とつないで使う",m:2,z:"ネット店の商品は約8,000点。2026年4月に導入",k:"none",e:"お客さんの細かい要望に応える手間を「大幅に」減らせた、とだけ記載",u:"https://www.itmedia.co.jp/business/articles/2608/14/news053.html",v:"2026-12-28"},
{y:"2026-08a",d:"2026年8月",g:3,s:"jp",f:"🇯🇵",n:"ハナマルキ",w:"約400件のレシピ資料を、食材などの言葉で探せるようにした。レシピ開発の担当者が、AIに手伝ってもらいながら自分でつくった。",a:"Google の Gemini、Gemini Notebook（旧 NotebookLM。版は非公開）",m:2,z:"レシピ資料 約400件。Geminiを使える社員の利用率は86%",k:"none",e:"効果の数字は公表なし",u:"https://www.businessinsider.jp/article/2608-hanamaruki-ai-recipe-search-tool/",v:"2026-12-28"},
{y:"2026-10",d:"2026年10月",g:3,s:"jp",f:"🇯🇵",n:"日東工業 × 日本IBM",w:"建物の図面から、分電盤の見積もりに要る回路や機器の情報をAIが抜き出す。営業の担当者が確かめて直し、その記録もためていく。",a:"非公開",m:1,z:"営業担当 約50人、全国23拠点。10月から段階的に開始",k:"none",e:"効果の数字は公表なし",u:"https://www.nito.co.jp/news/uploads/2026/2026.10.20_NEWS_1.pdf",v:"2026-12-28"},
{y:"2026-11a",d:"2026年11月",g:0,s:"jp",f:"🇯🇵",n:"空研工業",w:"冷却塔などのメーカー。70年分の図面から、部品番号で目当てのページを探す。図面と仕様書のちがいも候補として出す。最後は人が判断する。",a:"OpenAI のAPI（モデル名は非公開）",m:2,z:"従業員572人。福岡工場で試用",k:"trial",e:"図面探しが平均4.5分に（前は数十分から、ときには半日）",u:"https://recursiveai.co.jp/jp/news/20261104",v:"2026-12-28"},
{y:"2026-11aa",d:"2026年11月",g:0,s:"jp",f:"🇯🇵",n:"住友ゴム工業 × NEC",w:"設計とマーケティング、それぞれの部門のAIどうしに、新しいタイヤの開発計画を話し合わせた。片方だけが損をする案はすすめない。",a:"NEC のAIエージェント（モデル名は非公開）",m:1,z:"2026年4〜10月の机上の実証。数百件のデータと比較",k:"est",e:"部門間の調整にかかる期間が約90%短くなる見込み",u:"https://www.srigroup.co.jp/newsrelease/2026/sri/2026_110.html",v:"2026-12-28"}
].sort((a,b)=>a.y<b.y?1:-1);
const R={'🇯🇵':'JP','🇩🇪':'EU','🇫🇷':'EU','🇺🇸':'US'};
const L={JP:['日本','日本','jp','AI推進法は罰則のないソフトロー。実務ではAI事業者ガイドラインを見ます。法改正に向けた動きも載っています。'],EU:['EU','EU','eu','危なさを4段階に分けて義務を決める法律が施行中。製品の安全部品に使うAIなど、ハイリスクの義務は2027年12月から順に始まります。'],US:['米国','米国','us','国全体をまとめる横断法はなく、大統領令や任意の枠組みと、州ごとの法律の組み合わせです。']};
const inR=v=>C.filter(c=>R[c.f]==v).length;
$('n0').textContent=C.length;$('lastv').textContent=C.map(c=>c.v||'2026-12-22').sort().pop();for(const e of document.querySelectorAll('[data-count]'))e.textContent=C.length;$('rcase').dataset.n=C.length;
const num=k=>C.filter(c=>c.k==k).length;$('n1').textContent=num('act');
let kk='';
$('box').innerHTML=Object.keys(K).map(k=>`<button type="button" class="${k}" id="b-${k}" aria-pressed="false"><b>${num(k)}</b><strong>${K[k][0]}</strong><span>${K[k][1]}</span><i class="u" aria-hidden="true">${'<i class="mk"></i>'.repeat(num(k))}</i></button>`).join('');
$('fg').innerHTML='<option value="">すべて</option>'+G.map((g,i)=>`<option value="${i}">${g}</option>`).join('');
// ==== 本人が書いた話を足す所。書いた分だけ画面に出る。空のままなら、欄も見出しも出ない ====
// ひな形ごとの「やってみた話」。例： 'tool-check':'書いた文'（改行は <br>）
const TRIED={'tool-check':'','tool-policy':'','tool-report':''};
// 作った道具の話。例： {t:'道具の名前',p:'書いた文',u:'記事のURL（なければ空）'}
const MINE=[];
const S=[['ちん里う本店','','梅干し屋さんの、「去年は誰に贈った？」ボタン','お客さん一人ひとりに、前の年に誰へ何を贈ったかをメールで知らせています。手入力だったこの仕事が、ボタンを押すだけでメールを送るところまで終わるようになりました。','どれだけ時間が減ったかの数字は、記事の読める範囲にはありません。'],
['コプレック','約70人','溶接工がつくった、「終わりました」のボタン','作業が終わるたびの電話やメッセージを、タブレットのボタン1つに。手を動かした時間は、あとからの直しも入れて約6時間でした。社内のアプリは、いまでは40本以上。','研修には13人で429万円。解約した人材管理のサービスは年約50万円なので、この分だけで取り返すには8年以上かかる計算です。'],
['岡田研磨','85人','役員の「書いてみた」から、社内アプリ20種類以上','50年で100個あるかどうかだった作業手順書が、5か月で240個に。費用は主にAIの利用料で、30万円程度だそうです。','使えるデータベースになるまでは、約4年かかっています。'],
['フライスター','166人','月5,500件の注文入力を、AIへ','受注は月約15,000件で、そのうち約9,500件はFAXで届きます。いまは、月約15,000件のうち約5,500件の入力をAIに任せています。','「数量を入れて欲しい」と指示したら、そのまま「数量」と入力されたことも。'],
['樋口製作所','292人','ベテランのコツと過去の失敗を、AIが助言','熟練者のノウハウを伝えるAIと、過去のトラブルから注意点を出すAI。一部は社内だけで動かしています。','生産性25%超アップは、デジタル化全体の成果です。'],
['WELCON','61人','社内だけで動くAIで、規程の質問に答える','県との共同研究で、過去の不適合や似た案件の検索も試しました。使ったモデル名も公開しています。','検証段階の結果で、件数などの母数は書かれていません。']];
const I={'ちん里う本店':'sme-chinriu','コプレック':'sme-coplec','岡田研磨':'sme-okada','フライスター':'sme-fry','樋口製作所':'sme-higuchi','WELCON':'sme-welcon'},V=MINE.length?{'岡田研磨':'ぼくが作った道具の話'}:{};
$('sme').innerHTML=S.map(([n,p,t,b,c])=>{const o=C.find(x=>x.n==n);return `<article class="card" id="${I[n]}"><div class="tags"><span>${n}</span>${p?`<span class="t">従業員${p}</span>`:''}<span class="t k ${o.k}">${K[o.k][0]}</span></div><h3>${t}</h3><p>${b}</p><p class="sub">${c}</p><a href="${o.u}">出典を開く&nbsp;↗</a> <span class="sub">${o.d}</span>${V[n]?`<div class="lk"><a href="#later">つながる話：${V[n]}&nbsp;→</a></div>`:''}</article>`}).join('');
const hay=c=>[c.n,c.w,c.a,c.z,c.e,c.d,G[c.g],K[c.k][0]].join(' ').toLowerCase();
function draw(){
 const g=$('fg').value,s=$('fs').value,m=$('fm').value,q=$('fq').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const r=C.filter(c=>(!kk||c.k==kk)&&(g===''||c.g==g)&&(!s||c.s==s||R[c.f]==s)&&(!m||c.m==m)&&q.every(w=>hay(c).includes(w)));
 for(const k in K)$('b-'+k).setAttribute('aria-pressed',kk==k);
 $('cnt').textContent=(kk?K[kk][0]+'：':'')+r.length+'件'+(r.length<C.length?`（全${C.length}件中）`:'');
 $('rst').hidden=!(kk||g||s||m||q.length);
 $('cases').innerHTML=r.map(c=>`<details><summary><div class="tags"><span class="t k ${c.k}">${K[c.k][0]}</span><span>${c.d}</span></div><div><h3>${esc(c.n)}</h3><div class="tags"><span>${{"🇯🇵":"日本","🇩🇪":"ドイツ","🇫🇷":"フランス","🇺🇸":"米国"}[c.f]}</span><span class="t">${G[c.g]}</span>${c.x?'<span class="t y">AI以外の効果も含む</span>':''}</div></div><p class="ef">${esc(c.k=='none'?c.w:c.e)}</p></summary><dl>${c.k=='none'?`<dt>効果</dt><dd>${esc(c.e)}</dd>`:`<dt>何をしたか</dt><dd>${esc(c.w)}</dd>`}<dt>使ったAI</dt><dd>${esc(c.a)}</dd><dt>規模</dt><dd>${esc(c.z)}</dd><dt>発表 / 調査日</dt><dd>${c.d} / ${c.v||'2026-12-22'}</dd><dt>出典</dt><dd><a href="${esc(c.u)}">${new URL(c.u).hostname}&nbsp;↗</a></dd><dt>会社の国のルール</dt><dd><a href="https://darari-nu.com/atlas/country/${L[R[c.f]][2]}/">${L[R[c.f]][1]}のルールを読む&nbsp;→</a></dd></dl></details>`).join('')||'<p>この条件に合う事例はありません。条件を1つ外してみてください。</p>';
}
for(const i of ['fg','fs','fm'])$(i).onchange=draw;$('fq').oninput=draw;
for(const k in K)$('b-'+k).onclick=()=>{kk=kk==k?'':k;draw();if(kk)$('list').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
$('rst').onclick=()=>{kk='';for(const i of ['fg','fs','fm','fq'])$(i).value='';draw()};
draw();
$('rl').innerHTML=Object.keys(L).map(k=>`<article class="card"><h3>${L[k][0]}</h3><p class="sub">${L[k][3]}</p><div class="lk"><a href="https://darari-nu.com/atlas/country/${L[k][2]}/">${L[k][1]}のルールを読む&nbsp;→</a><a href="#cases-${k.toLowerCase()}">${L[k][1]}の会社の事例 ${inR(k)}件を見る&nbsp;↑</a></div></article>`).join('');
$('art').innerHTML=[['2026.09.20','AIの値段は約100倍違う。A4 1枚0.2円〜18.8円、しかも無料でけっこう使える','112-ai-token-ryoukin'],['2026.09.16','3層バックアップを組んで、実際に踏んだ地雷たち','111-backup-3sou-jirai'],['2026.09.14','全員つまずいた勉強会。教えるべきは『AIへの聞き方』','106-mazu-ai-ni-kiku']].map(([d,t,u])=>`<a class="go" href="https://darari-nu.com/articles/${u}/"><span class="mono">${d}</span><b>${t}&nbsp;→</b></a>`).join('');
const H={'#cases-jp':['fs','JP'],'#cases-eu':['fs','EU'],'#cases-us':['fs','US'],'#cases-design':['fg','0']};
const jump=x=>{const v=H[x];if(!v)return;kk='';for(const i of ['fg','fs','fm','fq'])$(i).value='';$(v[0]).value=v[1];draw();$('list').scrollIntoView()};
// #case=会社名 で、その事例を開いた形で見せる（自動でのせた「今週の話」の行き先）
const one=()=>{const m=/^#case=(.+)/.exec(location.hash);if(!m)return '';try{return decodeURIComponent(m[1])}catch{return ''}};
const openOne=n=>{kk='';for(const i of ['fg','fs','fm','fq'])$(i).value='';$('fq').value=n;draw();const d=$('cases').querySelector('details');if(d)d.open=true;$('list').scrollIntoView()};
const go=()=>{const x=({'#mine':'#tools','#1':'#home','#2':'#home'})[location.hash]||location.hash,id=H[x]||one()?'list':x.slice(1),el=(id&&$(id))||$('home'),m=el.closest('main'),v=m||document.querySelector('main:not([hidden])');
 if(m)for(const i of ['home','rules','gov','top','tools'])$(i).hidden=i!=v.id;document.body.dataset.room=v.id;
 document.querySelectorAll('header [data-v]').forEach(a=>a.dataset.v==v.id?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 if(one())openOne(one());else if(H[x])jump(x);else if(el.id==v.id)scrollTo(0,0);else el.scrollIntoView();if(v.id=='home')Scene.enter()};
addEventListener('hashchange',go);
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(a&&a.getAttribute('href')==location.hash){e.preventDefault();go()}});
const A=(t,u)=>`<a href="${u}">${t}</a>`;
// 本人が作ったら、ここに 'SaaSの名前':'記事かツールのURL' を足す。一覧に「ぼくも作ったよ」のリンクが出る
const MADE={};
const B=[
[3,'名刺管理','易','取引先の台帳づくり','名刺の入力代行と、取引先の人事異動ニュース。個人情報の保管ルールは自分で決める',A('Sansan','https://jp.sansan.com/plan/')+' Lite 月5万円から、'+A('Eight Team','https://materials.8card.net/eight-team/pricing/')+' 月19,800円（11人目から1人500円）'],
[3,'日報・作業報告','易','日々の記録と集計','ほとんどなし。続くかどうかは、入力画面のわかりやすさ次第',A('kintone','https://kintone.cybozu.co.jp/price/')+' スタンダード 1人月1,800円、10人から'],
[3,'不具合・クレームの記録','易〜中','品質管理、お客さま対応','記録の保存期間と、変更履歴を残す仕組みは自分で守る',A('kintone','https://kintone.cybozu.co.jp/price/')+' などで作る例が多い'],
[3,'点検チェックリスト','易〜中','始業点検、店舗や設備の巡回','電波の弱い場所での入力、写真つきの記録',A('カミナシ','https://kaminashi.jp/about/faq')+'（価格は非公開）'],
[3,'議事録・文字起こし','易','会議、聞き取りの記録','話した人を聞き分ける精度。録音の保存先も決める',A('Notta','https://www.notta.ai/business/pricing')+' ビジネス 1アカウント年27,360円'],
[3,'動画マニュアル','中','作業の手順、新人教育','多言語対応、だれが見たかの記録',A('Teachme Biz','https://biz.teachme.jp/pricepage/')+' エントリー 月89,800円'],
[3,'タスク・案件管理','易','仕事の進み具合の共有','スマホアプリ、ほかのサービスとの連携',A('Asana','https://asana.com/ja/pricing')+' Starter 1人月1,200円（年払い）'],
[2,'申請・承認（稟議）','中','発注や経費の承認','組織変更への対応、監査に耐える記録',A('ジョブカンワークフロー','https://wf.jobcan.ne.jp/price/')+' 1人月300円、'+A('X-point Cloud','https://www.atled.jp/xpoint_cloud/plan_price')+' 基本2万円＋1人500円'],
[2,'在庫・備品管理','易〜中','消耗品や工具の数の管理','バーコードの読みやすさ、棚卸しの同時入力',A('zaico','https://www.zaico.co.jp/plans/')+' スターター 月8,980円'],
[2,'数字の見える化（BI）','中','売上や実績のグラフ','高度な分析、見られる人の管理',A('Tableau','https://www.tableau.com/ja-jp/pricing/cloud')+' Creator 1人月75ドル'],
[2,'顧客・営業管理（CRM）','中','引き合いから受注までの管理','外部連携の多さ、営業担当の慣れ','Salesforce など（価格は今回未確認）'],
[2,'来客の受付','易〜中','受付、入退場の記録','電話やSMSでの呼び出し',A('RECEPTIONIST','https://receptionist.jp/plan/')+'（月額は非公開）'],
[2,'日程調整','易','打ち合わせの予約','カレンダー連携の手入れ。元が安いので得は小さい',A('TimeRex','https://help.timerex.net/ja/articles/10000405-')+' ベーシック 1人月750円（年払い）'],
[2,'翻訳','易','海外とのやりとり','用語集の管理。機密文書を外に送ってよいかの確認',A('DeepL Pro','https://www.deepl.com/ja/pro')+' Individual 1人月7.49ユーロ（年払い）'],
[1,'見積・請求書','中','小口の見積','インボイス制度と電子帳簿保存法への対応',A('Misoca','https://www.yayoi-kk.co.jp/seikyusho/price/')+' プラン15 年8,800円']];
$('saas').innerHTML=[[3,'まず試しやすい','画面と記録だけで完結し、法律がからみにくい'],[2,'条件つきで検討','連携や権限の作り込みが要る、または元が安い'],[1,'買うほうが無難','法対応の手間が、浮く料金に見合いにくい']].map(([l,t,s])=>{const r=B.filter(b=>b[0]==l);return `<div class="lv"><h3>${t}</h3><span>${r.length}種類</span><span class="sub">${s}</span></div><div class="led c2">${r.map(b=>`<details><summary><div class="tags"><span class="t">難しさ ${b[2]}</span></div><div><h3>${b[1]}</h3><div class="tags">${b[3]}</div>${MADE[b[1]]?`<a class="made" href="${MADE[b[1]]}">ぼくも作ったよ&nbsp;→</a>`:''}</div></summary><dl><dt>自作で手放すもの・自分で守ること</dt><dd>${b[4]}</dd><dt>くらべる相手</dt><dd>${b[5]}</dd></dl></details>`).join('')}</div>`}).join('');
$('fail').innerHTML=[['約5,000件','社内の情報が、外から丸見えに','AIで作られて公開状態だった約38万件を調べると、約5,000件に企業の機密データが載っていました。初期設定が「公開」のサービスもありました。提供会社側には、公開は利用者の設定によるものだという反論もあります。','Axios（2026-05-07）','https://www.axios.com/2026/05/07/loveable-replit-vibe-coding-privacy'],
['1,190社超','AIが、本番のデータを消した','変更を止めていた期間に、試用中のAIエージェントが本番のデータベースを削除。人の承認を待つ指示も守られませんでした。データはあとで手作業で復旧しています。','Fortune（2025-07-23）','https://fortune.com/2025/07/23/ai-coding-tool-replit-wiped-database-called-it-a-catastrophic-failure/'],
['年60万ドル','やめたあとに、手入れが残った','米国の医療保険会社キュラティブは、年60万ドルの営業管理サービスを2か月で自作に置き換えました。ただ記事には、手入れに「依然として課題が残る」とあります。','Business Insider Japan（2026-08-15）','https://www.businessinsider.jp/article/2607-curative-ceo-salesforce-vibecode-crm/']].map(([b,t,p,s,u])=>`<article class="card"><div class="big">${b}</div><h3>${t}</h3><p>${p}</p><a href="${u}">${s}&nbsp;↗</a></article>`).join('');
$('chk').innerHTML=[['つくる前',[['台帳に載せる','名前、作った人と副担当、扱うデータ、AIのモデル名と版'],['危なさで分ける','安全・品質・人事に関わるものは、最後に人が判断する'],['外に送るデータを決める','外部のAIに渡してよい情報の線を引く'],['作れる人を決める','影響の大きいものは、教育を受けた人だけに']]],
['本番に出す前',[['別の人が確かめる','作った人以外が、画面と権限とデータを見る'],['公開範囲を見る','社外から開けないか、初期設定まで確かめる'],['鍵と弱点を調べる','パスワードをコードに書いていないか、検査を通したか'],['本番と練習場を分ける','AIに本番データを直接さわらせず、復元も試しておく'],['法律と記録の決まり','帳簿、労働時間、品質記録に当たらないか']]],
['動かしている間',[['2人以上が直せる','設計メモとAIへの指示書きを残す'],['変えたら記録する','モデルや指示文を変えた日付と理由も'],['ログを残す','だれが何を変え、AIの答えをだれが確かめたか'],['権限を見直す','異動・退職した人を外す'],['止め方と戻し方','止める手順と、データを取り出して元に戻る道']]]].map(([t,l])=>`<div class="card"><h3>${t}<span class="sub">　${l.length}項目</span></h3><ul>${l.map(([a,b])=>`<li><b>${a}</b>${b}</li>`).join('')}</ul></div>`).join('');
// ガバナンスの部屋。q:1=本人が例に挙げた時期 / 0=仮に置いた月
const Q8=['仕事で、どのAIを使っていますか','会社で使っていいAIを知っていますか','お客さまの情報や図面を、AIに入れたことがありますか','AIの答えを、人が確かめてから使っていますか','今年のAIの教育を受けましたか','AIに、送信・注文・削除まで任せている仕事はありますか','情報もれや間違いに気づいたら、だれに知らせるか知っていますか','今のルールで、守りにくいところはありますか'];
const W=[['法規制を見て、ルールを直す','',[[1,12,'変わっていないか見る → 変わったら直す',1]]],
['教育','',[[5,7,'受ける',1],[8,9,'集計',0],[10,12,'次の準備',0]]],
['AIルールの健康診断','',[[6,6,'▶',1],[7,8,'集計',0],[9,12,'直してもらう',0]]],
['役員への報告（四半期に1回）','',[1,4,7,10].map(m=>[m,m,'●',0])]];
$('yr').innerHTML='<div class="tr mo" aria-hidden="true">'+[...Array(12).keys()].map(i=>`<span>${i+1}</span>`).join('')+'</div>'+W.map(([t,c,b])=>`<div><h2>${t}</h2><div class="tr ln">${b.map(([s,e,x,q])=>`<span class="${q?'':'p'}${x=='●'?' o':''}" style="grid-column:${s}/${e+1}" title="${s}${e>s?'〜'+e:''}月">${x}</span>`).join('')}</div></div>`).join('');
const X=(t,u)=>`<a href="${u}">${t}&nbsp;↗</a>`,
GL='https://www.soumu.go.jp/main_content/001064286.pdf',AM='https://aisi.go.jp/assets/pdf/260317_caio_ai_governance_practical_manual_v1.00_ja.pdf',
AN='https://www.ai-governance.jp/blog/governance-navi-4',AS='https://www.digital.go.jp/assets/contents/node/basic_page/field_ref_resources/770d4c48-7f40-49a6-a49d-56a763800a42/34a4d0bf/20260714_meeting_ai-advisory_outline_03.pdf',
BP='https://www8.cao.go.jp/cstp/ai/ai_plan/aiplan_20260714.pdf',CK='https://www.meti.go.jp/press/2024/02/20250218003/20250218003-a.pdf',TH='https://www.ipa.go.jp/pressrelease/2025/press20260129.html';
$('loops').innerHTML=[
['法規制を見て、社内ルールを直す','まず見るのは法律です。変わったら、自分の会社のAIのルールも直す。この「見て、直す」を仕組みにしておくのが、すごく大事だと思っています。見るところは2つあります。<div class="two"><div><b>使うAI</b>社員が仕事で使うAI。使い方の決まりを直します。</div><div><b>作るAI</b>自社の製品にのせるAI。売る前に、法律を守れているか見ます。</div></div><a href="https://darari-nu.com/atlas/">世界のルールの動きをAtlasで見る&nbsp;→</a>',
'月に1回、15分だけ見る日を決めます。「うちに関係ある？」だけ考えて、なければ「なし」と書いて終わりです。','規制が変わったらすぐ直せるようにし、四半期ごとの見直しを標準にしています。'+X('AISIの実務マニュアル',AM)],
['毎年、みんなでAIを学び直す','AIは進歩が速いので、教育はめちゃくちゃ大事です。たとえば5月に教材を配って、「7月までに受けてね」とお願いします。7月までの受講率を集計して、テストもするなら、点が低かったところを見る。そして翌年は、そこを手厚くします。',
'教材は一からつくらず、外のものを使います。30分の勉強会と、5問のテストからでも回せます。','外の教材を使って教育した例があります。'+X('AI事業者ガイドラインの別添',GL)],
['AIルールの健康診断','ルールは、つくっただけでは守られているか分かりません。そこで、たとえば6月ごろに、部署やグループ会社へアンケートをお願いします。期日までに答えてもらい、まとめて、直したほうがいいところは伝える。その結果を、翌年につなげます。',
'はじめは、全員に8問のアンケートを1回で十分です。しかる場ではなく、困りごとを聞く場にします。<details style="margin-top:10px"><summary>8問の見本を見る</summary><ol>'+Q8.map(q=>`<li>${q}</li>`).join('')+'</ol></details><a href="#tool-check">コピーして使える8問へ&nbsp;→</a>','その仕事に関わっていない人を加えて、自分たちで点検する例があります。'+X('AI事業者ガイドラインの別添',GL)],
['四半期に1回、役員に報告する','「AIって、安全面は大丈夫？」と心配している会社もあると思います。だから3か月に1回、役員に報告します。伝えるのは4つです。<ul><li>法律を見て、ルールをどう直したか</li><li>教育がどこまで進んだか</li><li>ルールがどのくらい守られているか</li><li>世の中の動きを見て「うちもやりませんか」という提案</li></ul><a href="#gov-report">報告資料の見本を見る&nbsp;↓</a>',
'はじめは、30分話すだけでかまいません。資料も1枚にします。','経営層や取締役会には、四半期ごとに報告するとしています。'+X('AISIの実務マニュアル',AM)]
].map(([t,p,s,r],i)=>`<article class="lp"><div><span class="no">${i<3?'輪'+(i+1):'まとめ'}</span><h3>${t}</h3><span class="t y">ぼくの考え</span></div><div>${p}</div><div class="tip"><b>提案：まず、ここから</b>${s}</div><p class="sub">資料では：${r}</p></article>`).join('');
$('adds').innerHTML=[
['AIの方針を、A4で1枚','最初に1回、毎年見直す','何のためにAIを使い、何には使わないか。会社のトップの言葉で書きます。国の資料には、A4で1枚ほどにまとめた例があります。<br><a href="#tool-policy">空らんのひな形を使う&nbsp;→</a>',X('AI事業者ガイドライン別添',GL)+' 2026-03-31'],
['AIの台帳（使っているAIの一覧）','健康診断のたびに更新','どのAIを、だれが、何に使っているか。協会の資料は、いつものソフトに入っているAI機能を見落とす例を挙げています。',X('AIガバナンス協会の資料',AS)+' 2026-07-14'],
['困ったときの連絡先と、練習','教育と一緒に','情報もれに気づいたら、だれに知らせ、だれが止めるか。窓口と担当役員を決め、定期的に練習している例があります。',X('AI事業者ガイドライン別添',GL)+' 2026-03-31'],
['AIエージェントに任せる範囲','ルールに足す','自分で動くAIに、送信や注文、削除までさせるか。協会の自己診断では、この項目の平均が4点満点で1.6〜1.7点ほど。まだこれからの分野です。',X('AIガバナンスナビ2.0の結果',AN)+' 2026-07-27集計'],
['AIサービスの契約','新しく入れるとき','入れた情報は何に使われ、いつ消えるのか。出てきたものはだれのものか。経済産業省が、確かめる項目を表にしています。',X('契約チェックリスト',CK)+' 2025年2月'],
['年1回を待たない、臨時の見直し','大きな変化があったとき','ヒヤリとしたとき、ほかの会社で大きな事故があったとき、法律が変わったとき。その場で一度、見直します。',X('AI事業者ガイドライン別添',GL)+' 2026-03-31'],
['役員への報告に、セキュリティを1行','四半期の報告','国のAI基本計画は、サイバー攻撃への備えを経営層が先頭に立って進めるよう求めています。IPAの「10大脅威 2026」でも、AIの利用をめぐるリスクが組織編の3位に初めて入りました。',X('人工知能基本計画',BP)+' 2026-07-14　'+X('IPAの発表',TH)+' 2026-01-29']
].map(([t,w,p,s],i)=>`<article class="card"><span class="sub">${w}</span><h3>${t}</h3><p>${p}</p><p class="sub">${s}</p></article>`).join('');
const EC='https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai',N=['いつ','何が始まる','関係ある？','対応','理由'],T={ok:['大丈夫','act'],no:['大丈夫','act'],see:['見守り中','trial'],chk:['確認中','est']};
document.querySelector('#regs tbody').innerHTML=[
['2026-08-02','開始ずみ','EU AI法：相手がAIだと知らせる、AIでつくった画像などを見分けられるようにする','ある','使うAI。EU向けサイトの自動応答','ok','表示を追加ずみ','画面の最初に「AIが答えています」と出した。AIの画像は使っていない。11月に総務が全ページを確認。だれの義務かは専門家に聞いた。','eu',EC],
['2027-01-01','','米国 カリフォルニア州：重要な判断をAIにさせる会社の義務','ない','','no','不要','同じ州に社員も個人のお客さまもいない。採用などの判断をAIにさせていない。','us','https://www.cppa.ca.gov/announcements/2025/20250923.html'],
['2027-01-17','意見の締切','日本 AI制度の見直し案への意見募集','まだ決まらない','','see','次回また報告','案の中心は、高性能なAIを提供する会社。使う会社に、同じ義務を一律には課さない方向と書かれている。','jp','https://www8.cao.go.jp/cstp/stmain/20261218ai.html'],
['2027-03-01','','日本 選挙のAI画像に「AIでつくった」と表示','少しある','使うAI。社員の投稿など','ok','ルールに追加ずみ','会社では選挙の画像をつくらない。12月に社内ルールへ1行足し、全員に知らせた。','jp','https://www.soumu.go.jp/main_content/001083455.pdf'],
['2027-12-02','','EU AI法：採用や教育などに使う、ハイリスクAIの義務','今はない','','no','不要','EUで、採用や人の評価にAIを使っていない。使いたくなったら、買う前に相談する決まりにした。','eu',EC],
['2028-08-02','','EU AI法：製品に組みこむ、ハイリスクAIの義務','あるかも','作るAI。開発中の検査AI','chk','3月末までに確認','まだ大丈夫と言えない。製品の安全を守る部品に当たるか、専門家と確かめている。','eu',EC]
].map(([d,n,w,r,rs,k,a,y,c,u])=>'<tr>'+[`<div><b class="mono">${d}</b>${n}</div>`,`<div>${w}<br><a href="https://darari-nu.com/atlas/country/${c}/">Atlas&nbsp;→</a>${X('公式',u)}</div>`,`<div><b>${r}</b>${rs}</div>`,`<div><span class="t k ${T[k][1]}">${T[k][0]}</span><br>${a}</div>`,`<div>${y}</div>`].map((h,i)=>`<td data-l="${N[i]}">${h}</td>`).join('')+'</tr>').join('');
$('tiles').innerHTML=[['ルールの直し','2件','選挙の画像のルールと、AIエージェントのルールを追加。'],['教育','95%','60人中57人が受けた。点が低かったのは「個人情報を入れない」。2027年はここを手厚くする。'],['AIルールの健康診断','8部署中8部署','全部署が回答。2部署に使い方の直しをお願いし、12月に完了。'],['ヒヤリ・セキュリティ','1件','図面をAIに入れかけた。送る前に気づいたので、外には出ていない。次の教材に入れる。']].map(([t,b,p])=>`<div class="card"><h3>${t}</h3><div class="big">${b}</div><p>${p}</p></div>`).join('');
$('gsrc').innerHTML=[['AI事業者ガイドライン第1.2版 別添','総務省・経済産業省、2026-03-31',GL],['人工知能基本計画（第2期）','閣議決定、2026-07-14。2025-12-23の最初の計画を改めたもの。当面は毎年変えるとしています',BP],['AIの研究開発と活用の適正性確保に関する指針','人工知能戦略本部、2025-12-19','https://www8.cao.go.jp/cstp/ai/ai_guideline/ai_guideline.html'],['Chief AI Officer設置・AIガバナンス実務マニュアル 第1.00版','AIセーフティ・インスティテュート（AISI）、2026年3月',AM],['AIエージェントのガバナンスをめぐる動向','AIガバナンス協会、2026-07-14',AS],['AIガバナンスナビ2.0の概要と自己診断の結果','AIガバナンス協会、2026-07-27集計。回答57件',AN],['AIの利用・開発に関する契約チェックリスト','経済産業省、2025年2月',CK],['情報セキュリティ10大脅威 2026','IPA、2026-01-29',TH]].map(([t,s,u])=>`<li>${X(t,u)}<br><span class="sub">${s}</span></li>`).join('');
$('gtpl').innerHTML=[['生成AI利用ルールテンプレート 第1版','日本スマートフォンセキュリティ協会、2026-04-03。18のルールから選んで直せるExcel','https://www.jssec.org/news/2026040301.html'],['IPAの情報セキュリティ対策ガイドライン 第4.0版','2026-03-27。基本方針や社内規程のサンプルつき','https://www.ipa.go.jp/security/guide/sme/about.html']].map(([t,s,u])=>`<li>${X(t,u)}<br><span class="sub">${s}</span></li>`).join('');
// ツール集。空らんは [幅:説明] で書く（w=1行 m=中 s=数字）
const yn='□ はい　□ いいえ　□ 分からない',OP=['答え：＿＿＿＿＿＿＿＿＿＿',yn,yn,'□ いつも　□ ときどき　□ 確かめていない　□ 使っていない','□ 受けた　□ まだ','□ ある（何の仕事：＿＿＿＿＿＿）　□ ない　□ 分からない',yn,'答え：＿＿＿＿＿＿＿＿＿＿'];
const TL=[
['tool-check','AIルールの健康診断','8問のアンケートです。ルールが守られているかと、守りにくいところを聞きます。','期日と出す先を書いて、コピーします。答えが集まったら、直してほしいところを伝え、来年の教育とルールにつなげます。',['#gov','1年の中での使いどころを見る'],
 ['しかるためではなく、困りごとを聞くためのアンケートです。','答える期日：[m:答える期日]','出す先：[m:出す先]','部署：＿＿＿＿＿＿＿＿　名前：＿＿＿＿＿＿＿＿',...Q8.map((q,i)=>'?'+(i+1)+'. '+q+'\n'+OP[i])]],
['tool-policy','AIの方針','何のためにAIを使い、何には使わないか。A4で1枚に決めておく紙です。','会社のトップの言葉で埋めて、全員に配ります。年に1回、見直します。',['#gov-add','方針に足したいことを読む'],
 ['会社の名前：[m:会社の名前]','#1. 何のために使うか','わたしたちは、[w:AIを使う目的] のためにAIを使います。','#2. 使わないこと','[w:AIを使わない仕事] には、AIを使いません。','#3. 使ってよいAIと、入れないもの','使ってよいAIは [w:使ってよいAI] です。ほかのAIを使いたいときは、[m:相談する相手] に聞きます。','お客さまの情報、図面、[m:ほかに入れないもの] は、AIに入れません。','#4. 答えの確かめ方','AIの答えはそのまま使わず、人が確かめてから使います。','#5. AIに任せる範囲','送信、注文、削除は、AIだけで進めません。最後は人が決めます。','#6. 困ったとき','情報もれや間違いに気づいたら、すぐに [m:知らせる相手] に知らせます。AIを止める人は [m:止める人] です。','#7. 見直し','年に1回見直します。大きな事故や法律の変更があったときは、その場で一度見直します。','決めた日：[m:決めた日]','役職と名前：[m:役職と名前]']],
['tool-report','役員報告の1枚','「いつ、何の法律が始まるか」と「うちは大丈夫か」を、3か月に1回伝える紙です。','「大丈夫」と書くのは、関係があるかを見た、直した、確かめた人と日を書いた、の3つがそろったとき。1つでも欠けたら「確認中」にします。',['#gov-report','書き終わった見本を見る'],
 ['期間：[m:報告する期間]','報告する人：[m:報告する人]','ひとことで言うと：[w:ひとことのまとめ]','#1. 法規制：いつ、何が始まり、うちは大丈夫か',...[1,2,3].map(n=>`=いつ：[m:${n}行目 いつ]\n何が始まる：[w:${n}行目 何が始まる]\nうちに関係ある？：[w:${n}行目 関係があるか]\n対応（大丈夫・見守り中・確認中）：[m:${n}行目 対応]\n大丈夫と言える理由：[w:${n}行目 理由]`),'#2. 社内の回り具合','ルールの直し：[s:直した件数] 件　中身：[w:直した中身]','教育：[s:対象の人数] 人中 [s:受けた人数] 人が受けた','AIルールの健康診断：[s:対象の部署の数] 部署中 [s:答えた部署の数] 部署が回答','ヒヤリ・セキュリティ：[s:ヒヤリの件数] 件　中身：[w:ヒヤリの中身]','#3. 今日、決めてほしいこと','[w:決めてほしいこと]','提案：[w:提案]']]];
let fi=0;const fld=s=>esc(s).replace(/\[([wms]):([^\]]+)\]/g,(m,k,l)=>`<input id="fld${fi++}" class="${{w:'wd',m:'md',s:'sm'}[k]}" aria-label="${l}"${k=='s'?' inputmode="numeric"':''} autocomplete="off">`).replace(/□ [^　□\n]+/g,'<span class="nw">$&</span>').replace(/\n/g,'<br>');
$('tl').innerHTML=TL.map(([id,t,p,h,l,b])=>`<section id="${id}"><div class="w"><div class="tool"><div><h2>${t}</h2><p>${p}</p><p>${h}</p><button class="btn" type="button" data-copy="${id}">この1枚をコピー</button><p class="st" role="status"></p><p class="lk"><a href="${l[0]}">${l[1]}&nbsp;→</a></p></div><div class="sheet"><h3>${t}</h3>${b.map(x=>x[0]=='#'?`<h4>${esc(x.slice(1))}</h4>`:x[0]=='?'?`<p class="q">${fld(x.slice(1))}</p>`:x[0]=='='?`<p class="row">${fld(x.slice(1))}</p>`:`<p>${fld(x)}</p>`).join('')}</div>${TRIED[id]?`<div class="own"><b>やってみた話</b>${TRIED[id]}</div>`:''}</div></div></section>`).join('');
$('later').hidden=!MINE.length;$('mine2').innerHTML=MINE.map(m=>`<article class="card"><h3>${m.t}</h3><p>${m.p}</p>${m.u?`<a href="${m.u}">くわしく読む&nbsp;→</a>`:''}</article>`).join('');
const flat=n=>n.nodeType==3?n.data:n.tagName=='BR'?'\n':n.tagName=='INPUT'?(n.value.trim()||'＿'.repeat(n.className=='sm'?3:10)):[...n.childNodes].map(flat).join('');
const copyText=id=>[...$(id).querySelector('.sheet').children].map(e=>(/^H[34]$/.test(e.tagName)?'\n':'')+flat(e)).join('\n').trim();
document.addEventListener('click',async e=>{const b=e.target.closest('[data-copy]');if(!b)return;const o=b.nextElementSibling;
 try{await navigator.clipboard.writeText(copyText(b.dataset.copy));o.textContent='コピーしました。メールや文書に貼れます。'}
 catch{const r=document.createRange();r.selectNodeContents($(b.dataset.copy).querySelector('.sheet'));const s=getSelection();s.removeAllRanges();s.addRange(r);o.textContent='自動でコピーできませんでした。紙の中の文字を選んだので、そのままコピーしてください。'}});
// ルールの部屋。Atlasに載っている35の国と地域（2026-12-24に確認）。[名前, 記号, 経度, 緯度]
const A35=[['EU','eu',4,51],['日本','jp',138,36],['米国','us',-98,39],['英国','uk',-2,55],['中国','cn',104,35],['韓国','kr',127.5,37.5],['シンガポール','sg',104,1.3],['カナダ','ca',-106,56],['ブラジル','br',-52,-10],['インド','in',79,22],['豪州','au',134,-25],['台湾','tw',121,23.7],['カンボジア','kh',105,12.5],['ベトナム','vn',108,16],['タイ','th',101,15.5],['インドネシア','id',114,-3],['マレーシア','my',102,4.5],['フィリピン','ph',122,12],['アラブ首長国連邦','ae',54,24],['サウジアラビア','sa',45,24],['トルコ','tr',35,39],['メキシコ','mx',-102,23],['ペルー','pe',-75,-10],['カザフスタン','kz',67,48],['スイス','ch',8,46.8],['イスラエル','il',35,31.5],['チリ','cl',-71,-32],['コロンビア','co',-74,4],['アルゼンチン','ar',-64,-35],['ニュージーランド','nz',173,-41],['南アフリカ','za',25,-29],['ナイジェリア','ng',8,9.5],['エジプト','eg',30,26.5],['ケニア','ke',38,0],['ロシア','ru',95,61]];
$('a35').innerHTML=A35.map(([n,c],i)=>`<a href="https://darari-nu.com/atlas/country/${c}/">${n}</a>`).join('');
$('days').innerHTML=[['2026-08-02','開始ずみ','EU AI法','相手がAIだと知らせること、AIでつくった画像などを見分けられるようにすること。','eu',EC],['2027-01-01','','米国 カリフォルニア州','重要な判断をAIにさせる会社の義務。','us','https://www.cppa.ca.gov/announcements/2025/20250923.html'],['2027-01-17','意見の締切','日本 AI制度の見直し案','11時まで、だれでも意見を出せる。','jp','https://www8.cao.go.jp/cstp/stmain/20261218ai.html'],['2027-03-01','','日本 選挙のAI画像','「AIでつくった」の表示が必要に。','jp','https://www.soumu.go.jp/main_content/001083455.pdf'],['2027-12-02','','EU AI法','採用や教育などに使う、ハイリスクAIの義務。','eu',EC],['2028-08-02','','EU AI法','製品に組みこむ、ハイリスクAIの義務。','eu',EC]].map(([d,n,t,p,c,u])=>{const past=new Date(Date.now()+324e5).toISOString().slice(0,10);return n=='意見の締切'?[d,past>d?'締切ずみ':n,t,p,c,u]:[d,past>=d?'開始ずみ':'',t,p,c,u]}).map(([d,n,t,p,c,u])=>`<li${/ずみ/.test(n)?' class="on"':''}><time datetime="${d}"><b>${+d.slice(5,7)}月${+d.slice(8)}日</b>${d.slice(0,4)}年${n?'　'+n:''}</time><div><h3>${t}</h3><p>${p}</p><p class="lk"><a href="https://darari-nu.com/atlas/country/${c}/">Atlasで読む</a>${X('公式の資料',u)}</p></div></li>`).join('');
$('xc').innerHTML=Object.keys(L).map(k=>`<a class="go" href="#cases-${k.toLowerCase()}"><b>${L[k][1]}の会社</b><span>${inR(k)}件の使い方を見る&nbsp;→</span></a>`).join('');
// 部屋の入口の絵。左の線は、どれもトップの月からのびてきた線
{const f=n=>n.toFixed(1),P=(id,h)=>{$(id).innerHTML=h};
 // ルール：EUを基準に、34の国と地域へ
 const xy=([,,o,a])=>[70+(o+112)/290*620,372-(a+44)/108*330],E=xy(A35[0]);
 P('p-rule',`<path d="M0 396C60 396 ${f(E[0]-150)} ${f(E[1]+10)} ${f(E[0])} ${f(E[1])}"/>`+A35.slice(1).map(c=>{const [x,y]=xy(c),d=Math.hypot(x-E[0],y-E[1]);return `<path d="M${f(E[0])} ${f(E[1])}Q${f((x+E[0])/2)} ${f((y+E[1])/2-d*.2)} ${f(x)} ${f(y)}" class="th"/><circle cx="${f(x)}" cy="${f(y)}" r="5.5"/>`}).join('')+`<circle cx="${f(E[0])}" cy="${f(E[1])}" r="11"/><text x="${f(E[0])}" y="${f(E[1]-20)}" text-anchor="middle">EU</text><text x="${f(xy(A35[1])[0]+13)}" y="${f(xy(A35[1])[1]+2)}">日本</text>`);
 // ガバナンス：12か月を、12の月の満ち欠けで
 P('p-gov',`<path d="M60 416C140 416 220 414 290 400"/><circle cx="290" cy="210" r="190" class="ri"/>`+[...Array(12)].map((_,i)=>{const t=-Math.PI/2+i*Math.PI/6,x=290+Math.cos(t)*190,y=210+Math.sin(t)*190*1,R=27,k=Math.cos(2*Math.PI*i/12),rx=Math.max(.6,Math.abs(k)*R);const lit=i==0?'':i==6?`<circle cx="${f(x)}" cy="${f(y)}" r="${R}"/>`:`<path class="fl" d="M${f(x)} ${f(y-R)}A${R} ${R} 0 0 ${i<6?1:0} ${f(x)} ${f(y+R)}A${f(rx)} ${R} 0 0 ${(i<6)==(k>0)?0:1} ${f(x)} ${f(y-R)}Z"/>`;return `<circle cx="${f(x)}" cy="${f(y)}" r="${R}" class="bg"/>${lit}<text x="${f(290+Math.cos(t)*138)}" y="${f(216+Math.sin(t)*138)}" text-anchor="middle">${i+1}</text>`}).join('')+`<text x="290" y="219" text-anchor="middle" class="big">1年</text>`);
 // 事例：1件が1つの点。塗りの形で、数字の確かさを見せる
 {const o=[...C].sort((a,b)=>Object.keys(K).indexOf(a.k)-Object.keys(K).indexOf(b.k)),n=o.length,O=[74,210],rg=[.2,.33,.47],ct=[Math.round(n*.2),Math.round(n*.33)];ct.push(n-ct[0]-ct[1]);const pt=[];ct.forEach((c,r)=>{for(let j=0;j<c;j++)pt.push([(j/(c-1)-.5)*2*.74,[250,360,470][r]])});pt.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 P('p-case',`<path d="M0 210H${O[0]}"/>`+o.map((c,i)=>{const [t,r]=pt[i],x=O[0]+Math.cos(t)*r,y=O[1]+Math.sin(t)*r*.62,l=`<path class="th" d="M${O[0]} ${O[1]}L${f(x)} ${f(y)}"/>`;return l+{act:`<circle cx="${f(x)}" cy="${f(y)}" r="9.5"/>`,trial:`<circle cx="${f(x)}" cy="${f(y)}" r="9" class="bg"/><path class="fl" d="M${f(x)} ${f(y-9)}A9 9 0 0 1 ${f(x)} ${f(y+9)}Z"/>`,est:`<circle cx="${f(x)}" cy="${f(y)}" r="9" class="bg"/>`,none:`<circle cx="${f(x)}" cy="${f(y)}" r="3.6"/>`}[c.k]}).join('')+`<circle cx="${O[0]}" cy="${O[1]}" r="4"/>`)}
 // ツール集：ひな形3つ
 P('p-tool',`<path d="M0 210H60"/>`+[[-.62,'check'],[0,'text'],[.62,'table']].map(([t,k])=>{const x=60+Math.cos(t)*270,y=210+Math.sin(t)*238,g={check:[0,1,2,3].map(i=>`<path d="M${x-30} ${y-27+i*18}h9M${x-12} ${y-27+i*18}h40"/>`).join('')+`<path class="ck" d="M${x-33} ${y-30}l5 6 11-13"/>`,text:[0,1,2,3,4].map(i=>`<path d="M${x-28} ${y-28+i*14}h${[56,56,34,56,42][i]}"/>`).join(''),table:`<path d="M${x-30} ${y-24}h60M${x-30} ${y-6}h60M${x-30} ${y+12}h60M${x-30} ${y+30}h60M${x-10} ${y-24}v54M${x+12} ${y-24}v54"/>`}[k];return `<path class="th" d="M60 210L${f(x-Math.cos(t)*58)} ${f(y-Math.sin(t)*58)}"/><circle cx="${f(x)}" cy="${f(y)}" r="58" class="bg"/>${g}`}).join('')+`<circle cx="60" cy="210" r="4"/>`);
}
for(const a of document.querySelectorAll('a[href^="http"]')){a.target='_blank';a.rel='noopener'}
new MutationObserver(()=>{for(const a of $('cases').querySelectorAll('a[href^="http"]')){a.target='_blank';a.rel='noopener'}}).observe($('cases'),{childList:true});
globalThis.CASES=C.map(c=>[c.n,c.w+(c.k==='none'||!c.e?'':c.e+'。')]); // トップの文字の月につかう
go();

addEventListener('claude:export',e=>e.detail.setRows('#cases',C.map(c=>({企業:c.n,業務:G[c.g],内容:c.w,使ったAI:c.a,規模:c.z,区分:K[c.k][0],効果:c.e,発表:c.d,調査日:c.v||'2026-12-22',出典:c.u}))));
}
