# 天選之夜 The Chosen Night

[現場主持速查](HOST.md) · [投影與手機操作對照](CONTROLS.md) · [玩法與雙端規格](GAME.md) · [驗收紀錄](STATUS.md) · [投影與手機樣機](prototypes/v2/index.html) · [操作規範](AGENTS.md)

電腦投影，手機選繁中或英文，前半個人競賽，後半由隊長選隊員。**個人榜確認分隊前都可加入。** 最終名單 8–40 人進行選秀，2–7 人同隊試玩。按一次開始便會先玩破冰排序，再自動帶完六關。每個計分關先看一題不計分的語音動畫示範，再開始正式作答。需要討論或換座時按 P 暫停。這個分支可直接建置連線版。公開站使用的版本另見 [STATUS](STATUS.md)。

## 開場破冰預覽

這個分支先讓全場玩六題「黃金估價師」再接原片頭。破冰期間不計分，配有中文旁白及音效，舊房保留原流程。題目依據見[設計書](GAME.md#破冰題目依據)。

安裝相依套件後執行 `node prototypes/order-preview.mjs`，以瀏覽器開啟 `output/playwright/order/黃金估價師－有聲版.html`。點「播放全六題」從示範一路看到最後，也可選題、重播、試排、切換手機語言或直接揭曉。聲音內嵌，離線可用。電腦同時看投影與手機，窄螢幕只顯示手機。預覽採範例名單和固定牌序，不開房。遊戲開局時從名單抽四人，再由主持端洗牌。

## 既有原型比較工具

舊版雙機比較工具會占用本機 8789 埠，與下方的本機中繼擇一執行。

**Mac 主持，iPhone 作答。** 使用下段的兩個工作樹，USB 連接一支已配對、啟用開發者模式且解鎖的 iPhone。雙擊 [iPhone 試玩](prototypes/compare/iPhone試玩.command) 選版本。保留終端機視窗，Safari 會自動開啟玩家頁。切換上方兩個席位，用不同暱稱加入，Mac 端按開始。換版本先關閉主持視窗再重開。連線只走已配對裝置的 USB 開發通道，不用掃 QR。iPhone 拔線或重新鎖定後若通道變更請重新開房。

**重跑實機驗收。** 啟動下方比較服務後，從 codex 執行 `node prototypes/compare/phone-test.mjs`。這會開啟 iPhone Safari，測試程式只在自動驗收模式下操作兩個席位，將實機的提交與終榜對回 Mac 主持畫面。測試網頁只替換中繼位置，透過 USB 進入本機房間。

**只用 Mac 比較。**

兩個工作樹同層命名為 codex、claude，各自執行 npm ci --ignore-scripts。Mac 在 codex 內雙擊 [開啟雙版本.command](prototypes/compare/開啟雙版本.command) 或在兩邊 npm run build 後從 codex 執行 `node prototypes/compare/local.mjs ../claude/dist`。[A 版](http://127.0.0.1:4310/compare) 與 [B 版](http://127.0.0.1:4320/compare) 共用本機中繼 8789，六個迴圈位址連接埠分開存放兩套主持和手機分頁狀態。不要同時開 Wrangler。比較頁只供 Mac 使用，沒有開放手機掃碼。每版按主持開房，依序切到兩支手機加入。選項可切換聲音。要同時保留兩局請分頁開啟。
從 codex 執行 `node prototypes/compare/check.mjs 4310` 及 `node prototypes/compare/check.mjs 4320` 驗證加入、作答與揭曉。比較工具不進入 dist。

## 先試一場

現場請用[正式網址](https://chien0922.github.io/fellowship-games/)主持開房。手機用 4G、5G 或 Wi-Fi 掃投影上的 QR，每人可以用自己的網路。雙方都需要能連上網路及 HTTPS/WSS 443。請保持主持頁開啟。

本機開發用 Node.js 24、Python 3、Chrome 及 Wrangler 4。先在專案根目錄執行 `npx wrangler dev --local --ip 127.0.0.1 --port 8789`，再開另一個終端機執行以下指令。

~~~sh
npm ci --ignore-scripts
npm test
npm start
~~~

同機測試開 [主持頁](http://127.0.0.1:4173/)，按「主持開房」。點大廳房號會另開玩家頁，用兩個獨立分頁加入。**127.0.0.1 只能供本機測試，手機掃這個 QR 會連到手機自己。**

1. 投影開房。手機使用 QR 或輸入六碼，填暱稱與分隊性別。可用動物，或拍照、選照片後裁切頭貼。照片會顯示在大螢幕，縮圖經同房通道送給主持端，不寫入房間備份。
2. 主持人按「開始遊戲」。每關首次有說明，讀題完才開放送件。到時自動收題、講解、換題。按 P 可停留，空白鍵可提早執行中央動作。
3. 個人榜鎖定前可再展開 QR 加人。晚到玩家從下一個完整回合開始，席位從下一輪初選開始。分隊前確認人數與隊數，有離線玩家時須先處理。確認後只接受原玩家回座。
4. 團隊分數同額加給每個人。最終同分並列。請在關房前用手機下載自己的戰報。操作和時間見 [現場主持速查](HOST.md)。

主機在瀏覽器記憶體判定與計分。Cloudflare Worker 為每房分配獨立的 Durable Object，經加密 WebSocket 轉送訊息。中繼可處理傳輸中的資料，只持久保存主持驗證摘要，不寫入名單、題目、作答或成績。預設只在主持分頁使用 sessionStorage 暫存本場。題庫隨前端公開，適合團契聚會。請用暱稱並避免在畫裡透露個資。

## 現場帶法

22 人五隊建議預留 70–90 分鐘，交齊可提前換棒，另留報到與存戰報時間。前半各自玩透視方塊、聖經二選一、席位爭奪，後半組隊玩聖經線索猜謎、聖經經典場景和你畫我猜。每關 100 分，題值開場洗牌，全場相同。規則與計分見 [GAME.md](GAME.md)。

主持電腦播放主題配樂、提示音與中文旁白。有人聲時配樂自動降到原振幅的兩成，說完再恢復。選項可一鍵靜音。私人題包只選裝置上的中文語音，缺少時播放通用提示，請自行補讀。投影為中文，手機可切換中英文。玩家在手機看玩法時，計時照走。

## 斷線或誤按重新整理

- **主持人**在原分頁重新整理會自動恢復同一房號。若離開到別的網頁，在原分頁回到首頁選「回到房間」。進行中的回合會暫停並保留剩餘時間。等投影的在線人數到齊，再按 P 或「繼續」。已收題、已揭曉和最終排名維持原狀。大廳有人待回座時，先等人到齊再開始。
- **防止誤關整個瀏覽器**　開房後、開始前，在大廳從「選項」按「本機備份」並確認，看到 On 才算啟用。重開後請用同一台電腦、同一瀏覽器設定檔及原網址，在首頁按「回到房間」。有多場時先選房號。確認在線人數再繼續。未啟用時請保留原分頁。不要複製主持分頁，離線副本可能停留在舊進度。
- **備份期限與隱私**　從啟用起算 4 小時，重整和回房都不延長。到期後無法再用備份回房，開著的場次仍可繼續。瀏覽器關著時無法清除資料，下次開啟遊戲才會清除。備份只存在本機，不上傳。使用該瀏覽器設定檔的人可接手，同一網站來源的程式也能讀到資料。請只在可信任的電腦使用。瀏覽器不支援跨分頁鎖時仍可開房，無法啟用本機備份。
- **玩家**從背景切回或恢復網路時，手機會向主持人更新個人畫面。連線雖開著卻沒有回應時也會重連。首次連線失敗會自動分散重試，最長約 90 秒。進房後斷線會保留畫面和草稿，自動嘗試回座約 3 分鐘。同一題尚未收題時，斷線期間按下的送件會在恢復後補送。請以「已收到」為準。若最後仍連不上，請核對房號、網路，在原分頁用原暱稱重新加入。玩家自行重整會失去未送出的草稿。原分頁遺失時按「取回原座位」，請主持人核對手機配對碼。
- **收尾**請按「結束房間」清除主持人分頁暫存和本場備份，已連線手機也會清除座位資料。暫存含私人題包、暱稱、性別、作答、畫作和回座憑證。開局前可再按一次「本機備份」關閉並移除備份。換裝置、使用無痕模式、瀏覽器拒絕儲存或空間不足時，無法保證恢復。看到儲存警告時請勿重整或關頁。

## 題庫和私人題包

主持人備課可看[聖經問答 60 題與出題規則](QUESTION_BANK.md)，內含正解、其他選項、出處與避免互相提示的實例。[Hans](https://github.com/hansliang-lyh) 在[題庫擴充 #3](https://github.com/Chien0922/fellowship-games/pull/3) 沿用原有 12 題，增加 48 題。

編題時從[原稿](questions.json)依出處查找[雙語題幹、選項、提示和解釋](src/hans.js)。原稿第一項為正解。主持端開局洗牌一次，回座沿用同一份題目和選項。另見[抽題程式](src/deck.js)、[規格第七節](GAME.md)與[畫作館藏清單](src/art/README.md)。

團契題事前做好即可。主持人在大廳從「選項」按「私人題包」讀取本機 JSON，1–5 題，檔案上限 64 KB，依題數替換聖經二選一。每欄依序為繁中、英文，每段 1–90 字，每題 2–4 個不重複選項。以下是虛構統計示例。題目和解說會傳給在場玩家，請勿放原始名單、生日或未同意展示的資訊。免核對出席。不匯入也能玩。

~~~json
[
  {
    "question": ["哪個英文名首字母較常見？", "Which first initial is more common?"],
    "choices": [["J", "J"], ["K", "K"]],
    "explanation": ["J 有 5 筆，K 有 3 筆。", "J occurs five times and K three times."],
    "source": ["虛構示例，忽略大小寫", "Fictional sample, case insensitive"]
  }
]
~~~

## 專案導覽

~~~text
HOST.md                   開場、分關口令、控時與故障處理
CONTROLS.md               Jason 主導的介面操作對照表
GAME.md、STATUS.md         規格及驗收紀錄
QUESTION_BANK.md          主持人查題、選題紀錄與出題規則
prototypes/compare/       Mac 雙版本試玩、迴圈位址中繼與瀏覽器檢查
src/observatory.js        星盤與投影極光動畫
src/app.js                開房、回座、主持控制與手機操作
src/recovery.js、.css      原座位申請、主持核准及配對畫面
src/recap.js              主持端匿名戰報與階段統計
src/room.js               房間存檔格式、回復時鐘與畫作
src/checkpoints.js        分頁暫存、本機備份、倒數與期限
src/connection.js         手機連線檢查與前景更新
src/relay.js              瀏覽器房間與座位通道
relay/room.js             分隔玩家訊息、限流、斷線清理
relay/worker.js           Cloudflare WebSocket 入口與房間身分核對
wrangler.jsonc            獨立 Worker 的綁定與部署設定
src/engine.js、draft.js    房間判定、分隊、計分、個人資料篩選
questions.json、src/content.js   原稿與資料入口
src/hans.js、deck.js、art/  雙語題庫、抽題、場景插圖與舊房來源
src/order.js              破冰排序題庫、洗牌與解答公開時機
src/order-view.js、order.css  破冰投影、手機排序與翻牌
src/html.js               介面文字轉義
prototypes/order-preview.mjs  產生可直接開啟的離線試排頁
src/party.js              六關規則、配分、三段提示、名詞與場景
src/examples.js           六關不計分示範、雙語台詞與畫面
src/conductor.js          讀題、揭曉與自動翻頁時間
src/photos.js             選圖、裁切、記憶體頭貼
src/commentary.js         內建中文語音台詞與解說
voice-build.mjs           將已錄好的 MiniMax 旁白用 ffmpeg 打包並建立索引
src/rules.js              投影和手機的分關玩法說明
src/looks.js、report.js    頭像、表情與手機端戰報圖片
src/story.js、cinema.js、stage-art.js  雙語字幕、頒獎順序與投影動畫
src/sound.js、audio/      主持端播放、預錄旁白、原創配樂和音效
src/media.js              主持端背景下載排程與重試
src/views.js、graphics.js  投影與手機畫面、方塊、繪圖、馬賽克
src/index.html、style.css  網站入口與響應式排版
prototypes/v2/            主圖、共用舞台樣式與 17 幕離線樣機
prototypes/night.html     舊星盤稿
tests/                    規則與瀏覽器驗收，party-night.mjs 跑新房整場
build.js                  建置 dist 並附授權資料
.claude/settings.json     Claude Code 開始工作階段時核對作者
.github/claude-author.js   只為已核對的帳號及目前工作樹設定作者
.github/claude-pr.js      辨識 Hans 及 Jason 的同庫主線提案，提示合併時核對署名
.github/workflows/        分支檢查與手動發布工作流程
src/game.js、island.svg    前版檔案，沿用洗牌與畫筆驗證
~~~

## 重跑瀏覽器測試

一般建置直接使用已附的語音檔。內建題目或台詞變更後，沿用 MiniMax speech-2.8-hd 的 Chinese (Mandarin)_Radio_Host（語速 1.07、音高 -1）。以 `src/commentary.js` 的 script() 逐句錄製，MP3 檔名為台詞 UTF-8 SHA-256 前 16 個十六進位字元。備妥音檔後執行 `node voice-build.mjs 原聲資料夾`，再執行 `npm test` 與 `npm run build`。題目與音檔不同步會使測試失敗。照片和私人題包不參與建置。

以下使用本機靜態服務與 Playwright Chromium。40 個隔離的分頁會同時載入字型，先把本機服務的等候佇列調大。

~~~sh
npm run build
python3 -c 'import http.server as h, functools; h.ThreadingHTTPServer.request_queue_size=128; h.ThreadingHTTPServer(("127.0.0.1",4248),functools.partial(h.SimpleHTTPRequestHandler,directory="dist")).serve_forever()'
~~~

在另一個終端機執行下列指令。發布時可在 GitHub Actions「題庫檢查與遊戲發布」勾選「發布前靜音跑完 22 人五隊實時賽程」，通過後才上傳網頁。22 人測試使用 22 個獨立瀏覽器環境與本機 WebSocket（8789），完整跑到終榜，不安裝模擬時鐘。其他人數預設使用快速流程，另加 `--wall` 可走自然時間。`2 --real` 僅驗證開場到第二題。方塊異常測試另開兩席隔離房，模擬時鐘只用於故障注入。

~~~sh
export CHANNEL=chromium BASE_URL=http://127.0.0.1:4248/
node tests/layout.mjs --party
node tests/rules.mjs "$BASE_URL"
node tests/lobby-assets.mjs
node tests/party-night.mjs 22 --wall
node tests/wall-summary.mjs
node tests/cube-reveal.mjs
BASE_URL=http://127.0.0.1:4248/ node --test tests/recovery.mjs
node tests/party-night.mjs 2 --real
node tests/party-night.mjs 8
node tests/party-night.mjs 40
~~~

舊房的畫面與記分保存在 `tests/layout.mjs --short`、`tests/layout.mjs` 和單元測試。舊版的 `tests/live.mjs`、`tests/show.mjs` 依賴舊賽程及過場，供對照原版本使用。
