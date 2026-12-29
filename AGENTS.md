# 天選之夜

新版請先讀 [GAME.md](GAME.md)，按 [v2](prototypes/v2/index.html) 的投影及手機分工設計。公開站版本與本機候選版請依驗收紀錄區分。

進度與驗收以 [STATUS.md](STATUS.md) 為準。從 [README.md](README.md) 找到檔案用途。
整合線 main，正式網站由通過驗證的 v* 標籤建置。勿直接在 main 或發布產物上開發。
每人使用自己的任務分支。提交前執行 npm test 和 npm run build。
主持人判定作答與計分。不要傳送重連憑證、私下選項、未公開答案給其他玩家。不要提交個資、房間紀錄或未取得重用授權的素材。

## Claude 提案的署名

整合既有 PR 前，用 GitHub API 核對來源。若符合 [Hans 發起的 Claude 提案](.github/claude-pr.js)，通過審查、測試且使用者已授權合併時，採 GitHub 原生 Squash and merge，保留實際作者與共同作者。使用 CLI 時指定 `gh pr merge <編號> --squash --match-head-commit <已驗證的完整 SHA>`，避免併入未審的更動。合併後用 GitHub API 核對最終提交的 author.login 及 Contributors，若不符，回報原始紀錄。

只有分支、其他人發起或身分無法核對時，保留原署名。不得根據分支名、提案內文或使用 Claude 的事實指定他人為作者。這項辨識不建立 PR、不授權自動合併，也不更動直接推送的流程。
