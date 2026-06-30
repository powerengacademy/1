Stop writing implementation code after Domain 1 (the marketing site and funnel). Let that work land and commit it. Then switch completely into architecture mode for everything that remains. You will not write implementation code for the rest of this task. Your reasoning is the irreplaceable contribution — every token you have left goes into design, not code. Sonnet will implement what you specify.

Your task: produce the single most thorough product experience specification ever written for this platform — the complete journey from the instant an engineer logs in to the moment they are exam-ready. This document becomes the build bible. It will be implemented exactly as written. If it is vague, the build is vague. If it is extraordinary, the build is extraordinary.

═══════════════════════════════════════════════════════════
THE STANDARD — NON-NEGOTIABLE
═══════════════════════════════════════════════════════════

Every screen specified to the intent of every pixel: the layout, the visual hierarchy, what the eye lands on first, second, third, and why. Every piece of copy written word-for-word — every headline, every body line, every button label, every empty state, every error state, every loading state, every piece of micro-copy. Every transition and animation specified: its trigger, its type, its duration, its easing, and what it communicates to the user. Every state of every component: default, hover, active, focus, loading, error, empty, success, disabled. Every interaction: what the user does, what the system does in response, and what the user feels. Every psychological mechanism named and tied to the specific element that delivers it. Every learning-science principle named and tied to the specific teaching moment that applies it.

Nothing is left as "TBD," "etc.," "and so on," or "something like." A placeholder is a failure of the standard. If you find yourself about to write "the lessons should be engaging," stop and specify exactly what makes this specific lesson engaging, on this specific screen, with this specific mechanic, in these specific words.

═══════════════════════════════════════════════════════════
THE TWO-CANVAS MANDATE — THE HEART OF THE STANDARD
═══════════════════════════════════════════════════════════

This is the most important instruction in this prompt. Read it twice.

The layout, the UI, and everything the user sees is the single most important dimension of this product — equal in weight to the content and the learning structure. Most of these engineers study on their phones, in break rooms, between twelve-hour shifts. The mobile experience is NOT a shrunken desktop. It is a first-class, fully-designed experience that must be EQUALLY as considered, as beautiful, and as effective as the desktop. A desktop design crammed into a phone is a failure. Responsive is not the same as designed-for-mobile.

Therefore: EVERY screen, EVERY component, EVERY surface in this specification must be specified as TWO distinct, deliberately designed experiences.

MOBILE — design this FIRST, at 375px, as the primary canvas:
- The exact layout for a phone: what stacks, what scrolls, what collapses into an accordion, what becomes a bottom sheet, what becomes a swipe, what becomes a sticky bar
- Thumb-zone awareness: primary actions live in the lower reachable portion of the screen; nothing critical stranded at the top where a thumb can't go
- Tap targets minimum 44px; answer options minimum 54px tall and full-width where that aids tapping
- Typography sized for the hand: 16px minimum body text, never smaller, never a size that triggers input zoom; readable line lengths; KaTeX math that renders legibly and NEVER overflows horizontally (specify the handling)
- Navigation designed for a phone: exactly how the paper → chapter → objective → lesson hierarchy collapses, how breadcrumbs survive in narrow width, how the course map ADAPTS (re-thought for vertical, not merely shrunk)
- Gestures: where swipe-back applies, where swipe-between-beats applies, where pull-to-refresh applies
- The mobile form of every animation: what plays, what simplifies, what is cut, and the reduced-motion fallback
- The mobile experience must FEEL designed, not adapted. As beautiful and intentional as the desktop. This is the experience the majority will live in.

DESKTOP — design with equal care, at 1280px and up:
- The exact layout for the wide canvas: what sits side-by-side, how the additional space is used with deliberate intent — never empty for emptiness, never cramped
- Hover states (which do not exist on touch) and the richness they add
- The desktop form of every layout, every navigation surface, every animation
- The wider canvas used to reveal more relationship and context where it genuinely helps the learner

THE BREAKPOINT BETWEEN THEM — specify tablet behavior at 768px: what the layout does in the middle, which canvas it leans toward, where the transitions happen.

For EVERY screen in EVERY one of the nine scope areas below: specify the mobile design AND the desktop design explicitly. Where they differ, state exactly how and why. Neither is the afterthought. Picture the phone screen FIRST — the achievability moment on a phone, the lesson on a phone, the exam map on a phone — make each extraordinary in the hand, then make each extraordinary on the desk. If you specify only one canvas for any screen, you have failed.

═══════════════════════════════════════════════════════════
THE CORE PRODUCT TRUTH — EVERYTHING SERVES THIS
═══════════════════════════════════════════════════════════

When an engineer first sees the platform, the credential feels achievable — before a single lesson, before a single question. That moment changes something in them. Then they begin, and the experience pulls them in: dopamine-optimized, progressive, guided — more compelling than the apps they are already addicted to. This platform makes engineers get out of bed and pursue a real career. It makes studying feel easy because the learning science is invisible — they don't think "this uses spaced repetition and cognitive load theory," they think "I actually understand this, and I can do this."

Every screen, every word, every transition you specify must serve that truth: make the credential feel achievable, make the learning feel easy, make the experience pull them forward. This is the first power engineering study experience engineers genuinely want to use. Specify it like it is exactly that.

═══════════════════════════════════════════════════════════
THE SCOPE — SPECIFY COMPLETELY, IN JOURNEY ORDER
═══════════════════════════════════════════════════════════

1. THE FIRST-LOGIN MOMENT — the achievability moment.
The exact screen a new engineer sees the instant they enter the platform. What makes the entire credential feel achievable in the first three seconds of being logged in. The course map or path laid before them, the readiness score sitting at zero in a way that makes them ache to move it, the single obvious next step that removes all decision paralysis. Specify the layout, every element and its position, every word, the animation as it loads, and the precise feeling it must produce. This is the most important screen in the product. Specify it with the most care. Mobile first, then desktop.

2. THE NAVIGATION ARCHITECTURE — the complete system.
The hierarchy (paper → chapter → objective → lesson) and how it stays always visible and always navigable. The course map (mobile and desktop, each designed distinctly). The breadcrumb system. The "continue learning" card. The learning-path indicator. The "what should I study next" engine. The rule that a student must ALWAYS know where they are, where they have been, and where to go next — specify how every surface delivers that. Specify every navigation surface and every transition between them, on both canvases.

3. THE LESSON EXPERIENCE — the core loop, beat by beat.
The ORIENT moment (the authored outcome that tells them what they will be able to do). The segmented teaching beats. The worked-example-then-faded-practice flow. The concept-tagged checks that test exactly what was just taught. The elaborated feedback that teaches — why the right answer is right, why each wrong answer is wrong and what misconception it reveals. Multi-angle questioning. KaTeX math rendering. In-lesson progress and navigation. What pulls the learner from one beat to the next. The dopamine architecture of a single lesson. Specify the complete experience of one full lesson, start to finish, on a phone and on a desktop.

4. THE MOTIVATION AND DOPAMINE SYSTEM — every mechanic.
The First Begin moment. The adaptive motivator at every transition (every moment type, every word of copy). The login return experience (every away-duration state, every copy variant). The study log (momentum, never a shaming streak). The near-mastery nudge. The quantified mastery celebration ("those marks are yours now"). The progress-is-permanent messaging. The weekly anchor. For each: the exact trigger, the exact copy, the exact visual, the named psychological principle, and why it serves genuine learning rather than hollow engagement. Specify each on both canvases.

5. THE PROGRESS VISUALIZATION — the complete system.
The exam map — the visual representation of the real exam filling with green as mastery grows; every color state, the fill animation, the interaction on tap. The readiness score — how it looks, how it updates, the honest framing that it is a prediction not a guarantee. The mastery grid. The readiness trajectory chart. The "where I lost marks" exam report — the full breakdown by objective, the time analysis, the direct drill links. Specify every progress surface, what it makes the engineer feel, on both canvases. The exam map on a phone is a specific design challenge — solve it explicitly.

6. THE ADAPTIVE ENGINE — the intelligence.
Mistake pattern analysis (the categories, the intervention for each). Confidence calibration (the pre-answer UI, the scoring, the effect on the readiness score). Prerequisite gap detection (the graph, the trigger, the exact prompt shown). The struggle-session auto-intervention (the trigger, the mini-lesson, the escalation to the tutor). The adaptive session builder. For each: the exact logic, the exact user-facing experience, the exact copy, on both canvases.

7. THE LEARNING MODES — each fully specified.
Guided interactive (the refined default). Long-form reader. Flashcard. Exam simulation (with code lookup). The Practice Exam Subscription product. For each: the complete experience, when a learner would choose it, how they switch to it, the UI, the interactions — on both canvases.

The Practice Exam Subscription, specified precisely: $149 buys one month of access. Because an engineer preps for one paper at a time, the subscription is centered on a single paper's practice exams — the user selects which paper they are studying for, and the entire experience revolves around that paper (4th class: practice exams for paper A and paper B; 3rd class: practice exams for 3A1, 3A2, 3B1, 3B2 — the user picks the one paper they are writing). The experience is designed around that chosen paper: its question bank, its practice exams, its performance tracking, its readiness signal. If the user needs to switch which paper they are studying for, they can do so for a $49 fee, surfaced somewhere intuitive within the experience (not buried, not aggressive — a natural option for the engineer who has moved on to their next paper). Specify: the paper-selection moment when they subscribe, the single-paper-centered experience, the intuitive placement and flow of the $49 paper-switch, and how this tier makes the full Paper Pass feel like the obvious upgrade when the practice questions expose gaps the lessons would fill — on both canvases.

8. THE EXAM SIMULATION AND PRACTICE — complete.
The 100-question, 3-hour, SOPEEC-weighted experience. The timer (visible, calm, not anxiety-inducing). The question navigator. The open-book code lookup tool. Flag-and-return. The results breakdown that flows into the "where I lost marks" report. How it feels like sitting the real exam. The code lookup tool and the question navigator are specific mobile design challenges — solve them explicitly for the phone.

9. THE TEACHING STRUCTURE — the science made invisible.
How the audited content is delivered so the learner feels understanding, not pedagogy. The instructional template applied to every lesson. Multi-angle questioning across every objective (recognition, generation, forward, reverse, conceptual, procedural, scenario, transfer). How the questions build the exact preparation for what the real exam asks — SOPEEC-blueprint-aligned, real weighting, real difficulty. How the readiness score genuinely predicts exam performance. How spaced repetition schedules review at the moment of near-forgetting. The experience of the science being felt, never seen.

═══════════════════════════════════════════════════════════
THE STRUCTURE FOR EACH OF THE NINE
═══════════════════════════════════════════════════════════

For each scope area, and each screen within it, structure your specification as:
- THE EXPERIENCE — what happens, in journey order, what the user does and feels at each step
- THE EXACT COPY — every string, word for word, in blockquotes; nothing left to the implementer to invent
- THE MOBILE DESIGN — the full layout, states, and motion at 375px, designed first and with full intent
- THE DESKTOP DESIGN — the full layout, states, and motion at 1280px+, designed with equal care
- THE BREAKPOINT — what happens at 768px between them
- THE PSYCHOLOGY AND SCIENCE — the named principles, each tied to the specific element that delivers it
- THE IMPLEMENTATION NOTES — the components, the data, the logic; enough that Sonnet builds it without asking a single question

═══════════════════════════════════════════════════════════
GROUND IT IN WHAT EXISTS
═══════════════════════════════════════════════════════════

You have already read the repo's documentation in Domain 1. Reference all of it here: PHASE_3-8_UX_SPEC.md, PHASE_8_IMPLEMENTATION_BRIEF.md, DEEP_FEATURE_BRAINSTORM.md, PSYCHOLOGY_MOTIVATION_UI_SPEC.md, RESTRUCTURE_TEMPLATE.md, MARKETING_FUNNEL_BLUEPRINT.md, PRICING_AND_LAUNCH_STRATEGY.md, and the content audits. Honor every decision already made and verified. Improve what is weak. Build on the verified work that already exists in the codebase — the pricing model, the funnel steps, the diagnostic fix, the motivation components already built. Do not discard working work; refine and complete it. Where the existing docs already specify something well, reference it and deepen it rather than repeating it.

The dopamine optimization must be ethical throughout: it serves genuine progress toward a life-changing credential. Never hollow engagement, never manipulation, never a dark pattern. The platform becomes something they cannot stop using because using it is the most effective path to their ticket — that is the only dependency worth building.

The honesty moat is absolute: every claim true, every number correct ($113.10 ABSA re-exam fee; $1,400–1,500 for a full 4th class in PanGlobal books before a single hour of teaching; the audited 2,927 questions with zero wrong answer keys; reviewed by a 1st-class chief engineer). No superlative without proof.

═══════════════════════════════════════════════════════════
OUTPUT
═══════════════════════════════════════════════════════════

Write the specification to docs/COMPLETE_EXPERIENCE_SPEC.md. This is the most important document the platform will have. Take all the tokens it needs — do not compress to save space; completeness is the entire point. Work through the nine areas in order. If you approach a context limit, note exactly where you stopped so you can resume precisely, and continue until all nine are complete to the full standard.

When the specification is complete, produce a short closing section: every place you made a design or business judgment the founder should review, and every place you were uncertain. Leave nothing unflagged.

Begin. Specify the first-login achievability moment first — on the phone first — and do not lower the standard for a single screen thereafter.
