# 天選之夜 The Chosen Night

[現場主持速查](HOST.md) · [投影與手機操作對照](CONTROLS.md) · [玩法與雙端規格](GAME.md) · [驗收紀錄](STATUS.md) · [投影與手機樣機](prototypes/v2/index.html) · [操作規範](AGENTS.md)

電腦投影，手機選繁中或英文，前半個人競賽，後半由隊長選隊員。**個人榜確認分隊前都可加入。** 最終名單 8–40 人進行選秀，2–7 人同隊試玩。預留約 65 分鐘，依現場討論調整。這個分支可直接建置連線版。公開站使用的版本另見 [STATUS](STATUS.md)。

## A 版「極光觀星台」與 B 版本機比較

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

1. 投影顯示房號及 QR。手機可掃碼或輸入六碼，選語言、暱稱、分隊性別。要更正性別，開局前在原分頁重整，保留暱稱再加入。主持人想玩也用手機加入。請保持主持電腦喚醒。
2. **有人晚到時**，按投影底列的六碼房號展開 QR，再按一次收起，倒數照走。只要還沒完成「確認分隊」且未滿 40 人，都可加入。個人賽從下一個完整回合開始，不補分。席位從下一輪初選開始。個人榜才進房也能參加分隊。
3. 投影看故事、題面與人數。空白鍵收題、揭曉或前進，P 暫停與繼續，也可按畫面下方按鈕。收題前要留意已收人數和在線人數。個人題的應收人數包含原本有資格但暫時離線的人，途中加入的人從下一個完整回合才算。改選只計本輪已初選者。已封存的一般題可以在揭曉前取消，會返還該題用掉的卡並重算比重。
4. 個人榜先核對「待回座」的暱稱。排除離線前會顯示剩餘人數與隊數，排除後無法回原座。系統依最終名單重算可選隊數與男女分配。「確認分隊」成功後，只接受原玩家回座。
5. 隊長優先從個人賽至少兩關交卷的玩家中選出。答錯也算，作廢題不算，同一關只算一次。人數不足先補一關，再補零關。各組低分優先，同分抽籤。隊長每手 8 秒，逾時從合法人選補位。團隊輪流作答，投影下方可換代表。抽卡題答對後由隊長選一張。其餘隊隨機獲得一張。每隊僅一張卡，猜名畫時由當題代表使用。
6. 最後每人自行決定投入積分。已收到的投入即使斷線仍有效，未收到按 0%。用左右翻頁鈕看榜與回放，手機看個人明細。結束房間前自行截圖。多人同時斷線，先按 P 暫停。手機留在原分頁等待自動回座。投影在線人數恢復後再按 P 繼續。不要分享仍在使用的房號。

主機在瀏覽器記憶體判定與計分。Cloudflare Worker 為每房分配獨立的 Durable Object，經加密 WebSocket 轉送訊息。中繼可處理傳輸中的資料，只持久保存主持驗證摘要，不寫入名單、題目、作答或成績。預設只在主持分頁使用 sessionStorage 暫存本場。題庫隨前端公開，適合團契聚會。請用暱稱並避免在畫裡透露個資。

## 現場帶法

開場用「玩法」的第一頁講勝負。先說每人可得 300 分，分隊後每人再加上所屬隊伍的得分，最多 300 分。等到個人榜再講選秀，抽卡題出現才講能力，最後公布暫定榜再解釋投入比例。完整規則見 [GAME.md](GAME.md)。

- **投影演出**由主持電腦播放 35 秒開場、四段過場與 25 秒頒獎，含中文旁白、中文字幕和配樂。手機只顯示提示。右下「選項」可切換聲音。按 P 暫停或繼續，片頭結束可重播。見[帶場口播稿](HOST.md#演出口播)。
- **主持人**的底列中央只有一顆大按鈕，推進時按它或空白鍵。其他功能收在右下「選項」。可在上一關結算時打開「玩法」預告下一關，投影只顯示中文，英文只出現在選了英文的手機上。遊戲中開啟會暫停，關閉後要另外按「繼續」。可用下拉選單切換 13 頁說明。
- **玩家**可在自己手機看目前關卡的說明，保留草選，倒數照走。先確認誰的手機能送出，再一起討論。抽卡題有標記，答對的隊由隊長三選一，沒答對的隊隨機拿一張。「加倍」要在上一題揭曉後宣告。投影底部出現「隊可宣告加倍」時，主持人先問一聲再按下一步。
- **調整時間**在關卡開始前從「選項」按「縮減…1 題」並確認。保留抽卡、分散線索及私人題。縮題不改變關卡上限。已經開始的關卡只能在收題後、揭曉前取消有爭議的題目。

## 斷線或誤按重新整理

- **主持人**在原分頁重新整理會自動恢復同一房號。若離開到別的網頁，在原分頁回到首頁選「回到房間」。進行中的回合會暫停並保留剩餘時間。等投影的在線人數到齊，再按 P 或「繼續」。已收題、已揭曉和最終排名維持原狀。大廳有人待回座時，先等人到齊再開始。
- **防止誤關整個瀏覽器**　開房後、開始前，在大廳從「選項」按「本機備份」並確認，看到 On 才算啟用。重開後請用同一台電腦、同一瀏覽器設定檔及原網址，在首頁按「回到房間」。有多場時先選房號。確認在線人數再繼續。未啟用時請保留原分頁。不要複製主持分頁，離線副本可能停留在舊進度。
- **備份期限與隱私**　從啟用起算 4 小時，重整和回房都不延長。到期後無法再用備份回房，開著的場次仍可繼續。瀏覽器關著時無法清除資料，下次開啟遊戲才會清除。備份只存在本機，不上傳。使用該瀏覽器設定檔的人可接手，同一網站來源的程式也能讀到資料。請只在可信任的電腦使用。瀏覽器不支援跨分頁鎖時仍可開房，無法啟用本機備份。
- **玩家**從背景切回或恢復網路時，手機會向主持人更新個人畫面。連線雖開著卻沒有回應時也會重連。首次連線失敗會自動分散重試，最長約 90 秒。進房後斷線會保留畫面和草稿，自動嘗試回座約 3 分鐘。同一題尚未收題時，斷線期間按下的送件會在恢復後補送。請以「已收到」為準。若最後仍連不上，請核對房號、網路，在原分頁用原暱稱重新加入。玩家自行重整會失去未送出的草稿。
- **收尾**請按「結束房間」清除主持人分頁暫存和本場備份，已連線手機也會清除座位資料。暫存含私人題包、暱稱、性別、作答、畫作和回座憑證。開局前可再按一次「本機備份」關閉並移除備份。換裝置、使用無痕模式、瀏覽器拒絕儲存或空間不足時，無法保證恢復。看到儲存警告時請勿重整或關頁。

## 題庫和私人題包

主持人備課可看[聖經問答 60 題與出題規則](QUESTION_BANK.md)，內含正解、其他選項、出處與避免互相提示的實例。[Hans](https://github.com/hansliang-lyh) 在[題庫擴充 #3](https://github.com/Chien0922/fellowship-games/pull/3) 沿用原有 12 題，增加 48 題。

編題時從[原稿](questions.json)依出處查找[雙語題幹、選項、提示和解釋](src/hans.js)。原稿第一項為正解。主持端開局洗牌一次，回座沿用同一份題目和選項。另見[抽題程式](src/deck.js)、[規格第七節](GAME.md)與[畫作館藏清單](src/art/README.md)。

團契題事前做好即可。主持人在大廳從「選項」按「私人題包」讀取本機 JSON，1–5 題，檔案上限 64 KB，依題數替換選邊站。每欄依序為繁中、英文，每段 1–90 字，每題 2–4 個不重複選項。以下是虛構統計示例。題目和解說會傳給在場玩家，請勿放原始名單、生日或未同意展示的資訊。免核對出席。不匯入也能玩。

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
src/room.js               房間存檔格式、回復時鐘與畫作
src/checkpoints.js        分頁暫存、本機備份、倒數與期限
src/connection.js         手機連線檢查與前景更新
src/relay.js              瀏覽器房間與座位通道
relay/room.js             分隔玩家訊息、限流、斷線清理
relay/worker.js           Cloudflare WebSocket 入口與房間身分核對
wrangler.jsonc            獨立 Worker 的綁定與部署設定
src/engine.js、draft.js    房間判定、分隊、計分、個人資料篩選
questions.json、src/content.js   原稿與資料入口
src/hans.js、deck.js、art/  雙語題庫、抽題、名畫與來源
src/rules.js              投影和手機的分關玩法說明
src/looks.js、report.js    頭像、表情與手機端戰報圖片
src/story.js、cinema.js、stage-art.js  雙語字幕、頒獎順序與投影動畫
src/sound.js、audio/      主持端播放、預錄旁白、原創配樂和音效
src/views.js、graphics.js  投影與手機畫面、方塊、繪圖、馬賽克
src/index.html、style.css  網站入口與響應式排版
prototypes/v2/            主圖、共用舞台樣式與 17 幕離線樣機
prototypes/night.html     舊星盤稿
tests/                    規則與瀏覽器流程，show.mjs 驗證字幕、聲音、略過和回座
build.js                  建置 dist 並附授權資料
.claude/settings.json     Claude Code 開始工作階段時核對作者
.github/claude-author.js   只為已核對的帳號及目前工作樹設定作者
.github/claude-pr.js      辨識 Hans 及 Jason 的同庫主線提案，提示合併時核對署名
.github/workflows/        分支檢查與手動發布工作流程
src/game.js、island.svg    前版檔案，沿用洗牌與畫筆驗證
~~~

## 重跑瀏覽器測試

保持本機 Worker 和 npm start 執行，另開終端機。30 人為同機多個隔離瀏覽器。連線測試預設使用本地的真實 WebSocket。指定 `--local-signal` 時改用同一份路由程式模擬異常。resilience.mjs 一律使用本機模擬。測試輸出在 output/。

正式服務只允許 GitHub Pages 的來源。Worker 有改動時先驗證與部署 Worker，再發布相容的前端。正式服務不提供網頁，開房網址維持不變。部署前確認 Wrangler 的 Cloudflare 帳號、服務名稱與免費額度，不啟用付費。

~~~sh
node tests/worker.mjs
node tests/layout.mjs --short
node tests/layout.mjs
node tests/rules.mjs http://127.0.0.1:4173/
node --test tests/late-entry.test.js
node tests/late-entry.mjs http://127.0.0.1:4173/ --local-signal
# 聚會前另測離頁、遺失關閉通知與無回應。WEBKIT 指向 Playwright 的 WebKit 執行檔。
WEBKIT="$(node -p "require('playwright').webkit.executablePath()")" node tests/late-entry.mjs http://127.0.0.1:4173/ --local-signal --defer-close
WEBKIT="$(node -p "require('playwright').webkit.executablePath()")" node tests/late-entry.mjs http://127.0.0.1:4173/ --local-signal --defer-close --no-pagehide
WEBKIT="$(node -p "require('playwright').webkit.executablePath()")" node tests/late-entry.mjs http://127.0.0.1:4173/ --local-signal --silent
WEBKIT="$(node -p "require('playwright').webkit.executablePath()")" node tests/late-entry.mjs http://127.0.0.1:4173/ --local-signal --freeze
node tests/party.mjs http://127.0.0.1:4173/
node tests/live.mjs 2 http://127.0.0.1:4173/
node tests/live.mjs 30 http://127.0.0.1:4173/
node tests/live.mjs 30 http://127.0.0.1:4173/ heavy
CHANNEL=chrome node --test tests/preview.mjs
node tests/party.mjs http://127.0.0.1:4173/ --local-signal
node tests/live.mjs 2 http://127.0.0.1:4173/ normal --local-signal --recover
node tests/live.mjs 2 http://127.0.0.1:4173/ normal --local-signal --recover --backup
node tests/live.mjs 8 http://127.0.0.1:4173/ normal --local-signal --recover --backup
BASE_URL=http://127.0.0.1:4173/ node --test tests/resilience.mjs
BASE_URL=http://127.0.0.1:4173/ node --test tests/show.mjs
node tests/live.mjs 8 http://127.0.0.1:4173/ heavy --local-signal --play-scenes
node tests/live.mjs 30 http://127.0.0.1:4173/ heavy --recover
node tests/live.mjs 30 http://127.0.0.1:4173/ heavy --local-signal --recover
~~~

若本機三十人重整時靜態檔出現 `ERR_CONNECTION_RESET`，可用下列方式提高本機 HTTP 等候佇列。於專案根目錄先執行 `npm run build`，依序測兩場，結束時按 Ctrl+C。只監聽本機，不使用公網配對。

~~~sh
# 終端機一
python3 -c 'import http.server as h, functools; h.ThreadingHTTPServer.request_queue_size=128; h.ThreadingHTTPServer(("127.0.0.1",4216),functools.partial(h.SimpleHTTPRequestHandler,directory="dist")).serve_forever()'

# 終端機二
node tests/live.mjs 30 http://127.0.0.1:4216/ heavy --local-signal --recover --backup
node tests/live.mjs 30 http://127.0.0.1:4216/ normal --local-signal --recover --backup
~~~

加上 `--play-scenes` 會等六段演出自然結束，檢查主持音軌、手機靜音、冠軍和結尾。預設略過演出，另驗略過後的場景。八人場搭配 `--local-signal --recover` 且未加 `--play-scenes` 時，在頒獎亮出第一筆名次後重整主持頁，對照重整前、復原後及略過後的結算。

加上 `--backup` 會在大廳啟用本機備份並核對結束清除。加上 `--recover` 會讓所有玩家同時加入，在選邊站與經文解碼重整主持頁，核對已收答案、草稿、重連與排名。搭配 `--local-signal` 時會刻意中斷主持人和每五名玩家第一輪的配對。

離線樣機直接開 `prototypes/v2/index.html`。樣機可跳幕，不開真實房間。原版另見 [v0.1.1 的操作說明](https://github.com/Chien0922/fellowship-games/blob/v0.1.1/README.md)。
