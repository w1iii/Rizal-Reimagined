# Design System

Status: proposed. User approved supplied HTML as planning baseline, not final rendered design.

## Reference analysis

Available: `rizal-design-concept.html` (386,139 characters, mostly inline SVG paths) and functional DOCX. Missing: original `design-reference.png` and optional `rizal-design-preview.png`. Analysis below comes from source structure/CSS, not a claimed visual inspection of missing images or browser rendering.

HTML establishes:

- Centered 1440px publication with 54px desktop gutters and parchment page.
- Double-rule masthead, compact serif brand, uppercase sans labels and horizontal navigation.
- Compact 48px “A life beyond borders.” headline and date-range issue stamp.
- One bordered atlas supplement: map heading/filters, wide map, fixed 280px dispatch column.
- Muted world landforms, fine geographical grid, burgundy pins, rectangular labels, compass rose.
- Timeline beneath map/panel, controls beside six chapter milestones.
- Three literary-style module columns below double-rule footer.
- Existing colors closely match master palette; no need for generic dashboard restyling.

Adapt, do not copy defects:

- Add References navigation and actual links/buttons; HTML controls are static samples.
- Replace tiny 9–10px functional labels with readable 12–14px metadata.
- Replace static SVG atlas with MapLibre geographical layers.
- Replace hidden mobile nav with operable menu; filter wrapping with deliberate horizontal scrolling.
- Replace stacked full panel on mobile with compact nonmodal dispatch sheet.
- Add region filtering, full timeline, event dates, sources, all playback controls and real states.
- Do not treat six sample chapter years or pin positions as verified historical data.

## Visual principles

History through ink, paper, cartography and restrained motion. Rectangular surfaces, crisp rules, generous reading space, burgundy hierarchy. No glass, neon, rounded dashboard cards, deep shadows, excessive grain or decorative faux controls.

## Colors

```css
:root {
  --color-paper: #F2EDE2;
  --color-parchment: #EAE2D2;
  --color-surface: #F5EFE4;
  --color-burgundy: #762930;
  --color-burgundy-dark: #591C24;
  --color-ink: #27231E;
  --color-muted: #65584A;
  --color-sepia: #8B795E;
  --color-border: #AA9A82;
  --color-border-light: #D5C7B3;
  --color-map-land: #E0D0B4;
  --color-map-water: #EEE4CF;
  --color-control-border: #89765F;
}
```

Solid-color WCAG contrast calculated with sRGB relative luminance:

| Foreground | Paper | Parchment | Surface | Usage |
| --- | --- | --- | --- | --- |
| Ink | 13.37:1 | 12.12:1 | 13.64:1 | Body/headings |
| Muted | 5.90:1 | 5.35:1 | 6.02:1 | Secondary text, labels |
| Burgundy | 8.44:1 | 7.66:1 | 8.61:1 | Links, active indicators, focus |
| Sepia | 3.60:1 | 3.27:1 | 3.67:1 | Decoration or qualifying large text only |
| Border | 2.35:1 | 2.13:1 | 2.40:1 | Decorative separators, not sole control outline |
| Control border | 3.73:1 | 3.38:1 | 3.81:1 | Necessary interactive boundaries |

Use surface-colored text on burgundy buttons (8.61:1). Essential map markers/lines, disabled states, images under text, focus combinations and texture-composited colors need separate rendered checks. Decorative low-contrast borders cannot communicate selection alone.

## Typography

Recommend three families, rather than five:

| Role | Family | Scale / treatment |
| --- | --- | --- |
| Masthead/headings | Playfair Display | Brand 26–30px; h1 32–48px; h2 26–32px; h3 22–26px |
| Historical reading | Source Serif 4 | Body 18px, line-height 1.6–1.7; compact dispatch 16–17px |
| Controls/metadata | Inter | Controls 14px; labels 12–13px, restrained 0.08–0.12em tracking |

Use Inter tabular numerals for dates initially; system monospace for archival IDs. Cormorant and IBM Plex Mono deferred unless review shows clear need. Self-host WOFF2 with `font-display: swap`, explicit fallbacks, minimal weights, Latin/Latin-extended characters needed for Spanish/Filipino names. Verify exact distributed font licenses and retain notices before bundling.

Reading width 60–72 characters; no justified text on narrow screens. Drop caps only in selected literary introductions, no duplicate accessible letters. Foreign-language excerpts use correct `lang`, translator, edition and source.

## Spacing and layout tokens

- Spacing: 4, 8, 12, 16, 24, 32, 48, 64px.
- Content max width: 1440px; desktop gutters 40–54px; tablet 24px; mobile 16px.
- Desktop grid: 12 columns; atlas row approximately 9/3 columns (72–75% / 25–28%).
- Borders: 1px decorative/functional variants; double rules 3px.
- Radius: 0px default; up to 4px on small controls/dialogs.
- Touch controls: preferred 44×44px; never below WCAG target-size requirements without valid spacing/exception.
- Stable scrollbar gutter; explicit image aspect ratios, fixed skeleton slots.
- Layer order: paper → decoration → content → map controls → sheet → navigation overlay → reading modal.
- Paper texture: small local tile at very low opacity, pointer-events none, aria-hidden; omit if costly. Never draw text onto grain or animate texture.

## Desktop wireframe — 1440×900 target

```text
╔══════════════════════════════════════════════════════════════════════╗
║ RIZAL REIMAGINED       JOURNEY BIOGRAPHY WORKS STUDY DILEMMAS ARCHIVE ║
║ THE LIFE, WRITINGS & LEGACY OF JOSÉ RIZAL                             ║
╟──────────────────────────────────────────────────────────────────────╢
║ THE HISTORICAL ATLAS                                    1861–1896   ║
║ A Life Beyond Borders     [one short supporting sentence]            ║
╔══════════════════════════════════════════════════════════════════════╗
║ Dispatches from Abroad   [period filters →] [Region ▾] [Text view]   ║
╟────────────────────────────────────────────────┬─────────────────────╢
║                                                │ SELECTED DISPATCH   ║
║         INTERACTIVE GEOGRAPHICAL MAP            │ date · place        ║
║         parchment water / sepia land            │ event title         ║
║         burgundy pins / route trace             │ significance        ║
║                                   + − reset    │ narrative / image   ║
║         compass              fit / fullscreen   │ works / citations   ║
║ attribution + modern-coastline disclosure       │ Read full dispatch  ║
╟────────────────────────────────────────────────┴─────────────────────╢
║ CHRONOLOGICAL INDEX    ●────●────●────●────●──●                       ║
║ prev play next        [year input / scrub / active event / progress] ║
║ restart speed         filtered event count                           ║
╚══════════════════════════════════════════════════════════════════════╝
║ Biography column          Literary column          Study column     ║
╚══════════════════════════════════════════════════════════════════════╝
```

Compact masthead/introduction target about 180–220px combined at 900px viewport height; map starts above fold, roughly 400–480px tall. Do not enforce viewport-fitting that makes text illegible or hides controls at 1024×768. Natural page scrolling is acceptable.

At 1024px, dispatch remains roughly 260–280px where readable; move secondary controls onto next toolbar row. Collapse main navigation before it wraps or overlaps brand.

## Mobile wireframe — 375×812 target

```text
┌─────────────────────────────────┐
│ Rizal Reimagined          Menu  │
│ THE HISTORICAL ATLAS            │
│ A Life Beyond Borders          │
│ Dispatches from Abroad         │
│ [All] [Early life] [Travels] →  │
│ [Region ▾] [Chronological list] │
├─────────────────────────────────┤
│                                 │
│        TOUCH MAP                │
│                          + −    │
│                      reset fit  │
│ compass                         │
│ attribution                     │
├─────────────────────────────────┤
│ Dispatch: date · place       ↑  │
│ Selected event / Open details   │
├─────────────────────────────────┤
│ ← milestones / years →          │
│ prev  Play  next  speed restart │
│ Event 3 of … / progress         │
└─────────────────────────────────┘
  Module links and reading below
```

Mobile map target 300–380px depending viewport height, never tiny strip. Nonmodal dispatch sheet anchors at map-frame bottom with collapsed summary and expanded reading region. Expansion caps around 40–45% of map frame so upper map and controls remain operable; full narrative opens separate modal. Reserve sheet footprint/padding so selected pins, attribution and controls are not obscured. At small landscape heights prefer inline panel below map rather than unusable overlap.

Sheet uses named nonmodal region, expanded-state button, close/collapse, keyboard controls and optional drag only as enhancement. No backdrop, `aria-modal`, inert page or focus trap for map dispatch. Full reading dialog and mobile navigation overlay are modal, with proper focus trap/return and Escape.

Tablet 768px: full-width map plus sheet/inline dispatch, larger touch targets, no forced narrow desktop side panel.

## Component language

- Masthead: persistent across routes; actual links, active burgundy text/underline, skip link.
- Filter buttons: `aria-pressed`, clear selected shape/label, horizontal keyboard/touch access; no nonsemantic clickable spans.
- Dispatch: section label → event heading → place/date/precision → readable narrative → related works → numbered citations → full reading link.
- Timeline: semantic ordered list plus event controls; separate labeled native range/year controls rather than inaccessible custom drag-only track.
- Buttons: rectangular outline/solid primary; icon-only actions named; no hover-only meaning.
- Images: historical originals only when cleared; caption, author/date when known, alt text. Unavailable image yields neutral archival placeholder, not invented photograph.
- Literary section: 2–3 columns desktop, one mobile; vertical rules; reading dialog with text-size-safe layout.
- Study: one clear question, labeled options/input, error message, progress, explicit submit/check, explanations and results.
- Dilemmas: chapter heading, visible “Hypothetical decision” label, choices as buttons, consequence and sourced historical comparison.
- References: archival rows with type, author, date, title, locator, rights and link; not generic cards.
- Error states: concise archival copy plus useful retry/text-list/clear-filters actions.
- Success states: selection announced, quiz result/explanation, progress saved or memory-only warning, completed dilemma reflection.

## Accessibility review

Target WCAG 2.2 AA, not a certification claim. Semantic landmarks/headings, keyboard map alternative, focus-visible burgundy ring with surface offset, accessible forms, non-color status cues, 200% zoom and 320px reflow checks. At 400% zoom, map alternatives must avoid two-dimensional page overflow.

Map is enhancement over complete chronological text; no geolocation request. Respect reduced-motion setting in CSS, Motion, map camera, route animation and auto-scroll. Avoid announcing every animation frame. Use polite status for discrete event/score/loading changes; error alerts only where helpful.

## Approval checklist

- [ ] Rendered desktop/tablet/mobile mockups reviewed.
- [ ] Font delivery/licenses verified.
- [ ] Map legibility, generalized coastlines and controls reviewed.
- [ ] Sheet behavior preserves map usability and attribution.
- [ ] Rendered contrast/focus/zoom/touch checks completed.
- [ ] If PNG references arrive, document differences before changing approved identity.
