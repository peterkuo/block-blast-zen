# block-blast-zen 專案規則

此為獨立的 GitHub Pages Web App（9 人陪審團公投榜 #017｜方塊消除拼圖 Block Puzzle），採純前端靜態架構、零後端、免登入、零廣告。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案具體例外優先。協作與交接使用繁體中文（台灣）。

- 每次施工先依共用開工流程檢查規範更新，再依序閱讀 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（必先完整讀完第一、二層，絕不擅改真人原話與憲法）、`docs/RIGHTS.md` 與 Git 工作區。
- 開發期／Beta 期於頁首版號顯示 `v001 · Beta`（`version.js` 維持純 `v001`），署名純文字 `by TaiOne`（R042），問號底部保留意見許願箱與公開清單連結，離線單檔精確白名單僅放行此兩條 TaiOne 連結。
- 版號採三位數補零；`localStorage` 僅使用 `.getItem`、`.setItem`、`.removeItem` 且全部包在 `try/catch`（配合 `tools/history.mjs` 歷史單檔隔離與 Safari 容錯）。
- 預覽與發布指令：`node tools/prepare-preview.mjs`、`node --test tools/verify.mjs`、`node tools/preview.mjs`；**新 App 首發遵守 GH 單線發布解耦規範**，本機驗收與 `main` 首次提交完成後交由常駐「GH 發布員」單線建倉、推送與啟用 Pages。

## 本專案特有需求與類別

- **語言與地區分類**：屬 **(C) 全球通用經典益智遊戲**（無硬地區／法規限定，公開清單不加 `data-region`），支援完整 18 語系 UI 與 18 語系 `tools/directory-names.json`。
- **核心設計取捨（80/20 純淨核心）**：對標 Block Blast! / Woodoku，移除強制影片廣告與假排行榜，保留 8×8（預設）與 10×10 雙棋盤（各自獨立存檔與最高分）、三塊置放消除、3 步連擊倍率寬限窗（附 3 顆圓點視覺提示）、全清 +300 加分、12 步 Undo 復原、雙操作（觸控拖曳上抬防遮擋＋點選置放＋鍵盤操作）、消行預覽與可關閉之純合成木琴音效。
- **R053 分享歸類**：屬**互動／計分挑戰型遊戲**，分享按鈕置於主頁操作列與結算畫面（Game Over），輸出可讀戰績摘要（含棋盤尺寸、分數、最高分、消行數與最高連擊）。
- **R100 頂列減肥**：主頁頂列僅留產品名稱、`v001 · Beta by TaiOne` 與 `?` 說明按鈕；語言選單 `#language`、棋盤尺寸、音效、外觀主題與消行預覽全收折於 `?` 頂端設定區。
- **R099 破壞性保護**：進行中有進度時點擊「新局」採兩段式確認（3.5 秒逾時復原），且開新局後提供 4.2 秒 Top Layer Undo Toast 救回上一局。
