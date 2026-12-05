# Power Eng Academy — Visual Direction V2 (Indigo / Bright / Animated)

**This redefines the look, not the structure.** Same token *names* as the existing
`UI_DESIGN_SPEC.md` (so components don't need rewiring — only the values change), same
Next.js/Tailwind/Framer/Radix stack, same IA. What changes: the palette (warm→bright +
vivid indigo accent), the type (serif-body→sans-body for reading), the motion (much more,
smooth), and a real visual split between the marketing site and the learning app.

Aesthetic target, in the language of references: **Quizlet/Coursera brightness + clarity,
Skool/Teachable friendliness, with a confident indigo identity and smooth purposeful
motion.** Evidence-grounded: high contrast, low eye-strain (near-white not pure-white),
low clutter, one vivid accent used with discipline.

---

## 1. COLOR — bright, high-contrast, vivid indigo (replaces the warm palette)

Replace the values behind the existing semantic token names in `globals.css` /
`tailwind.config.ts`. **Keep the token names**; swap the values.

### Surfaces — bright, faint-cool-neutral (NOT warm cream, NOT harsh pure-white)
```
--bg            #F7F8FB   page (near-white, a hair cool — clean, low strain)
--surface-1     #FFFFFF   cards / raised (pure white pops cleanly on the faint-grey page)
--surface-2     #EEF1F6   wells / inputs / tracks (cool light grey)
--surface-3     #E4E8F0   deeper insets
```

### Ink — dark, high-contrast (the real readability win)
```
--text            #16181D   primary (near-black, cool — high contrast on white)
--text-secondary  #44495A   secondary
--text-muted      #6B7280   captions/labels (AA on white)
--text-on-accent  #FFFFFF   text on indigo
```

### Accent — VIVID INDIGO (the new signature; replaces brass)
```
--accent          #4F46E5   core indigo — buttons, active states, the action
--accent-hover    #4338CA   hover/pressed
--accent-bright   #6366F1   highlights, glows, focus
--accent-soft      #4F46E5 @ 10%   soft fills, selected backgrounds
--border-accent    #4F46E5 @ 30%   emphasized edges
```

### Functional — tuned to sit with indigo (clear, not candy)
```
--success         #059669   mastery / correct / ready (emerald — vivid, distinct from indigo)
--success-soft     #059669 @ 10%
--attention       #D97706   below-the-line / needs work (amber — warm contrast to cool UI)
--danger          #DC2626   wrong / failed (clear red; calm, not alarm-flash on mistakes)
```

### Lines
```
--border          #E5E8EF   hairline
--border-strong   #D1D6E0   emphasized
```

### Gauge zones (the signature ring — re-tuned to the new system)
```
good   #059669   mid   #6366F1   low   #D97706   empty  #E5E8EF   track  #EEF1F6
```

**Rules:** ONE vivid accent (indigo), used with discipline — the primary action, active
nav, progress. Don't flood the UI with indigo; it works because it's the eye-magnet for
*the one thing that matters*. Success=emerald, error=calm red (mistakes are neutral
information — never a punishing flash). White cards on the faint-cool page = the bright,
crisp, "Quizlet" feel. No warm cream anywhere.

---

## 2. TYPE — sans body for reading (the fatigue/retention fix)

```
Display (headlines ONLY)   serif (Crimson Pro) 600   — hero, page titles, card titles
Body (ALL reading)         sans (Inter) 400          — lessons, descriptions, everything read
Readout (numbers/labels)   mono (IBM Plex Mono pref, or Space Mono) tabular — gauges, %, scores, eyebrows
```

Critical changes from V1:
- **Lesson body → Inter (sans), 18px, line-height 1.7, color `--text` (near-black).**
  This is the single biggest readability win. Serif body on screen is the "elegant but
  tiring" trap — kill it for body. Serif stays for *headlines* (gravitas) only.
- Reading measure ~68ch max (already speced) — keep.
- Numbers/readouts in mono with **tabular figures** so data aligns like an instrument.

Scale (keep token names, these values):
```
display-1  clamp(40–64px) serif      display-2  clamp(28–40px) serif
card-h3    22px serif                 h3         20px sans 600
body-lg    18px sans (lessons)        body       16px sans (UI)
body-sm    14px sans                  eyebrow    12px mono 0.16em tracked
readout    20–32px mono tabular
```

---

## 3. SHAPE, SPACE, DEPTH — bright & friendly (Quizlet/Skool breathing room)

- **Rounding (friendlier than V1):** `sm`8 · `md`12 · `lg`16 · `xl`20 · `pill`. Cards at
  `lg`(16). Consistent everywhere — mixing sharp/round reads unfinished.
- **Spacing (generous):** 8px grid `4·8·12·16·24·32·48·64·96`. Cards padded 24px. **Tighten
  the top gap** between nav and first content (currently a huge dead band — pull content up
  so the hero/today's-focus lands where the eye first hits). Section vertical rhythm 48–64px.
- **Depth (clean, soft — not heavy):** white cards lift off the faint-cool page with a
  *soft cool-tinted shadow*, not a hard drop shadow.
```
--shadow-card    0 1px 2px rgba(22,24,29,.04), 0 4px 12px rgba(22,24,29,.06)
--shadow-raised  0 2px 4px rgba(22,24,29,.05), 0 12px 28px rgba(22,24,29,.10)
--shadow-accent  0 4px 14px rgba(79,70,229,.25)   (indigo glow on the primary CTA only)
```

---

## 4. MOTION — much more, smooth, purposeful (the "feels alive" layer)

The current hard snaps are the #1 "feels cheap." Add smooth motion **on every meaningful
interaction** — but purposeful, not noise on every element at once.

```
--motion-fast   140ms   tap/hover feedback
--motion        220ms   state changes, selections, reveals
--motion-slow   420ms   page/section transitions, big reveals
--ease          cubic-bezier(.2,.8,.2,1)       confident, settles clean (most UI)
--ease-spring   stiffness 260 / damping 24     gauges, milestone pops (slight overshoot)
```

Apply everywhere it carries meaning:
- **Every tap/button:** press scale 0.97 + release; hover lift + indigo glow on primary.
- **Option select (questions):** smooth indigo border + soft-fill wash (220ms), not a snap.
- **Correct answer:** option fills emerald, checkmark *draws* in (240ms), clean settle — a
  satisfying lock-in, NOT confetti.
- **Wrong answer:** calm — selected goes neutral, correct fills emerald so the eye goes to
  the right answer, "why" + Ask-the-Chief fade in. No red flash, no shake.
- **Chunk/page transitions:** cross-fade + content rises 8–12px in (no hard cut). This kills
  the "rough snap" between lesson chunks.
- **Gauge/ring:** sweeps to value on `--ease-spring` with ~3% overshoot + settle; the mono
  number counts up in sync.
- **Nav:** active item animates (smooth indigo underline/pill that slides between items);
  hover transitions; mobile sheet slides.
- **Lists/cards on load:** subtle staggered fade-up (60ms stagger) — feels alive, not static.
- **Skeletons** (not spinners) with a soft shimmer for loading.
- **`prefers-reduced-motion`:** everything → instant final state (keep `useReducedMotionSafe`).

---

## 5. NAVIGATION & ORGANIZATION (the "it's disorganized" fix)

Real problems seen in the current build, with the fix:

1. **Nav bar is off-center / lopsided** (logo hard-left, links left-of-center, big gap to
   avatar). FIX: balanced 3-zone bar — logo left, nav links **centered**, avatar right —
   with an **animated active indicator** (indigo pill/underline that slides between items).
2. **Two homes still exist** (`/dashboard` "Welcome back" AND `/learn` "Today's Focus",
   overlapping). FIX: `/learn` (Class Home) is THE home. `/dashboard` → redirect to `/learn`,
   OR demote to a clearly-secondary **Progress** page reached only from the avatar menu —
   never a second home. Kill the overlap.
3. **Marketing vs app must look DISTINCT** (they share chrome now, so they feel like one
   site). FIX: give each its own visual identity:
   - **Marketing** (public): more expressive/brand-forward — bigger type, more white space,
     indigo used boldly, marketing header (logo · nav · Log in · indigo "Start free").
   - **Learning app** (authed): a focused, calm *workspace* — tighter, tool-like, the
     centered animated `NavBar`, content-forward, less marketing flourish. Entering the app
     should *feel* like stepping into a different, focused environment.
4. **Avatar is a flat "PE" placeholder box.** FIX: proper circular avatar (indigo, initials)
   that opens the account menu.
5. **"Continue" button text overflows** on Class Home. FIX: truncate long objective titles
   with ellipsis (or wrap cleanly) — never let text spill the button.
6. **Curriculum section numbers out of order** (1,19,13,5,2…). FIX: order sections logically
   (sequential, or by curriculum order) — random numbering reads as a bug.
7. **Huge empty top band** on every page. FIX: tighten top spacing (see §3).

---

## 6. PAGE-LEVEL TARGETS (what each surface should become)

- **Class Home (`/learn`):** lands on TODAY. Class header (title · readiness ring · streak)
  → ONE indigo primary "Start today's session" → short queue → readiness snapshot →
  collapsed curriculum map. Bright white cards, generous space, the readiness ring animated.
- **Lesson (`/learn/[id]`):** sans body 18px/1.7, smooth chunk transitions (no snap), a
  **Back** affordance + clickable completed step-rail steps, Ask-the-Chief present. (Content
  depth — more teaching before each check — is a separate authoring task; flag, don't fake.)
- **Question/practice:** big legible question (sans), option cards with smooth indigo-select,
  satisfying correct/calm-wrong feedback, mono readouts for the score/gauge.
- **Marketing/landing:** bright, bold indigo, expressive, distinct from the app.
- **Dashboard:** redirect to `/learn` or become the secondary Progress page (not a 2nd home).

---

## 7. WHAT THIS IS NOT
- Not a structural rebuild — IA, routes, engine, content, safety controls all unchanged.
- Not touching content (verified, locked) or safety controls (content gate, auth, paywall).
- Not gamification (no points/badges/leaderboards) — the readiness ring + dignified
  milestones are the motivation, per the research.
- Not pure-white (eye strain) and not warm cream (you've ruled it out) — faint-cool near-white.
