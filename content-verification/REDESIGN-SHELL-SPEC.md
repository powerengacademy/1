# App shell redesign — "Control Rail+" (audit winner)

Chosen by a 5-approach / 5-judge HMI workflow (2026-06-30). Aggregate: **Control Rail 40 · Instrument
Rail 38 · Bezel 33 · Needle 30 · Console 28.** Adopted as a HYBRID: Control Rail's labeled-default
rail + ⌘K palette, hardened with the Instrument Rail's WCAG-1.4.13 peek/focus-parity, the Bezel's
deference discipline (no competing gauge in chrome + immersive mode), and the Console's mobile
reachability fix (identity pulled into the thumb band). The interim `sidebar.tsx` (committed `710f10a`)
is REPLACED by this.

## Core decisions
- **lg (1024px) is the shell boundary.** lg+ = Control Rail (left) + content. <lg = slim persistent
  ContextBar (top) + content + BottomNav (thumb). No double-nav.
- **Collapse model (the founder's flagged gap):** default **expanded/labeled** (240px). Pin toggle (always
  visible) collapses to a **72px icon rail** — never fully hidden. Hover a collapsed rail → **peek**: a 240px
  panel floats OVER content (shadow-raised) without reflowing it. Judges rejected "fully hidden": an icon
  rail keeps Fitts reachability + information scent.
- **State = one boolean + one route flag:** `mode ∈ {expanded, rail}` (persisted via cookie `pep_nav`,
  SSR-read so no CLS), `peek` (transient, rail-only, WCAG-1.4.13-safe: hoverable/dismissable/persistent +
  `onFocusCapture` parity, fine-pointer-gated, off under reduced-motion), `immersive` (derived from
  pathname — forces rail on `/exam`; not persisted).
- **⌘K Quick-Jump palette** (built on existing Radix Dialog): advertised via a quiet "Jump… ⌘K" control
  on the rail (NOT a loud search field — deference). Sections: **Do next** (flow-engine NextAction, label +
  reason), **Go to** (navForTier primary+more), **Account** (Account/Help/Admin?/Sign out). Combobox ARIA
  (aria-expanded/controls/activedescendant, roving, aria-live count). Opt-in `g`-chords + `[` toggle,
  input-guarded, globally disable-able (WCAG 2.1.4). Mobile = bottom Sheet, results bottom-aligned above a
  keyboard-pinned input, 52px rows.
- **No gauge/readout in the chrome** — the signature dial + streaks stay in CONTENT (the hero). One
  saturated element (accent): the needle-hub dot + the sliding accent active bar.
- **Admin** becomes a first-class rail foot tile (isAdmin only), not just buried in the avatar menu.

## File map
- `app-shell.tsx` (server): read cookie → initialMode; resolve flow-engine NextAction; wrap in
  `ShellProvider` + `TooltipProvider`; render ControlRail (lg+) / ContextBar + BottomNav (<lg); mount
  CommandPalette once. Keep SkipLink first + `<main id="main">` unchanged.
- NEW `shell-provider.tsx` (client): mode/peek context + cookie/localStorage write + global `[`/⌘K hotkeys
  (input-guarded) + immersive from usePathname + cross-tab reconcile on focus.
- NEW `control-rail.tsx` (client): the `<aside id="primary-nav-region">` (transition-[width] 15rem/4.5rem);
  HEAD (brand dot + wordmark + pin button w/ aria-expanded/controls); Quick-Jump control; PRIMARY + divider
  + More groups (RailLink branches expanded/rail; rail adds right Tooltip mounted only when !expanded +
  corner AccessCue); sliding active bar `layoutId="rail-active-indicator"` + navIndicator; FOOT (admin
  RailLink + AccountMenu). Peek per above. REPLACES sidebar.tsx.
- NEW `command-palette.tsx` (client): the ⌘K deck.
- NEW `context-bar.tsx` (client): slim h-12 sticky persistent top bar (<lg) — brand + Jump pill +
  AccountMenu. REPLACES nav-bar.tsx at <lg. Do NOT auto-hide.
- KEEP `bottom-nav.tsx` (add Jump row + Account/Admin to More sheet; add immersive tuck to a 12px grabber).
- KEEP `account-menu.tsx` (reused in rail foot + context bar + palette).
- `nav-config.ts`: add `admin` NavItem + optional `shortcutKey`. `nav-icons.tsx`: add 'admin'→Shield.

Reuse verbatim: navForTier, resolveNavTier, NavItem, NAV_ICONS, Dialog/Sheet/Tooltip, useReducedMotionSafe,
navIndicator, NextAction (contracts/flow-engine), NextBestActionButton.

## Implementation steps (from the synthesis — build in order)
1. nav-config: add `admin` entry + `shortcutKey?`; nav-icons: add 'admin'→Shield. Don't change navForTier's
   primary/more; thread admin separately from AppShell's isAdmin.
2. shell-provider.tsx: {mode,setMode,peek,setPeek} seeded from initialMode; cookie+localStorage write;
   global `[` (guarded + a shortcutsEnabled setting) + ⌘K listeners; `immersive` from usePathname; focus
   reconcile.
3. control-rail.tsx: the aside w/ width transition; HEAD/Quick-Jump/NAV/FOOT; RailLink expanded-vs-rail
   branch (+rail Tooltip only when !expanded, +corner AccessCue); active bar layoutId; PEEK (fine-pointer
   120ms intent / onFocusCapture; 240px absolute z-40 shadow-raised over 72px in-flow; close on Escape /
   150ms leave / focus-out; gated @media hover+fine; off under reduced-motion); polite aria-live for mode.
4. command-palette.tsx on Radix Dialog: combobox input + listbox options, ↑/↓ roving, Enter routes, Escape
   closes, aria-live count. Sections Do-next / Go-to / Account. Desktop centered near top; mobile bottom
   Sheet, results bottom-aligned, 52px rows. Thread NextAction from server for SSR-correct top row.
5. context-bar.tsx: slim persistent top bar (<lg) — brand + Jump pill + AccountMenu. Replaces nav-bar at <lg.
6. bottom-nav.tsx: add "Jump… ⌘K" row atop More sheet + keep Account/Admin/Sign-out there; immersive tuck to
   12px grabber (disabled under reduced-motion).
7. app-shell.tsx rewire (server): cookie→initialMode; resolve NextAction; ShellProvider + TooltipProvider;
   ControlRail (lg+) + ContextBar/BottomNav (<lg); mount CommandPalette once; retire sidebar.tsx + lg NavBar;
   keep SkipLink + main.
8. A11y + reduced-motion pass: skip-link→#main; tab order skip→brand/pin→jump→nav→admin→account→content (not
   trapped); aria-current every state; peek 1.4.13 + onFocusCapture parity; tooltips only in rail; pin
   aria-expanded/controls + live announce; targets ≥44px; reduced-motion instant swap, indicator in place, no
   peek/tuck.
9. Global "Keyboard shortcuts On/Off" setting gating `[` + g-chords; "?" cheat-sheet Dialog.
10. Verify SSR/CLS (server aside width === initialMode; SSR===initial client, no hydration jump); tsc +
    vitest + lint green; unit tests for mode reducer, cookie round-trip, palette ranking, resolveNavTier→nav;
    browser-verify Rail/Peek/Pin, ⌘K desktop+mobile, /exam immersive tuck.

## Note
Visual styling (color/type/button tokens) will be FINALIZED by the comprehensive design workflow's visual-
system phase; this spec fixes the ARCHITECTURE + interaction model, which the audit decided. Build after the
master blueprint is approved. Nav gets populated with the full feature roadmap (build-now + coming-soon items).
