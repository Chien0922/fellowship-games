# 天選之夜 The Chosen Night

[玩法與雙端規格](GAME.md) · [驗收紀錄](STATUS.md) · [投影與手機樣機](prototypes/v2/index.html) · [操作規範](AGENTS.md)

電腦投影，手機選繁中或英文，前半個人競賽，後半由暫時落後的玩家組隊。8–40 人進行選秀，2–7 人同隊試玩。預留約 80 分鐘，依現場討論調整。這個分支可直接建置連線版。公開站使用的版本另見 [STATUS](STATUS.md)。

## 先試一場

使用 Node.js 24、Python 3 及 Chrome，在專案根目錄執行以下指令。

~~~sh
npm ci --ignore-scripts
npm test
npm start
~~~

同機測試開 [主持頁](http://127.0.0.1:4173/)，按「主持開房」。點房號會另開玩家頁，用兩個獨立分頁加入。**127.0.0.1 只能供本機測試，手機掃這個 QR 會連到手機自己。**

現場預演要用大家都能連到的網址。若使用 Mac 的可信任區網，可先執行 `npm run build`，再用 `python3 -m http.server 4173 --bind 電腦的區網IPv4 --directory dist`，將「電腦的區網IPv4」換成該電腦的實際位址。用同一個區網位址的 http 網址及 4173 埠開主持頁才會產生正確 QR。這個測試伺服器只供區網預演，結束按 Ctrl+C。僅在信任的網路使用，不要對外開埠。

1. 投影顯示房號及 QR。手機可掃碼或輸入六碼，選語言、暱稱、分隊性別。要更正性別，開局前在原分頁重整，保留暱稱再加入。主持人想玩也用手機加入。請保持主持電腦喚醒。
2. 開始後鎖定名單。投影看故事、題面與人數。空白鍵收題、揭曉或前進，P 暫停與繼續，也可按畫面下方按鈕。收題前要留意已收人數。已封存的一般題可以在揭曉前取消，會返還該題用掉的卡並重算比重。
3. 個人榜確認隊數與離線席位。隊長每手 8 秒，逾時從合法人選補位。團隊輪流作答，投影下方可換代表。抽卡題答對後由隊長選一張。傳畫缺件使用「重開未交棒」，保留已交的畫。沒有候補時可等原棒回座，或按「略過缺畫隊伍」並確認。缺畫隊本輪 0 分，下一輪重新排棒。開棒前不足兩人的隊伍也會先詢問主持人。
4. 最後每人自行決定投入積分。用左右翻頁鈕看榜與回放，手機看個人明細。結束房間前自行截圖。多人同時斷線，先按 P 暫停。手機留在原分頁等待自動回座。投影在線人數恢復後再按 P 繼續。不要分享仍在使用的房號。

主機在瀏覽器記憶體判定與計分。PeerJS Cloud 負責配對，WebRTC 需允許直連，現場要能上網。未設自有 TURN 或雲端資料庫。同一分頁使用 sessionStorage 暫存本場。題庫隨前端公開，適合團契聚會。請用暱稱並避免在畫裡透露個資。

## 斷線或誤按重新整理

- **主持人**在原分頁重新整理會自動恢復同一房號。若離開到別的網頁，在原分頁回到首頁選「回到房間」。進行中的回合會暫停並保留剩餘時間。等投影的在線人數到齊，再按 P 或「繼續」。已收題、已揭曉和最終排名維持原狀。大廳有人待回座時，先等人到齊再開始。
- **玩家**首次連線失敗會自動分散重試，最長約 90 秒。進房後斷線會保留畫面和草稿，自動嘗試回座約 3 分鐘。同一題尚未收題時，斷線期間按下的送件會在恢復後補送。請以「已收到」為準。若最後仍連不上，請核對房號、網路，在原分頁用原暱稱重新加入。玩家自行重整會失去未送出的草稿。
- **收尾**請按「結束房間」清除主持人分頁暫存，已連線手機也會清除座位資料。暫存含私人題包、暱稱、性別、作答、畫作和回座憑證。勿複製主持分頁或在共用裝置留下場次。關閉分頁、換裝置、瀏覽器拒絕儲存或空間不足時，無法保證恢復。看到儲存警告時請勿重整。

## 題庫和私人題包

公開題在 [src/deck.js](src/deck.js)。每題使用繁中與英文成對的選項，第一個為正解，進房後由房主洗牌。章節與查核方式見 [規格第七節](GAME.md)。畫作出處見 [館藏清單](src/art/README.md)。

團契題事前做好即可。主持人在大廳按「私人題包」讀取本機 JSON，1–5 題，檔案上限 64 KB，依題數替換選邊站。每欄依序為繁中、英文，每段 1–90 字，每題 2–4 個不重複選項。以下是虛構統計示例。題目和解說會傳給在場玩家，請勿放原始名單、生日或未同意展示的資訊。免核對出席。不匯入也能玩。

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
GAME.md、STATUS.md         規格及驗收紀錄
src/app.js                開房、回座、主持控制與手機操作
src/room.js               主持人分頁存檔、回復時鐘與畫作
src/engine.js、draft.js    房間判定、分隊、計分、個人資料篩選
src/deck.js、art/          雙語題庫、名畫與來源
src/views.js、graphics.js  投影與手機畫面、方塊、繪圖、馬賽克
src/index.html、style.css  網站入口與響應式排版
prototypes/v2/            主圖、共用舞台樣式與 17 幕離線樣機
prototypes/night.html     舊星盤稿
tests/                    規則與瀏覽器流程
build.js                  建置 dist 並附授權資料
.github/workflows/        分支檢查與手動發布工作流程
questions.json、src/content.js、game.js、island.svg   前版資料，沿用洗牌與畫筆驗證
~~~

## 重跑瀏覽器測試

保持 npm start 執行，另開終端機。連線測試會使用 PeerJS 配對及本機 Chrome。每次只跑一場，產物在 output/。30 人為同機多個隔離環境。遇到配對服務波動，最後一條指令可分開驗證本機模擬配對與真實 WebRTC 資料通道。這條指令不驗證線上配對。

~~~sh
node tests/layout.mjs
node tests/party.mjs http://127.0.0.1:4173/
node tests/live.mjs 2 http://127.0.0.1:4173/
node tests/live.mjs 30 http://127.0.0.1:4173/
node tests/live.mjs 30 http://127.0.0.1:4173/ heavy
CHANNEL=chrome node --test tests/preview.mjs
node tests/party.mjs http://127.0.0.1:4173/ --local-signal
node tests/live.mjs 2 http://127.0.0.1:4173/ normal --local-signal --recover
node tests/live.mjs 30 http://127.0.0.1:4173/ heavy --recover
node tests/live.mjs 30 http://127.0.0.1:4173/ heavy --local-signal --recover
~~~

加上 `--recover` 會讓所有玩家同時加入，在秘密任務與傳畫途中重整主持頁，核對已收答案、草稿、重連與排名。需要手動重試即判失敗。搭配 `--local-signal` 時會刻意中斷主持人和每五名玩家第一輪的配對。兩人本機復原測試另驗其他玩家回座時的鍵盤焦點、畫布保留、缺畫略過，以及名畫未作答時重整回座的揭曉畫面。

離線樣機直接開 `prototypes/v2/index.html`。樣機可跳幕，不開真實房間。原版另見 [v0.1.1 的操作說明](https://github.com/Chien0922/fellowship-games/blob/v0.1.1/README.md)。
