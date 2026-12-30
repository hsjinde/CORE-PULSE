---
name: core-pulse-design-system
description: >
  CORE PULSE 專案的設計系統入口，採用 Terminal Editorial 風格（深色／淺色雙主題）。
  當你需要建立任何新 UI 元件、頁面、區塊，或修改現有視覺樣式時，必須使用此 skill。
  它會指向權威文件 DESIGN.md，並列出最容易踩錯的規則與完工檢查清單。
  觸發條件：「加一個元件」「改樣式」「新增頁面」「UI 設計」「視覺風格」「design」「component」
  「card」「button」「hero」「layout」「animation」「color」「terminal」「dark mode」「light mode」
  等任何涉及前端外觀的任務，都應主動使用此 skill 確保設計一致性。
---

# CORE PULSE 設計系統：Terminal Editorial

這份 skill 不複製色票與數值，避免和正式文件各走各的。動手前先讀：

1. [DESIGN.md](../../../DESIGN.md)：視覺系統的權威。至少讀 Theme、Color，以及和這次任務相關的章節。
2. [src/index.css](../../../src/index.css)：token 與共用 class 的實際值。文件和 CSS 不一致時以 CSS 為準，並告訴使用者。
3. [PRODUCT.md](../../../PRODUCT.md)：品牌個性與 anti-references，做新頁面或新區塊時再讀。

## 最容易踩錯的規則

**主題**
- 深色與淺色都是正式主題，每個改動兩邊都要看過。只在深色下檢查，常會漏掉淺色隱形的元素。
- 元件裡不寫死顏色，一律用 `var(--…)`。訊號色的淺色值是另一組，寫死 hex 在白底上對比會不足。
- `/telemetry` 與程式碼區塊（`/ask` 的 `.ask-prose pre`、KeyLogger 頁的 `.kls-pre`）永遠是深色。程式碼區塊裡不要用 `--text-*`，淺色主題下會變成黑字。

**顏色**
- 透明度衍生色用 `color-mix(in srgb, …)`。`` `${color}30` `` 接在 `var()` 後面是無效 CSS，會整條失效。
- 填滿強調色的元素，上面的文字用 `--accent-signature-on`，不要寫 `#fff`。
- 訊號色（`--accent-blue` 等）只用在分類或狀態，同一分類全站同色。純裝飾用 `--accent-signature`。
- `--project-1`～`--project-8` 只給 `#worklog` 看板的色條與色點，不當文字色，順序也不能調。
- `--accent-brass` 只給 Footer。

**形狀與層次**
- 圓角用 `--radius-*`，上限 14px，不做 pill。
- 卡片用 `.tx-card`：髮絲線加底色深淺。不加模糊、彩色光暈，hover 也不位移。
- 區塊標籤用 `.path-label`（`~/skills`），不用大寫寬字距的 eyebrow。
- 會淡出的背景光暈要鋪滿 `100vw`，不能停在 `.site-frame` 的寬度，否則邊緣會出現接縫。

**動態與操作**
- easing 用 `var(--ease-out-quint)`，不要彈跳。transition 寫明屬性名稱，不用 `all`。
- 觸控目標的 44px 規則寫在 `@media (pointer: coarse)`，不用寬度斷點判斷。
- 首頁捲動由 Lenis 接管，回頂端用 `src/lib/lenisController.ts` 的 `scrollToTop()`，不用 `window.scrollTo`。

## 完工檢查

- [ ] 深色、淺色各看過一次，寬度至少涵蓋桌機與 375px
- [ ] 沒有新增寫死的顏色或圓角
- [ ] 內文對比 ≥ 4.5:1，狀態不只靠顏色表達
- [ ] 鍵盤焦點環還在，`prefers-reduced-motion` 下沒有動畫
- [ ] 新增 token、共用 class 或設計規則時，同步更新 DESIGN.md
