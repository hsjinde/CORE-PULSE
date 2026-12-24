# DESIGN.md — CORE PULSE

Visual system reference. For strategic context (register, users, brand personality), see [PRODUCT.md](PRODUCT.md).
For the full rewrite rationale and phase log, see [docs/plans/PLAN-terminal-editorial-retheme.md](docs/plans/PLAN-terminal-editorial-retheme.md).

## Theme

**Terminal Editorial** — hairline borders, JetBrains Mono as the display typeface, and flat
instrument-panel cards. Color is a signal system, not decoration: the signature accent is the only
decorative hue, and the semantic palette (blue/green/purple/orange/red/teal/pink) is reserved for
genuine categorization and status — consistent hue per category, never randomized for visual variety.

Two themes, both first-class. Every color is a CSS custom property; nothing about the theme is
hardcoded in a component.

| | Dark (default) | Light — *High-contrast 純白* |
|---|---|---|
| Canvas | `#050505` near-black | `#ffffff` pure white |
| Card layer | translucent white overlay, **lighter** than canvas | opaque grey `#f7f7f7`, **darker** than canvas |
| Signature accent | `#ffffff` | `#000000` |
| Border | white @ .12 | black @ **.18** |

Three consequences of the light theme worth knowing before touching UI code:

1. **Card/canvas separation collapses to 1.07:1.** Dark mode gets depth from a white overlay;
   light mode has almost no fill difference, so *the 1px hairline carries the entire separation*.
   That is why light's border alphas are heavier than dark's — don't "harmonize" them.
2. **The signal palette does not cross over.** The Apple system colors are tuned for dark grounds
   and all fail on white (blue 2.79:1, green 1.87:1, teal 1.74:1). Light mode ships its own
   value-compressed ramp — same hue, same semantics, all ≥6:1 on `#ffffff`. Never reference a
   raw signal hex in a component; always `var(--accent-*)`.
3. **The hierarchy grammar inverts.** Cards are lighter than the page in dark, darker in light.
   Hover always moves *away* from the canvas in both.

### Theme switching

`index.html` runs a synchronous bootstrap in `<head>` that stamps `data-theme` on `<html>` before
any CSS parses — without it the page paints dark then flashes to light. It reads
`localStorage['theme']` first, falling back to `prefers-color-scheme`. [src/hooks/useTheme.ts](src/hooks/useTheme.ts)
owns everything after first paint; the Navbar toggle persists the choice, and once persisted the
system preference is ignored. There is no `@media (prefers-color-scheme)` fallback in CSS — with
JS off the site stays dark, which is the pre-existing behavior.

Token blocks are `:root, [data-theme='dark']` and `[data-theme='light']` — deliberately *not*
`:root`-scoped, so either theme can be re-declared on a nested element. Custom properties inherit,
so setting the attribute alone does nothing; the selector must re-declare.

### Forced-dark islands

Two surfaces stay dark regardless of theme:

- **`/telemetry`** — `data-theme="dark"` on its `<main>`. The phosphor green is `1.9:1` on white;
  the oscilloscope metaphor requires a black panel, the same way a real instrument does.
- **`.prose pre` (code blocks)** — a terminal inset on paper. `rehype-highlight` ships no light
  hljs theme here, so inverting would leave syntax colors unmanaged. Everything inside that block
  hardcodes light foregrounds and must **not** use `--text-*` tokens (`--text-primary` is `#000`
  in light mode and would vanish).

## Page Composition (Home)

Home is wrapped in `.site-frame`: `max-width: 1150px`, centered — a narrow column framing all
content below the (full-width, fixed) Navbar, adapted from the `monogram-terminal-h42` reference
portfolio's `.frame` pattern. Its 1px side hairlines were removed so the full-bleed `SignalField`
background can span the entire viewport width without a visible boundary. Section order:

1. **Hero** — name/role intro, availability badge, CTAs.
2. **About** (`About`) — bio statement + real portrait photo (`about-portrait-img`).
3. **Research** (`Research`) — one card for the IEEE Access paper: problem, method, own part,
   relevance, and the four absolute accuracy figures (no "+N%", the baselines differ).
4. **Projects** — two-column instrument cards (1+2+1: the flagship first card spans both
   columns and starts unfolded, a lone last card also spans both; single column ≤768px), followed by
   a compact `more-projects` list. The header strip carries glyph + index, `~/projects/<slug>` and the status;
   when the card is narrow it drops the `~/projects/` prefix first, then the glyph, so the slug is
   the last thing to truncate (container queries on `.project-term-header`). `~/result` is always
   visible; `~/problem` and `~/solution` sit behind the `❯` toggle. Cards in a row are equal height
   while all are folded; once any card is open the grid switches to `align-items: start`.
5. **Skills** (`BentoGrid`) — terminal card, four skill groups (items still being learned say so in
   the label), AI tools / open-source agent skills, and the self-hosted services list.
6. **Career Timeline** (`WorkTimeline`) — full-width hairline table: year on the left, employer
   and dates on the right, `total experience` readout bar at the bottom (real data).
7. **Project board** (`WorkLog`, `#worklog`) — each month is its own hairline panel.
8. **Footer**.

The former `FeaturedSlider` (auto-advancing placeholder slides) was never mounted and has been
deleted along with its CSS and tokens (`--slide-scrim-*`, `--placeholder-glow/-glyph`,
`--dot-idle/-hover`). `About`'s portrait ships as a pre-graded grayscale WebP
(`src/assets/portrait.webp`) — the grayscale + `contrast(1.05)` is baked in, not a CSS `filter`.

`SignalField` is mounted **once**, in `Home.tsx`, as a viewport-sized `position: fixed` layer
(`z-index: 0`, first in tree order) — not per section. The sections it shows through (Hero,
About, Research, Projects, Bento, Timeline, Footer) carry no background of their own; the body's
`--bg-primary` is the ground. `WorkLog` keeps its opaque `--bg-secondary` and so still covers
the field inside the 1150px column; only the gutters beside it show the field.

## Color

### Base (chroma 0)

| Token | Dark | Light | Use |
|---|---|---|---|
| `--bg-primary` | `#050505` | `#ffffff` | Page background |
| `--bg-secondary` | `#0a0a0a` | `#fafafa` | Alternating section background |
| `--bg-tertiary` | `#0e0e0e` | `#f2f2f2` | Deep surface layer, `.btn-outline` fill |
| `--glass-1`..`--glass-4` | `rgba(255,255,255,.025–.13)` translucent | `#fbfbfb` → `#e4e4e4` **opaque** | Flat card backgrounds (never blurred) |
| `--border` / `-hover` / `-active` | white `.12/.26/.40` | black `.18/.34/.52` | Hairline borders |
| `--text-primary` | `#f4f4f5` (~19:1) | `#000000` (21:1) | |
| `--text-secondary` | `rgba(244,244,245,.70)` (~9:1) | `#3d3d3d` (10.9:1) | |
| `--text-tertiary` | `rgba(244,244,245,.58)` (~6:1) | `#616161` (6.2:1 / 5.8:1 on card) | Smallest safe text |

Light's card layers are **opaque** on purpose: reading surfaces must not let the site-wide
`SignalField` canvas show through.

### Signature accent

`--accent-signature` — the only purely decorative hue. `#ffffff` dark / `#000000` light.
Primary buttons, link hovers, cursors, focus rings, path-label prefixes.
`--accent-signature-on` is its contrast partner (`#050505` dark / `#ffffff` light) and is the
correct token for text sitting on *any* accent fill — the two ramps invert in lockstep, so it
resolves to ≥6:1 in both themes without per-theme branching.

### Semantic signal colors

Light values are ratios against `#ffffff`. Same hue, same meaning — only value is compressed.

| Token | Dark | Light | Meaning | Where it appears |
|---|---|---|---|---|
| `--accent-blue` | `#2997ff` | `#0b5fc7` (6.0:1) | Primary action / links / architecture | Blog eyebrow icon, BentoGrid Core Stack, "Django Mail Server" project |
| `--accent-green` | `#30d158` | `#14702c` (6.2:1) | Status normal / success / health | Hero availability badge, `.status-dot`, CI/CD checkmarks, Security header icon |
| `--accent-purple` | `#bf5af2` | `#7326a8` (8.2:1) | AI / deep technical | BentoGrid "AI Agent Infrastructure", "RNN SPARQL Optimizer" project |
| `--accent-orange` | `#ff9f0a` | `#925000` (6.2:1) | Tutorial / in-progress / CI-CD | CI/CD icon, Blog "個人學習" category |
| `--accent-red` | `#ff453a` | `#b3261e` (6.5:1) | Error / destructive | Form errors, delete actions, chat error state |
| `--accent-teal` | `#5ac8fa` | `#0b6478` (6.8:1) | Inline code | `.prose code` |
| `--accent-pink` | `#ff375f` | `#b3123f` (6.8:1) | No assigned semantic | One Projects card's existing identity colour |

Because these are `var()` and no longer raw hex, **tint/border derivations must use
`color-mix(in srgb, …)`** — the old `` `${color}12` `` hex-alpha concatenation produces invalid
CSS against a `var()` and silently drops the declaration.

Rule: a category keeps the same color everywhere it appears (e.g. Blog's "個人學習" is always
orange). Never assign color for pure visual variety on non-categorical elements.

### Project identity ramp — the documented exception to "color is a signal"

`--project-1` … `--project-8` belong to the `#worklog` project board alone. They are the one
place in the system where **hue carries no meaning**: it is an identity tag, so that the same
project is always the same color. `--project-4` does not mean "in progress" the way
`--accent-orange` does; it means "toeic-flow".

| Slot | Hue | Dark | Light | Assigned to |
|---|---|---|---|---|
| `--project-1` | blue | `#3987e5` | `#2a78d6` | core-pulse |
| `--project-2` | orange | `#d95926` | `#eb6834` | toeic-flow |
| `--project-3` | aqua | `#199e70` | `#1baf7a` | osaka-web |
| `--project-4` | yellow | `#c98500` | `#eda100` | bubble-beam |
| `--project-5` | magenta | `#d55181` | `#e87ba4` | my-note |
| `--project-6` | green | `#008300` | `#008300` | vps |
| `--project-7` | violet | `#9085e9` | `#4a3aa7` | learn-go（2026-12 起，原 agent-skills） |
| `--project-8` | red | `#e66767` | `#e34948` | watchdesk |

Three rules make the exception safe:

1. **Color is redundant, never the carrier.** The project name is written next to the stripe on
   every card. Nothing is identified by hue alone, so a viewer who cannot separate two hues
   loses nothing.
2. **Stripe and dot only — never text.** The light column's aqua / yellow / magenta sit at
   2.82 / 2.17 / 2.69:1 on `#ffffff`. Using them as a text color would break AA outright.
   `.worklog-card-project` is `--text-primary`.
3. **Slot order is not cosmetic.** The ramp came from a validated categorical palette and the
   ordering is what clears the colorblind-separation gate (worst adjacent CVD ΔE 8.4, worst
   adjacent normal-vision ΔE 19.3, all ≥3:1 on the dark card — `--glass-2` over `#050505`,
   worst 3.8:1 for `--project-6`). Reordering or inserting a
   hue invalidates it. There is no slot 9 — ten mutually distinguishable hues at one lightness
   is not achievable, which is why the ramp stops at eight.

The assignment lives in `PROJECT_META` (`src/content/worklog.ts`), not in CSS, so the stylesheet
stays content-agnostic. `tests/content/worklog.test.ts` fails when a project has no slot.

Slot 8 is red and, as of 2026-08, assigned to **watchdesk** — the ramp is now full. This is the
carve-out `--accent-red`'s "error / destructive" reservation requires, and it is narrow: the two are
different values (`--project-8` `#e66767` / `#e34948` vs `--accent-red` `#ff453a`), and slot 8 only
ever appears as a `#worklog` card's left stripe and dot, never on a status, an alert, or a
destructive control. Nothing outside the board reads red as identity, so "red means error"
still holds everywhere else. A ninth project does not get a ninth slot — see rule 3.

**Retiring a project frees its slot.** When a new project needs a color, an old one is retired
instead: `PROJECT_META` sets its `color` to `null`. Its past entries stay in the archive with the
hairline `--border` stripe and dot, and it drops out of the legend. `worklog.test.ts` fails if a
retired project shows up in the board's `BOARD_MONTHS` window — that is a call to un-retire it
and pick whom to swap, not to let it ship grey. In 2026-12 **agent-skills** (one entry, 2026-07)
was retired and slot 7 went to **learn-go**; the slot keeps its hue, so CVD order is unchanged.

### Brass — the Footer's warm accent

`--accent-brass` (`#f7e2c0` dark / `#7a5a1a` light, 6.4:1 on white) is the second purely
decorative hue after `--accent-signature`, and it belongs to the Footer alone. It is lifted from
the `circuit-ledger-h15` reference portfolio, whose canvas is also `#050505` — so the pairing was
sampled against this exact ground, not guessed. The light value is derived the same way the signal
ramp is: same hue, value compressed until it clears 6:1 on `#ffffff`.

It is deliberately **not** in the signal table. Signal colors mean something (blue = action,
green = healthy); brass means "this is where the page ends." That distinction dictates where it may
appear — only on positions carrying no state:

| Allowed | Forbidden |
|---|---|
| `footer .path-label::before` (the `~/` prefix) | `lcp` readout — green/orange **is** the verdict |
| `.btn-brass` fill (the single email CTA) | `edge api` status — green/red/orange is the state |
| `build` date in the readout row | Anything outside `<footer>` |
| `.footer-rule` gradient | |

The `~/` prefix is scoped with `footer .path-label::before`, so the ten section labels above stay
`--text-tertiary`. That contrast is the point: the color shift *is* the signal that the page has
ended, which is why brass must not leak upward into the sections.

### Telemetry page (`/telemetry`) — isolated palette

`--color-carbon-*` (chroma-0 near-black ramp), `--color-beacon-*` (green phosphor ramp aligned to
`--accent-green`), `--color-hairline`, `--color-chalk`, `--color-dim`. Chassis is pure grayscale;
only data channels and status readouts carry hue.

## Typography

| Role | Family | Notes |
|---|---|---|
| Display / headings | `JetBrains Mono` (`--font-mono`) | Hero, nav wordmark, buttons, path-labels |
| Secondary headings | `Space Grotesk` (`--font-heading`) | Section headlines, some card titles |
| Body | `Inter` (`--font-body`) | Paragraphs, descriptions |

`.text-display` clamps `2.75rem`–`5.75rem` (ceiling ≤6rem per typography floor rules), weight 700,
letter-spacing `-0.015em`. CJK headings fall back to system sans automatically; pure-ASCII
headings (Hero) safely use mono directly.

**Path-label convention**: every major section gets a `.path-label` above its heading —
lowercase English section id rendered as `~/skills`, `~/projects`, `~/notes`, `~/security`,
`~/ci-cd`, `~/research`, `~/stats`. Replaces the uppercase-tracked eyebrow pattern.

**Caret convention**: `❯` marks *the current position*, and only that — `.psr-toggle` (the caret
rotates 90° when open) and the BlogPost TOC's active entry. The TOC previously used a 2px
`border-left` accent stripe; side-stripes are banned, and the caret says the same thing in the
site's own grammar. The caret's slot is reserved at all times (`padding-left: 24px`,
`::before` at `opacity: 0`) and only its opacity animates, so changing sections never shifts
the text sideways. On mobile the TOC reflows into a chip row where the whole frame highlights,
so the caret is suppressed there (`content: none`).

## Radius

`--radius-xs` 4px → `--radius-2xl` 14px. **No pill shapes anywhere** — the Blog filter-tab legacy
exception is retired, and so is the last `border-radius: 50%` control, the Footer's three 38px
social circles. They were replaced by `.footer-kv` rows rather than squared off: icon-only circles
also hid *which* account each one pointed at, so the fix was to show the handle, not to change the
corner. The seven `border-radius: 980px` sites in the Blog / BlogPost family (filter
tabs, empty-state reset, category badges, back button, tags, mobile TOC chips) are now
`var(--radius-xs)`, so `/blog/:id` reads as the same instrument panel as the rest of the site.

Every radius in `index.css` is a token. The only literals left are three `2px` hairline details
(scrollbar thumb and friends) that sit *below* `--radius-xs` and are deliberately not tokens.

## Cards

`.tx-card` / `.glass-card` (equivalent, `.tx-card` is the forward-facing name): flat panel,
`var(--glass-2)` background, 1px hairline border, `border-radius: var(--radius-md)`. Hover
brightens background to `--glass-3` and border to `--border-hover` — no blur, no colored glow,
no translateY lift, no gradient border tricks.

`backdrop-filter` survives only on the Navbar sticky header and the Mascot chat panel, both
capped at `--blur-xl` (14px), down from the original 40–60px.

## Buttons

- `.btn-solid` / `.btn-primary`: white fill, near-black text, mono font, right-angle radius.
  Hover inverts to transparent + white border.
- `.btn-outline` / `.btn-ghost`: transparent, hairline border, mono font.
- Semantic exception: a button representing a category (e.g. a Project's "Live Demo" link) uses
  that category's accent color as its fill with `--accent-signature-on` text (**not** hardcoded
  white — the two ramps invert in lockstep, so that token is ≥5.7:1 in both themes). Hover is
  `brightness(1.12)` plus a 1px lift, and nothing else.

  This bullet used to promise a "tinted glow" on hover. It never rendered: the value was
  `` `0 8px 24px ${accentColor}50` ``, and once `accentColor` became a `var()` that string is
  invalid at computed-value time. The dead line is removed rather than repaired — Design
  Principle 2 (儀器的誠實) rules out using blur to fake depth, so a 24px colored glow was never
  the right target.

**`var()` + hex-alpha is the recurring trap in this codebase.** `` `${accentColor}30` `` does not
degrade to a faint tint; `border-color` becomes invalid at computed-value time and falls back to
`currentColor` — which on these buttons *is* the accent, so the border rendered at **full
opacity**, louder than designed, not quieter. Always `color-mix(in srgb, …)`.

## Motion

Easing: `cubic-bezier(0.22, 1, 0.36, 1)` (ease-out-quint) site-wide, replacing the old bouncy
`cubic-bezier(0.34, 1.1, 0.64, 1)`. Card hover no longer lifts (`translateY`); depth comes from
border/background contrast only. `prefers-reduced-motion: reduce` disables all animation
durations globally.

"Site-wide" is now literally true. Three entrance animations were still on Material's
`[0.4, 0, 0.2, 1]` — the Hero `<h1>`, the Navbar drop-in, and the Projects card reveal, i.e. the
first three motions a visitor ever sees. They are `[0.22, 1, 0.36, 1]` now. The unused
`.animate-fade-up` / `.animate-float` helpers (and the `fade-up`, `float`, `shimmer`,
`rotate-slow` keyframes behind them, all zero-reference) were deleted rather than corrected;
`.animate-fade-in` is the only helper still in use and it takes `var(--ease-out-quint)`.

Prefer transitioning named properties over `all`, which quietly animates layout properties too.

## Touch targets

Sized under `@media (pointer: coarse)`, **not** a width breakpoint — a touchscreen laptop and a
tablet with a keyboard are both wide screens with a coarse pointer, and a `max-width` query
misses them. Conversely a mouse user who narrows their window should not get inflated controls.

`.btn-solid` / `.btn-primary` / `.btn-outline` / `.btn-ghost` / `.btn-category` / `.btn-brass` /
`.psr-toggle` / `.scroll-readout` get `min-height: 44px`. `.footer-kv` needs no coarse-pointer rule
at all — its `padding: 12px 0` already measures 44px on every pointer type. Bare text links
(`.footer-nav-link`, `.hero-social-link`) have no box to grow, so they take `padding: 12px 0`
(`13px 0` for the 12px-type hero links) with a matching negative margin — the hit area grows, the layout does not. That trick is only
safe because each one's neighbours sit on the *other* axis (footer nav stacks vertically, hero
socials run horizontally), so expanding vertically can't overlap the next target.

The dense service/skill readouts inside BentoGrid (`mail ↗`, `note-maintain ↗`, …) used to be
18–21px links, left below 44px because padding out ~10 rows would have added real height. The
layout answer (2026-12): each row is now the target — `.bento-row` makes name *and* description
one `<a>`, separated by `--nav-border` hairlines in the same readout grammar as `.footer-kv`. On a
phone the description wraps under the name, so a row is 44–58px on its own; the whole `#skills`
section grew 49px at 375px. With a mouse the rows stay 36px; `pointer: coarse` adds
`min-height: 44px` (with `align-content: center`) only for wide touch screens where the row fits
on one line. Rows without a link (`llm-proxy`, `www`) are `div.bento-row` with identical layout.
The card's remaining bare links (`Train ↗` / `Query ↗` / `skills.sh ↗`) are `.bento-text-link`
and use the `.hero-social-link` padding/negative-margin trick (13px → 44px); the `/telemetry`
entry is `.bento-scope-link` with a coarse `min-height`.

## Back to top

Home is ~9,800px — twelve screens — at 375px, and had no way back up. Rather than stack a
dedicated back-to-top button on top of existing chrome, the ScrollProgress readout in the
bottom-right corner *became* the control: it was already anchored in the thumb zone, already
faded in on scroll, and was already reporting a real number. It was `aria-hidden` with
`pointer-events: none` — a decorative instrument. Now it is a `<button>`. That direction is the
one this site should always take: Principle 2 (儀器的誠實) is satisfied by making the gauge real,
not by adding a second gauge.

Two things it must keep doing: at the top of the page it drops out of the tab order and the
accessibility tree together (`tabIndex={-1}` + `aria-hidden`), so no one can focus a control they
cannot see; and it scrolls via `scrollToTop()` in [lenisController](src/lib/lenisController.ts),
never `window.scrollTo` — Home's scroll is owned by Lenis, which would immediately undo a raw
window scroll. `prefers-reduced-motion` passes `immediate: true` and skips the tween.
[tests/components/scroll-readout.test.tsx](tests/components/scroll-readout.test.tsx) locks all of
that in.

Theme switching transitions `background-color` and `color` on `body` over 240ms — deliberately
*not* a whole-page fade, which makes every element flicker at once and reads worse than an
instant swap.

### SignalField and the two inks

The animated background survives both themes unchanged — the algorithm is identical and only the
ink flips, via `--signal-ink` / `--signal-accent` (stored as `"R, G, B"` triplets because canvas
has no `currentColor`) and `--signal-gain`. A `MutationObserver` on `data-theme` swaps the ink
in place rather than re-running the effect, which would reseed the lines and jump the picture.

`--signal-gain` compensates the light theme (`1.15`). It was fitted against **ΔL\*** — perceived
lightness delta — not WCAG contrast ratio, which compresses on dark grounds and gives the wrong
answer when comparing two themes. At 1.15 the light ink lands at 1.10× the dark ink's perceptual
weight on average; the intuitive-looking 1.45 measures 1.39× and reads visibly heavy on paper.

Conceptually the metaphor changes with the ground: phosphor persistence on a dark tube, a plotter
inking a chart on light paper.

### Decorative dark textures are dark-only

`--texture-strength` (`1` dark / `0` light) scales every decorative `rgba(0,0,0,…)` overlay —
`.noise-overlay` and the Hero and BentoGrid `.scanlines`. Consumers
multiply their own base value: `opacity: calc(0.3 * var(--texture-strength))`.

It must stay `0` in light. These overlays *darken*, which on `#050505` is a near no-op (5 → 4.8,
invisible) but on `#ffffff` is a real change — and because each one is clipped to its own
element (the Hero `<section>`, a single Bento card), the result is a visibly grey rectangle
sitting on a white page, with a hard seam where the next section begins. Dialing them down
doesn't help: the eye reads *edges* far more readily than absolute lightness, so even 1–2%
shows the boundary. Light mode's texture is the `SignalField` instead — full-bleed `100vw`,
no element boundary to reveal. The same reasoning zeroes `--hero-vignette-*`; a vignette exists
to lift a headline off its ground, and `#000` on `#fff` is already 21:1.

Telemetry's own scanlines/grain use Tailwind opacity utilities, not this token — that page is a
forced-dark island and is unaffected either way.

`.grain` and `.noise-overlay` share one pre-baked 128px tiling noise (`src/assets/noise.png`,
grayscale + alpha, 8-level quantised, ~9 kB) instead of an SVG `feTurbulence` data URI, which
the browser re-rasterises on every paint/resize. The inner-`rect` opacities the SVGs carried
(`.55` / `.04`) moved into each consumer's `opacity`.

### Ambient light layers are full-bleed, never frame-width

Any decorative wash that fades out — the Footer's top ambient light, the Hero vignette — must be
laid out like `SignalField`: `left: 50%; width: 100vw; transform: translateX(-50%)`. Never
`width: 100%`, which is `.site-frame`'s 1150px.

The reason is that `radial-gradient(ellipse 60% 100% …)` gives *radii*, not extent: `60%` of a
1150px box is a 690px radius from a centre only 575px from the edge, so the wash is still at ~25%
strength when the box ends and the frame edge becomes a hard vertical seam. That is measurable,
not theoretical — the Footer's `rgba(255,255,255,.08)` wash read 24/255 at centre against a
5/255 page, a 1150×200px lighter rectangle with two hard edges (light mode: Δ26). Sized against
`100vw` the same gradient runs off-screen instead, and the frame edge sees identical values on
both sides.

This is the same rule the frame's removed side hairlines exist for (see *Page Composition*):
the 1150px column is a **content** boundary; nothing in the background layer may reveal it.

`--footer-glow` (dark `rgba(255,255,255,.06)` / light `transparent`) owns that wash. It used to
borrow `--placeholder-glow`, the (since deleted) `FeaturedSlider`'s placeholder-art token —
different purpose, and they should not move together. Light is `transparent` for the reason above: it is a
`rgba(0,0,0,…)` layer, and the Footer is already separated by its `border-top` hairline.

## Known gaps / follow-ups

- `Blog.tsx` (list view) is restyled but not routed anywhere — `App.tsx` only has `/blog/:id`,
  and `Home.tsx` doesn't render `<Blog />`. Pre-existing, unrelated to this retheme.
- Fonts still load from the Google Fonts CDN (now via `<link>` + preconnect in `index.html`, no
  longer a render-blocking `@import`); local vendoring remains optional and not done.
- `--tracking-ultra` / `--tracking-wider2` tokens are unused leftovers from the old eyebrow
  pattern; harmless, not cleaned up.
- `About`'s portrait is a real photo; `WorkTimeline` carries real job history.
- Footer readouts are live values: `Built` is injected at build time (`__BUILD_TIME__` via Vite
  `define`), `LCP` is measured per visit (PerformanceObserver), and the status light pings
  `/api/health` in production (`local dev` in dev).
