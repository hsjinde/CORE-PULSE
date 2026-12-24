---
title: 我的代表專案
category: projects
tags: [projects, portfolio]
sensitivity: public
---

## 碩士研究 — Enhancing SPARQL Query Performance With Recurrent Neural Networks

- 發表於 **IEEE Access**（Vol. 11, 2023, pp. 92209–92224, DOI: 10.1109/ACCESS.2023.3308691），我是共同作者（第三作者）
- 問題：知識圖譜要用 SPARQL 才查得動，多數人不會寫。論文讓使用者直接用英文問句查 DBpedia
- 方法：把問句轉查詢當成多標籤分類，每一種 RDF triple 是一個標籤。用 Python（TensorFlow／Keras）訓練 LSTM／Bi-LSTM 分類器，輸入 GloVe、BERT 與詞性嵌入，比較 Binary Relevance（BR）與 Classifier Chains；再提出 Ensemble BR，用另一個模型學標籤之間的關聯
- 分工：第一階段的實體標註（Entity Type Tagger）是和研究所同屆一起做的；第二階段由我完成，包含多標籤模型的訓練，以及用預測結果產生 SPARQL、查詢並篩選答案
- 結果：Ensemble BR 在 QALD-7／8／9 與 LC-QuAD 的查詢結構預測準確率是 82.6%／93.94%／76.82%／76.1%（各取 GloVe 與 BERT 中較高的結果）。LC-QuAD 上比單獨用 BR 的 64.1% 高 12 個百分點，比前作 LP 的 75.5% 高 0.6 個百分點
- 和 RAG 的關係：兩者都要先弄懂問題、找到對的資料，再組出答案。當時查的是知識圖譜，現在查的是文件
- 論文：https://ieeexplore.ieee.org/document/10230082

## watchdesk — 郵件主機的巡檢工具（Python + LLM）

- 放在自架郵件主機上的唯讀巡檢工具，由 systemd timer 每五分鐘跑一次，和上一次的結果比較；它是命令列工具，不是網站
- 起因：fail2ban 顯示正常，實際上漏算了大部分登入失敗，看狀態或儀表板查不出來
- 做法：用三種獨立的方式計算登入失敗，數字對不起來就示警。規則先觸發才呼叫 LLM 寫摘要；LLM 摘要裡的每一項判斷都要附依據，沒有依據的會刪掉，因果推論只標成假設
- 隱私：IP、信箱和主機名稱在送給 LLM 或 Discord 前會換成代號，再由另一支獨立的檢查確認沒有殘留的 IP、信箱和路徑
- 技術：Python、SQLite、OpenAI 相容 API、systemd、GitHub Actions；Docker Compose 只用在整合測試
- 結果：用當時的日誌重播，212 筆登入失敗中有 210 筆是原本的規則看不到的，工具能抓出這個落差
- 程式碼：https://github.com/hsjinde/watchdesk

## my-note-web — Obsidian 筆記發佈平台

- 把我的 Obsidian 筆記庫變成公開網站（note.19980803.xyz），單一 Cloudflare Worker（Hono）同時服務 React SPA 與 API
- GitHub webhook 增量同步至 KV 並重建索引；線上編輯透過 GitHub Contents API 自動 commit 回 vault
- AI 問答是用關鍵字檢索的 RAG：比對標題、標籤和摘要，挑出最多四篇筆記，交給 Workers AI 只根據這些內容回答；目前沒有用 embedding 或向量檢索；問答需要登入，只有我自己使用
- 私有目錄以白名單隔離，不會出現在公開頁面與 API

## TOEIC Flow — 多益每日練習

- 把自己整理的多益筆記做成每天約十五分鐘的練習，手機和電腦的進度會同步
- build 時把 Markdown 解析成靜態題庫；作答紀錄先存瀏覽器，再同步到 Cloudflare D1（SQLite）；複習時間用間隔重複（SRS）安排
- 69 章文法筆記，共 1035 題文法題，並有查重工具擋掉重複題目
- 程式碼：https://github.com/hsjinde/TOEIC-Flow

## Discord AI 助理

- 在自己的 VPS 上部署開源的 agent（先後用過 OpenClaw 和 Hermes Agent）並接到 Discord；agent 本身是開源專案，部署、設定和同步腳本是我做的
- 每日同步腳本會更新筆記庫和旅遊行程兩個 repo：沒有變更就不發通知，遇到衝突會停下來等人處理
- 設定檔每天備份，密鑰不進 repo

## 開源 Claude Code Skills

自己寫、自己每天在用的四個 AI agent 工具，全部開源在 GitHub，並上架到 skills.sh：

- **server-security-audit**（github.com/hsjinde/server-security-audit-skills ｜ skills.sh/hsjinde/server-security-audit-skills）：對 Docker Linux 伺服器做可重複的唯讀安全掃描——容器盤點、防火牆 / SSH / fail2ban 體檢、Postfix + Dovecot 登入與寄信活動分析。源自一次真實的事件應變：當時抓到 fail2ban filter 對長達數小時的暴力破解完全沒反應、mail server 連登入日誌都沒開，這些教訓都內建成檢查項目。附「哪些可自動修、哪些必須先問過」的安全政策。
- **cloudflare-use**（github.com/hsjinde/cloudflare-use-skill ｜ skills.sh/hsjinde/cloudflare-use-skill）：讓 AI agent 安全快速操作 Cloudflare D1 / R2 的 skill——繞開 shell 與 wrangler、直接打 REST API，零設定自動探測資料庫與 bucket，解掉 Windows PowerShell BOM 亂碼與 wrangler 冷啟動慢的實戰痛點。
- **ui-fix-verify**（github.com/hsjinde/ui-fix-verify ｜ skills.sh/hsjinde/ui-fix-verify）：強制 AI 的 UI 修改走「量測 → 改 → 截圖驗證 → 回報」流程——解決 AI 改完 CSS 就宣稱完成、實際還是歪的老問題。把「太高了」這種主觀描述轉成具體像素數據，改動前先建 checkpoint commit 可一鍵退回，手機版 375px 強制驗證。
- **note-maintain**（github.com/hsjinde/note-maintain ｜ skills.sh/hsjinde/note-maintain）：Obsidian 筆記庫的自動化維護——健康檢查（孤立頁面、斷裂連結、過時內容）、安全修正、消化網頁剪藏、規則同步、記錄日誌一次跑完。能自動修的直接修，需要人工決策的收成編號清單，減少往返。

## 自架郵件系統

- 在對外的 VPS 上用 Docker 自架完整郵件服務：Postfix（SMTP）+ Dovecot（IMAP/POP3）+ OpenDKIM（簽章）+ Django（管理層）+ nginx + certbot（自動 TLS）
- **真的能寄信**：你現在寄一封信到 ethan@19980803.xyz，它就會進到這套系統的收件匣，那是我每天在用的信箱
- 部署在真實環境、長期穩定運行：通過 SPF / DKIM 驗證，對外寄得出、不被退信也不落垃圾桶
- 親手維運：管理後台 postfix-manager.19980803.xyz 掌握帳號與收發狀態
- 程式碼開源：https://github.com/hsjinde/mail-server

## 自架 LLM API 代理

- 這是 API 代理，不是自己跑模型。在 VPS 上部署維運開源專案 **CLIProxyAPI**（github.com/router-for-me/CLIProxyAPI，不是我開發的，我負責部署、設定與維運），跑在 cli.19980803.xyz，統一管理各家 LLM API
- 管理介面：cli.19980803.xyz/management.html
- 這個網站 /ask 的「大腦」就接在上面——你現在如果在跟我對話，流量就是走這條

## Osaka-web — 旅遊儀表板

- 和風紙質風格的大阪行程網站（osaka.19980803.xyz）：內容來自 Obsidian vault，經 Zod 驗證的 markdown 資料管線建置
- 收藏與待辦狀態存 Cloudflare D1 跨裝置同步；vault push 後自動觸發重建，雙平台（Cloudflare Pages + GitHub Pages）同步部署

## CORE PULSE — 這個網站

- **前端**：React 19 + TypeScript + Vite，Terminal Editorial 風格設計系統（近黑底、髮絲線邊框、JetBrains Mono）
- **後端**：Cloudflare Pages Functions，全部跑在邊緣；D1 現在只剩 /ask 的每日限流表（原本的文章資料庫、發文 CLI 與 SEO middleware 已隨自有 blog 一起拆掉，筆記統一交給 my-note-web）
- **AI**：/ask 頁面是 SSE 串流的 LLM 對話，後端接我自架的 CLIProxyAPI，含每日限流、輸入清洗與 prompt guardrails
- **維運**：GitHub Actions CI/CD，push 到 main 自動部署；tsc / eslint / vitest 過了才 build，另有 Playwright e2e 守 SEO、無障礙對比度與淺色模式
- **網址**：https://19980803.xyz

## KeyLogger-Server — Windows C++17 一對多通訊與監控研究專案

- 使用 **ISO C++17**、**Winsock2** 與 **Win32 API**（Visual Studio）實作的一對多 Windows Client-Server 通訊架構（研究與教育用途）
- 自訂二進位封包協定（`PacketType` + `htons`/`htonl` 網路位元組序 + 串流運算子重載與邊界檢查）
- Server 端分離互動式控制選單與 `AcceptConnections` / `HandleClient` 多執行緒管理，依來源 IP 歸檔紀錄與 BMP 截圖
- Client 端實作斷線 5 秒自動重連、`std::mutex` 保護共用日誌讀寫、Win32 GDI 螢幕截圖與 5000-byte Base64 分塊傳輸
- 因 GitHub 倉庫設為 Private，於本站 `/projects/keylogger-server` 頁面展示系統架構、封包協定與關鍵程式碼作為 C++ 開發經驗佐證
