---
title: 我的技術棧
category: skills
tags: [nlp, llm, rag, python, go, docker]
sensitivity: public
---

## NLP 與 LLM

- **Python** 是主力語言，研究、資料處理和 LLM 應用都用它
- **詞嵌入與模型訓練**：研究所用 TensorFlow／Keras、GloVe、BERT 訓練多標籤分類模型
- **LLM 應用**：watchdesk 用 LLM 寫異常摘要，並用程式檢查摘要裡的每一項判斷有沒有依據；這個網站的 /ask 是 SSE 串流的 LLM 對話
- **RAG**：my-note-web 的筆記問答用關鍵字檢索加 Workers AI。向量檢索還在學，沒有上線的作品
- **prompt 設計**：系統提示、回答範圍限制、要求模型附依據

## 後端與資料

- **Python**、**SQL**、**SQLite**（watchdesk 的歷史紀錄、Cloudflare D1）
- **Go**：學習中，目前在練基礎語法，還沒有用 Go 完成的作品
- **C / C++17**：曾使用 ISO C++17、Winsock2 與 Win32 API 開發 Windows 一對多 Client-Server 研究專案 KeyLogger-Server（含自訂二進位封包協定、多執行緒與 GDI 截圖，詳見 `/projects/keylogger-server`）
- **Docker**、**Linux**（本機用 WSL2，另外維運一台 VPS）、GitHub Actions

## 前端

- **React**，自己的作品需要介面時使用

## 其他

- **AI 安全**：資料送進 LLM 前先遮蔽敏感資訊；/ask 會過濾角色切換標記、限流，並限制回答範圍
- **資安基礎**

## AI 工具

- 日常用 Claude Code 開發，會把工作分給多個 agent，也使用 MCP 連接器接 GitHub、Cloudflare 等服務
- 寫過四個開源 Claude Code skills：server-security-audit、cloudflare-use、ui-fix-verify、note-maintain，都上架 skills.sh

## 正在補的

Go、向量資料庫與向量檢索、GPU 加速。這些我還沒有完整作品，被問到會照實說。
