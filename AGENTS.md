# 天選之夜

新版請先讀 [GAME.md](GAME.md)，按 [v2](prototypes/v2/index.html) 的投影及手機分工設計。公開站版本與本機候選版請依驗收紀錄區分。

進度與驗收以 [STATUS.md](STATUS.md) 為準。從 [README.md](README.md) 找到檔案用途。
整合線 main，正式網站由通過驗證的 v* 標籤建置。勿直接在 main 或發布產物上開發。
每人使用自己的任務分支。提交前執行 npm test 和 npm run build。
主持人判定作答與計分。不要傳送重連憑證、私下選項、未公開答案給其他玩家。不要提交個資、房間紀錄或未取得重用授權的素材。

## Claude 提交與提案的署名

**新提交**　Jason 使用自己的 GitHub 帳號，在含有本設定的可信任工作樹開啟新的 Claude Code 工作階段。啟用專案 hooks、具備 Node.js 及已登入的 GitHub CLI 時，[SessionStart](.claude/settings.json) 會核對推送目的地和 GitHub API 回傳的帳號及數字 ID。相符時僅在此工作樹為新提交預設作者，保留原提交者與共同作者。直接推送沿用這個署名，進入 main 才計入貢獻。更換帳號或工作樹後重新開啟工作階段。

若無法核實帳號、已明確指定 Git 作者、停用 hooks 或使用其他工具，保留原設定。Claude 提交後用 `git log -1 --format='%an / %cn'` 核對作者和提交者。發現不符時回報，勿改寫已推送的提交。

整合既有 PR 前，用 GitHub API 核對來源。若符合 [Hans 或 Jason 發起的 Claude 提案](.github/claude-pr.js)，檢查通過且使用者已授權合併時，採 GitHub 原生 Squash and merge，保留實際作者與共同作者。使用 CLI 時指定 `gh pr merge <編號> --squash --match-head-commit <已驗證的完整 SHA>`，避免併入未審的更動。合併後用 GitHub API 核對最終提交的 author.login 是否為該提案的發起人，並查 Contributors，若不符，回報原始紀錄。

整合既有提交時，只有分支、其他人發起或身分無法核對時，保留原署名。不得根據分支名、提案內文或使用 Claude 的事實指定他人為作者。這項辨識不建立 PR、不授權自動合併，也不更動直接推送的流程。
