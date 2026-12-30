# 逐風盃・跆拳道對打賽

Codex × Firebase 即時計分系統 — 第 16 題  
作者：資通四勤 121271041 張峻曄  
版本：v1

## 網址（已部署 GitHub Pages）

- 觀眾頁：<https://huahuanome.github.io/taekwondo/>
- 計分台：<https://huahuanome.github.io/taekwondo/score.html>
- 測試頁：<https://huahuanome.github.io/taekwondo/test.html>
- 原始碼：<https://github.com/huahuanome/taekwondo>

計分員帳號：scorer@just.example；密碼請使用老師統一規定的密碼。

## 架構

```mermaid
flowchart LR
    A[計分台 score.html] -->|電子郵件登入| B[Firebase Authentication]
    B -->|登入身分| A
    A -->|db.js runTransaction| C[(Firebase Realtime Database)]
    C -->|db.js onValue| D[觀眾頁 index.html]
    C -->|db.js onValue| A
    E[rules.js 純函式] --> A
    E --> D
    E --> F[test.html]
```

靜態 HTML/CSS/JS 放在 GitHub Pages，不需要伺服器或建置工具。按下計分按鈕後，db.js 使用根路徑交易同步寫入事件、比分摘要及場地狀態。交易使用最新快照重試，避免並行操作的分數遺失。觀眾以 onValue 接收資料變更；.info/connected顯示連線狀態，離線保留目前畫面、禁止計分寫入。

SDK：官方模組化 Firebase JavaScript SDK 13.5.1（2026-12-14 官方穩定版）；gstatic CDN 固定版本，無第三方依賴。

## 資料結構

| 路徑 | 內容 |
|---|---|
| /meta | 賽事名稱、運動種類、資料版本、最後更新時間 |
| /teams | 四隊假名、選手假名 |
| /matches/m1–m7 | 階段、雙方 ID、場地、狀態、比分摘要與各回合比分、犯規、勝方、獲勝方式 |
| /events/m1–m7/e00000001… | 每次動作的類型、方位、時間、比賽代號；依序重播 |
| /courts/c1、c2 | 場地名稱及進行中的比賽代號 |

排名、勝敗場數及得失分不儲存，而是 standings() 由已結束循環賽重新計算。事件與場地一致性在 tournament.js 維護。

## 安全性與 Firebase 設定

已建立 Spark 專案 taekwondo-121271041、新加坡資料庫、計分員帳號及 Web App；config.js 已填入實際設定。資料庫安全性規則已發布，僅指定計分員可寫入。已在主控台匯入示範賽程：四隊、兩場地、六場循環賽，包含兩場結束及一場進行中。

1. 用個人 Gmail 開啟 [Firebase Console](https://console.firebase.google.com/)，建立免費 Spark 專案（不啟用 Gemini、Analytics）。
2. 建立 Realtime Database，位置新加坡，鎖定模式。
3. Authentication 開啟電子郵件／密碼登入，在使用者新增計分員帳號，密碼使用老師統一規定的密碼。
4. 專案設定 → 一般 → 新增 Web App；複製 firebaseConfig，確認包含 databaseURL，填入 config.js。
5. Realtime Database → 規則：整份貼上 database.rules.json 並發布。
6. Authentication → 設定 → 已授權網域：若需要，加入 huahuanome.github.io。

安全性規則允許所有人讀取，寫入必須 auth != null 且 UID 為指定計分員，並驗證比賽狀態只能是未開始、進行中、已結束。這是課堂指定的練習模式，公開可讀，只有指定的測試計分員可寫；切勿放入真實個資或正式賽事資料。firebaseConfig 是公開 Web App 識別資料，不是登入密碼；前端程式不儲存計分員密碼。

## 計分規則

- 拳擊軀幹 +1、踢擊軀幹 +2、踢擊頭部 +3。
- 扣分：該方犯規次數 +1、對手得分 +1；累計五次立即犯規勝。
- 三回合累積得分；第二回合結束之後（包含結束該回合當下）分差至少 12 分立即分差勝。
- 三回合結束由分數高者獲勝。
- canApply() 檢查非法動作；replay() 走完事件還原整個狀態；describe() 產生觀眾資訊；standings() 計算排名；roundRobin() 建立六場。
- 假設：題目未指定三回合平手處理，採延長回合先得分者勝（含對手犯規送分）。同一動作同時造成犯規勝與分差勝時，犯規勝優先。排名依勝場、累計分差、總得分、隊伍代號排序。循環賽完成前晉級為暫定。下一場地依待開賽程排列預覽，可由計分員實際指定。
- 已結束禁止新增事件；重開需選空場地，會撤回造成結束的最後動作，然後可復原或繼續。若決賽已產生，需先撤回尚未開始的決賽才可重開循環賽，避免排名改動與決賽名單不一致。

## 測試紀錄

已執行 Node.js 及 GitHub Pages 線上 test.html 自動測試：均為 23 項通過、0 項失敗。已開啟正式觀眾頁確認 Firebase 顯示已連線，讀取到兩場完成、一場進行中（M3 3:1），計分台登入頁也可開啟。test.html 使用同一測試集，包含老師指定三項驗收、邊界條件、復原、排名及賽制。

| 驗收 | 狀態 |
|---|---|
| 按一次「扣分」，是對手加 1 分 | 自動測試通過 |
| 第二回合結束領先 12 分，分差勝 | 自動測試通過 |
| 第五次扣分判對手獲勝 | 自動測試通過 |
| 雙視窗跨裝置即時同步 | 待計分員登入後雙視窗實測 |
| 手機離線再恢復 | 待手機實測 |
| 未登入不能寫入 | 主控台已發布安全性規則，待網站實際操作驗證 |

### 本機預覽

在資料夾中執行 `python -m http.server 8080`，於瀏覽器開啟 http://localhost:8080/test.html（不需要 Firebase）。也可執行 `node tests.js`。config.js 未填時觀眾頁只有明確標示的唯讀預覽，計分台不會假裝登入或同步。

### 線上驗收

1. 設定 Firebase 並部署（GitHub Pages → Deploy from a branch → main、根目錄）。
2. 電腦開 score.html 登入，重設示範資料，另一視窗開 index.html。
3. 開始 M1、紅方扣分一次，藍方 +1；重開或使用其他場次逐項測試：第二回合結束時紅方四次頭部踢擊形成 12 分分差；連續五次扣分驗證犯規勝。
4. 驗證觀眾頁無需重新整理；手機開飛航模式顯示離線，恢復後補上比分。
5. 六場循環賽全部打完，產生決賽，確認名單；測試完再重設示範資料，留下至少兩場已結束、一場進行中。
6. 測試已登出的瀏覽器寫入應被拒絕。不要以開放所有人寫入的方式排錯。
