# SmartSari by AirEvo Design Direction

Dial: ENERGY 1 / RHYTHM 2 / MOTION 1

## Identity & Character

SmartSari by AirEvo is an Indonesian scholarly reading and literature research workspace. Its visual language is editorial academic: calm paper-and-ink surfaces, clear typographic hierarchy, and restrained controls that keep attention on titles, abstracts, citations, and PDF reading rather than decorative chrome.

## Three Dials

- **ENERGY 1 (Calm):** Reading and evaluating academic literature demands low visual noise. One clear focal point per screen (the search console on landing, the reading stream on results, the document split in the reader).
- **RHYTHM 2 (Balanced):** Consistent editorial spacing with deliberate structural breaks between the centered search landing, the 3-column results workspace, the dictionary-style glossary, and the full-viewport reader modal.
- **MOTION 1 (Hover & Purposeful State):** Tactile press feedback (`btn-tactile`) and brief panel/modal entry transitions only. Zero endless loops or decorative pulses. All non-essential motion stops under `prefers-reduced-motion: reduce`.

## Color Palette & Contrast (WCAG AA)

- **Core Neutrals:** Light paper (`#F9FAFB` canvas, `#FFFFFF` surface, `#111827` heading, `#4B5563` body) and dark ink (`#0C0E12` canvas, `#13161D` surface, `#F3F4F6` heading, `#C5CBD6` body).
- **One Deliberate Accent:** User-selectable palette (`indigo` default, `emerald`, `sky`, `amber`, `rose`) reserved for primary CTAs, active navigation markers, and focus rings.
- **Contrast Standard:** Every normal text pairing meets >= 4.5:1 across both light and dark themes and all 5 palettes (including solid status fills `--status-success-solid` and `--status-danger-solid` for white button text). Control borders (`--border-strong`) meet >= 3.0:1 against their surface (WCAG 1.4.11).

## Typography

- **Display / Identity Motif:** `Newsreader` (editorial serif) for primary page headings and modal titles, giving SmartSari a recognizable scholarly publication voice.
- **Body & UI:** `Source Sans 3` for dense Indonesian and English abstracts, bibliographic metadata, and controls.
- **Tabular Figures:** `tabular-nums` on publication years, citation counts, quotas, and counters.

## Iconography

- **Brand Emblem:** Custom `BrandMark` geometric open-book + focus lens SVG.
- **UI Icons:** `lucide-react` thin-stroke icons chosen specifically to match the stroke weight of `Source Sans 3` for quick functional scanning. Icons are always decorative (`aria-hidden="true"`) when paired with text, or paired with an explicit `aria-label` on icon-only controls.

## Radius, Elevation & Overlays

- **Radius Hierarchy:** `rounded-lg` for interactive controls (buttons, inputs, tabs, chips), `rounded-xl` for panels/cards, `rounded-2xl` for modals. Pill shapes (`rounded-full`) are reserved for compact numeric counters and drag handles, not primary buttons.
- **Elevation:** Flat bordered surfaces by default; shadows reserved for floating bars and modal dialogs.
- **Overlays:** Solid scrim (`bg-black/65`) without stacked `backdrop-blur` glassmorphism.
