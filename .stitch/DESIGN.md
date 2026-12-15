# Design System: CORE PULSE — Terminal Editorial

> **Not the source of truth.** This is the snapshot that was fed to Stitch to generate the mockups
> in `.stitch/designs/`. For anything in `src/`, follow the root [DESIGN.md](../DESIGN.md); where the
> two disagree, the root file wins.

## 1. Visual Theme & Atmosphere
A calm, precise, instrument-grade **Terminal Editorial** aesthetic combining monochrome dark-room engineering hardware with editorial typographic discipline. Built on a near-black canvas with crisp 1px hairline borders, flat layered surfaces, and subtle film grain / horizontal scanline textures. Strictly rejects glassmorphism, heavy blur, colorful glowing gradients, and pill shapes. Color functions strictly as a semantic signal system — never arbitrary decoration — so live status indicators and category signals stand out cleanly against an authoritative grayscale chassis.

## 2. Color Palette & Roles
* **Deep Obsidian Canvas** (#050505) — Primary page background ground across the viewport.
* **Recessed Carbon Surface** (#0A0A0A) — Alternating section background (used for the opaque Project Board section) and elevated panels.
* **Charcoal Instrument Surface** (#0E0E0E) — Tertiary surface layer for secondary controls, terminal insets, and subtle card wells.
* **Flat Card Overlay** (#141414 / translucent white at 4%–8% on obsidian) — Flat instrument-panel card fills without blur or drop shadows; hover shifts subtly brighter (#1C1C1C).
* **Crisp Hairline Border** (#242424 / white at 12% opacity; hover at 26%) — 1px structural framing lines separating cards, rows, and navigation.
* **Pure Signal White** (#FFFFFF) — Signature accent for primary solid buttons, active states, blinking terminal cursors, and high-emphasis actions.
* **Chalk Primary Text** (#F4F4F5) — Primary headlines and high-contrast body text.
* **Muted Steel Secondary Text** (#B0B0B4) — Supporting paragraphs, descriptions, and navigation links.
* **Dim Graphite Tertiary Text** (#949499) — Section path labels (`~/skills`, `~/projects`), timestamps, and telemetry captions.
* **Phosphor Signal Green** (#30D158) — Live operational status dots, availability badges, and healthy metric indicators.
* **Architecture Signal Blue** (#2997FF) — Infrastructure and systems links, core stack highlights, and worklog section icon.
* **Research Signal Purple** (#BF5AF2) — AI and academic research category accent.
* **Warm Amber Orange** (#FF9F0A) — In-progress / CI-CD / notes category accent.
* **Alert Signal Red** (#FF453A) — Error states and destructive warnings only.
* **Warm Brushed Brass** (#F7E2C0) — Reserved exclusively for the Footer closing accent (primary email CTA fill, `~/` footer path prefix, and build date readout) to signal the end of the page.

## 3. Typography Rules
* **Display & Interface Labels:** `JetBrains Mono` — Used for the Hero headline, brand wordmark (`core_pulse_`), navigation links, buttons, numeric readouts (tabular numerals), and lowercase terminal path labels (`~/about`, `~/skills`, `~/work`, `~/projects`, `~/worklog`). Crisp negative tracking (-0.015em) on large display headlines.
* **Section Headlines:** `Space Grotesk` — Clean geometric sans for secondary section headings and project card titles, providing editorial contrast against monospace metadata.
* **Body Copy:** `Inter` (with Traditional Chinese system sans fallback) — High-legibility reading copy for bios, project Problem/Solution/Result narratives, and descriptions. Line length constrained to comfortable editorial measure (≤72 characters).

## 4. Component Stylings
* **Buttons:** Compact right-angle to crisply squared corners (4px radius, never pill-shaped), monospace lowercase labels. Primary solid buttons use Pure Signal White (#FFFFFF) fill with Obsidian (#050505) text, inverting to transparent with a crisp white hairline border on hover. Ghost/outline buttons are transparent with a 1px hairline border. The sole Footer email CTA uses Warm Brushed Brass (#F7E2C0) fill with Obsidian (#050505) text.
* **Cards & Containers:** Flat instrument panels with subtly squared corners (8px radius), 1px hairline borders, and zero elevation drop shadows or colored glow. Hover communicates focus purely through crisp border brightening and subtle surface contrast lift without vertical float.
* **Readout Rows & Lists:** Key-value rows separated by horizontal 1px hairline dividers, pairing monospace keys on the left with right-aligned or wrapped values and external arrows (`↗`), echoing hardware specification sheets.
* **Status Badges & Carets:** Squared micro-badges (4px radius) with a 6px solid signal dot and monospace text. Interactive toggles and active terminal prompts use the `❯` caret convention.
* **Inputs & Toggles:** Flat rectangular controls (4px radius) with 1px hairline borders and 2px solid white keyboard focus outlines.

## 5. Layout Principles
* **Editorial Column Frame:** Centered narrow reading column (max-width 1150px) beneath a full-width sticky 64px top navigation bar, giving generous horizontal breathing room on desktop screens.
* **Full-Bleed Ambient Field:** Subtle monochrome generative signal-line field behind transparent sections, contrasted against an opaque dark surface for the 3-column monthly Project Board.
* **Vertical Rhythm:** Clear section separation via top hairline dividers, consistent `~/section` path labels above every heading, and disciplined whitespace pacing between Hero, About, Bento Grid, Career Timeline, Projects, Worklog Board, and Footer.
