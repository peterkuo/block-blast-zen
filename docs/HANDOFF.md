# block-blast-zen 交接紀錄

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 施工前查核與適用條件

- **查核日期**：2026-12-26（UTC+8）
- **專案來源**：9 人陪審團公投榜 #017｜方塊消除拼圖 Block Puzzle（對標 Block Blast! / Woodoku）
- **規範依據**：`webapp-kit/AGENTS.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md`、`docs/TASTE.md`（已保留快照 `docs/WEBAPP-RULES.md` 與 `.webapp-kit` 基準）。
- **類別判定**：(C) 全球通用經典益智遊戲（不標記 `data-region`），全裝置（手機直向單手優先，桌機雙欄平衡＋完整鍵盤）。
- **授權界線**：使用者於當次對話明確授權一次完成實作、自動化測試驗收、本機 `git init`（`main`）與首次提交、登記 Local `catalog.mjs` 並釋放鎖；**嚴禁**本對話執行 `gh repo create`、推送 GitHub 或修改 `webApps` 公開清單，統一交由「GH 發布員」單線發布。
- **不適用／暫緩項目**：
  - Siri 捷徑與多份主畫面安裝：純單機遊戲無口述／參數直達需求，不適用（略過 R035/R038）。
  - `Beta` 試作標記：目前頁首顯示 `v001 · Beta`（`version.js` 維持純 `v001`），待日後實機打磨與 5 角色黑盒假人驗貨（Persona QA）畢業後再移除 `Beta`。

## 預覽編號

- 當前版本：`v001`（頁首顯示 `v001 · Beta`，純文字署名 `by TaiOne`）。
- 準備指令：`node tools/prepare-preview.mjs`（產生 `offline.html` 並核對 `version.js`）。
- 尚未有 `origin/main` 遠端，故維持首版 `v001`。

## 歷史版本

- 首發 `v001`，`history/index.json` 為 `[]`、`tools/blocked-versions.json` 為 `[]`。
- `tools/history.mjs` 與 `tools/verify.mjs` 皆已精確放行 `#feedback` 與 `#otherApps` 兩條 TaiOne 固定外部連結；`app.js` 僅使用 `localStorage.getItem/setItem/removeItem` 確保未來歷史封存隔離可通過檢查。

## 正式站瀏覽統計

- 採用 `taione` 共用 GoatCounter 端點 `https://taione.goatcounter.com/count`，限定正式站 `https://peterkuo.github.io/block-blast-zen/` 與 `/block-blast-zen/index.html` 頂層線上可見時統計一次，僅傳固定路徑 `/block-blast-zen/`、標題 `block-blast-zen` 與隨機 `rnd`，排除所有私人參數與遊戲資料。
- 模擬驗證已於 `node --test tools/verify.mjs` 通過；正式站收件須待 GH 發布員上線後核對。

## 共用測試清單（Local）

- 已登記至 `webapp-kit/catalog.local`（`block-blast-zen`，顯示名稱「方塊消除拼圖 Block Puzzle」），待下方完成並驗證刷新結果。

## GitHub 公開目錄與頂端驗收

- **待 GH 發布員執行（尚未建倉、尚未推送）**：
  - 預定儲存庫：`peterkuo/block-blast-zen`（公開、分支 `main`、Pages 來源 `main` 根目錄）
  - 預定正式網址：`https://peterkuo.github.io/block-blast-zen/`
  - 預定英文 About：`Calm, zero-ad 8x8 and 10x10 block placement puzzle with combo streaks. Offline-ready web app.`
  - `tools/directory-names.json` 已填妥全 18 語系名稱（繁中「方塊消除拼圖」、簡中「方块消除拼图」、英文 `Block Puzzle`）。
  - 發布後請投遞 `directory-queue`（`node tools/directory-queue.mjs enqueue block-blast-zen`），由 `webApps` 公關窗口合併收錄。
- 頂端安全區：`--top-gap: clamp(20px, 3.5svh, 48px)` 搭配 `env(safe-area-inset-top)`，已於 `390×844`、`844×390`、`1280×800` 無頭模擬驗證。

## 檔案分工與資料保存

- `index.html` / `style.css` / `app.js`：遊戲主體、木質／亞麻無印視覺、雙欄 RWD、拖曳＋點選＋鍵盤控制、合成音效與狀態管理。
- `locales.js`：18 語系完整介面翻譯（含 `en`、`zh-TW`、`zh-CN` 等）。
- `site.js` / `download.js` / `versions.js` / `sw.js`：PWA 快取隔離、手動更新防護（`canApplyUpdate()` 判斷 `hasActiveGame()`）、GoatCounter、離線下載快捷鍵、歷史版本按需載入。
- `tools/icons.mjs`：純 Node 產生 180 / 192 / 512px 訂製 3×3 拼圖圖示。
- 儲存鍵（皆帶 `try/catch` 與 `schemaVersion: 1`）：`block-blast-zen.language`、`block-blast-zen.prefs`、`block-blast-zen.game.8`、`block-blast-zen.game.10`。

## 驗收結果（本機）

- `node tools/icons.mjs`：已產生 `icons/app-180.png`、`app-192.png`、`app-512.png`。
- `node tools/prepare-preview.mjs`：`Preview v001`（`offline.html` 與來源一致）。
- `node --check`：全 7 支前端 JS 語法零錯誤。
- `node --test tools/verify.mjs`：19/19 通過（含 18 語系、離線單檔與白名單、SW 快取清單、GoatCounter 隔離、歷史封存相容、18 語目錄名稱與零孤兒控件）。
- `node ../webapp-kit/tools/stability-lint.mjs block-blast-zen --strict`：0 error, 0 warn。
- `node ../webapp-kit/tools/stability-smoke.mjs block-blast-zen`：5/5 gates 通過（乾淨載入、損毀儲存自癒、三視窗零溢位、離線操作、連點壓測）。
- 無頭 Edge CDP 端對端驗證（測畢已移除暫存腳本）：桌面 `1280×800`（`scrollH=800`）與手機 `390×844`（`scrollH=844`）全可見控件 Hit-Test 與 ≥ `44px` 觸控合格；無寫死根路徑；0 `console.error` / `pageerror`；起手消行預覽（8 格 `.will-clear`）與消行（+13、×1 連擊、3 圓點）、Undo、拖曳置放（13→17）、重整還原、8×8/10×10 獨立進度、R099 兩段式新局與 Undo Toast、R053/R102 戰績分享摘要（不含 `127.0.0.1`）、`zh-TW`/`de`/`ar`（RTL）＋深色模式、結算卡片、`file://offline.html` 實開互動全部通過。

## 已知限制與下一步

- **實機待測**：iPhone Safari 加入主畫面、觸控拖曳上抬手感（`TOUCH_LIFT_PX = 72`）、Web Audio 解鎖與靜音撥桿行為、Android Chrome 安裝與震動／觸控回饋。
- **下一步**：
  1. 由常駐「GH 發布員」建立 `peterkuo/block-blast-zen`、推送 `main`、啟用 Pages、核對正式站與 GoatCounter 請求，並投遞 `directory-queue`。
  2. 後續若規劃移除 `Beta` 轉正，先執行 5 角色黑盒假人驗貨（Persona QA）並依回饋微調手感與視覺細節。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T11:43:53.933Z
- **GitHub 儲存庫**：https://github.com/peterkuo/block-blast-zen（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/block-blast-zen/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs block-blast-zen --sync --queue` 投遞至 `webApps` 待合批收錄。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
