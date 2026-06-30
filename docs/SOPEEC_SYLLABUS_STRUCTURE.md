# SOPEEC Syllabus Structure — the authoritative per-paper objective breakdown

> Source: the official SOPEEC **Reference Syllabus** PDFs (Nov 2022), `course-content/SOPEEC/{Fourth,Third} Class/syllabus*.pdf`. This is the **authoritative content + data-model reference** for the paper → grouping → objective hierarchy, the readiness weighting, and the navigation. It resolves the "Unit/Chapter" question flagged in `COMPLETE_EXPERIENCE_SPEC.md` (C.2) and corrects the paper subjects. We align to (and cite) this public exam blueprint; we never reproduce PanGlobal textbook content.

---

## 1. The real hierarchy (resolved)

The SOPEEC syllabus is organized as exactly **one named grouping level above the objective**:

```
Class → Paper → Competency Area → Objective ( = one Lesson )
```

- **4th class** labels Competency Areas with **letters** (4A: A–L; 4B: B1–B12) and Objectives with **numbers** (4A: 1–55; 4B: 1–52). The objective IS the lesson leaf → **107 objectives = the 107 built 4th-class lessons.**
- **3rd class** labels Competency Areas with **numbers** (1–25 across the four papers) and splits each into **lettered sub-topics** (a, b, c…) that are the lesson-grained objectives → the ~120 built 3rd-class lessons map to these lettered sub-topics.

### Reconciling the founder's "Unit › Chapter"
The exam syllabus has a **single** grouping tier (the Competency Area). The founder's intuition that "a paper has Units, and Chapters in the Unit" is real but reflects **two different depths** in the two classes:

- **Recommended canonical model: `Class → Paper → Unit → [Chapter] → Objective → Lesson`**, where:
  - **Unit = the SOPEEC Competency Area** (the named subject: "Boilers", "Thermodynamics", "Refrigeration") — **always present**, and what readiness weights by.
  - **Chapter = an optional intermediate** present where a Unit is large and the syllabus sub-divides it (the **3rd-class lettered sub-topics**, e.g. Unit "13. Boilers" → Chapters "Boiler Classification", "Boiler Construction", "HP Boiler Fittings"…). For **4th class** the areas are flat (Unit → Objective directly), so **Chapter is absent** and the UI renders Unit › Objective.
  - **Objective = the lesson.**
- A separate "Chapter" tier as the founder pictured exists cleanly **only in 3rd class**; 4th class is Unit → Objective. The renderer must therefore treat **Chapter as optional** (present iff the data has it) — the inverse-but-equivalent of the graceful-degrade rule in the spec. *(If a uniform 6-level tree is preferred, 4th-class objectives can be wrapped in a single implicit Chapter per Unit, but that adds an empty level — not recommended.)*

**Data-model implication for Sonnet:** the current DB topic tree (`topics` with `parent_topic_id`: a top-level "section" + child objectives) already encodes **Unit (=section) → Objective**. To add the **Chapter** tier for 3rd class, introduce a middle level (a third `parent_topic_id` depth, or a `chapter` grouping on 3rd-class objectives). 4th class needs no change. Confirm the existing 3rd-class "sections" are the **numbered Units** (not the lettered chapters) before migrating.

---

## 2. Corrected paper subjects (the shipped labels are WRONG — fix in `PAPER_META`)

`src/contracts/constants.ts` `PAPER_META` and the spec currently carry inaccurate subjects. Engineers will instantly spot wrong subjects, so this is honesty-critical. The accurate subjects from the syllabus:

| Paper | Shipped (WRONG) | **Correct (from SOPEEC)** |
|---|---|---|
| 4A | "Applied Mechanics" | **Applied Mechanics, Plant Science, Electrical & Boilers** (Part A) |
| 4B | "Applied Science" | **Boiler Operations, Auxiliaries, Refrigeration & HVAC** (Part B) |
| 3A1 | "Thermodynamics & Steam" | **Applied Mathematics, Mechanics, Thermodynamics & Applied Science** |
| 3A2 | "Plant & Prime Movers" | **Codes, Fuels & Combustion, Piping, Electrical & Controls** |
| 3B1 | "Refrigeration & Heat Transfer" | **Boilers, Feedwater, Pumps, Welding & Pressure Vessels** |
| 3B2 | "Compressors & Auxiliaries" | **Prime Movers, Compressors, Refrigeration & Plant Equipment** |

*(Shorter card labels are fine — e.g. 3A1 "Mechanics & Thermodynamics", 3B1 "Boilers & Pressure Vessels" — but they must not misname the paper's actual content. Flag: also re-examine the "54% of 3A1 is thermodynamics" marketing claim — the syllabus lists 4 areas for 3A1 (Math, Mechanics, Thermo, Applied Science) but does NOT publish per-area mark weightings; the weighting source for `EXAM_WEIGHTINGS` must be confirmed, see §5.)*

---

## 3. FOURTH CLASS — full breakdown (Paper → Unit → Objective)

### Paper 4A (Part "A") — 12 Units, 55 objectives
- **A. Elementary Mechanics and Dynamics** (obj 1–9): basic terms/calcs; forces & moments & equilibrium; simple machines (MA, VR, efficiency); scalars/vectors; speed/velocity/accel; force/work/pressure/power/energy; friction; material properties + stress/strain + factor of safety; power transmission.
- **B. Elementary Chemistry and Thermodynamics** (10–13): basic chemistry; thermodynamics & its laws; heat transfer & heat exchangers; thermodynamics of steam.
- **C. Jurisdictional Legislation, Codes and Standards** (14–15): jurisdictional acts/regs; codes & standards.
- **D. Power Plant/Heating Plant Safety** (16–20): general plant safety; safety programs; dangerous-materials handling; fire safety; fire causes/extinguishing/prevention.
- **E. Environment** (21–23): environment & the operating plant; gas/noise emissions; liquid/solid emissions.
- **F. Material and Welding** (24–26): mechanical properties & alloying & non-ferrous; welding processes; weld/material inspection & testing.
- **G. Piping and Valves** (27–28): piping types/connections/supports/drainage; valve designs & uses.
- **H. Electricity** (29–34): basic electricity + AC/DC calcs; magnetism; metering devices; AC/DC motors & generators; transformers; distribution & safe operation.
- **I. Energy Plant Instrumentation and Controls** (35–40): purpose/function of I&C; pressure/level/flow/temp/humidity/composition devices; transmitters/recorders/controllers/actuators; boiler programming controls; electronic control systems; electrical control systems.
- **J. Plant Communication** (41–43): sketches & line tracing; plant diagram types; communication systems.
- **K. Boilers** (44–49): boiler history/design/components; firetube; watertube; electric; heating-plant boilers; ASME Section I vs IV.
- **L. Boiler Systems** (50–55): combustion theory & equipment; fuel systems; draft & combustion air; feedwater systems; blowdown; fireside cleaning.

### Paper 4B (Part "B") — 12 Units, 52 objectives
- **B1. Lubrication** (1–2): lubrication principles; bearing care/maintenance & lube systems.
- **B2. Pumps and Compressors** (3–6): pump types & operation; pump maintenance; compressor types & operation; compressor start/operate/shutdown.
- **B3. Boiler Safety Devices** (7–11): pressure relief valves (power/heating boilers, PVs); combustion safety controls; feedwater control methods; required fittings; operating & safety controls.
- **B4. Plant (Boiler) Operations** (12–17): auxiliary startup; boiler-system startup; operating boilers; operational checks; shutdown/layup; monitoring & recording.
- **B5. Power Plant/Heating Plant Maintenance** (18–21): hand tools; fasteners & hoisting; boiler service/maintenance; boiler prep for inspection/cleaning (mechanical & chemical).
- **B6. Water Treatment** (22–27): raw feedwater prep; internal boiler-water treatment; condensate treatment; cooling-tower/condenser water; cooling/chilled water; heating-system water.
- **B7. Prime Movers and Engines** (28–32): heat→mechanical energy & steam-engine history; steam turbines; cooling towers & condensers; gas turbines; internal combustion engines.
- **B8. Auxiliary Building Systems** (33–35): lighting systems; water supply systems; sanitary drainage systems.
- **B9. Refrigeration** (36–39): refrigeration & refrigerants concept; compression refrigeration; operational/safety controls; absorption refrigeration.
- **B10. Heating Ventilating and Air Conditioning** (40–45): air conditioning for comfort/health; humidification; air flow & movement; ventilation systems & filters; duct systems; HVAC coils.
- **B11. Heating and Cooling Systems** (46–51): steam heating systems; hot-water heating; common heating systems; central/unitary/combined HVAC; heat gains/losses & energy recovery; HVAC control strategies.
- **B12. Types of Plants** (52): steam-related processes in common plant types.

**4th-class total: 24 Units (12 + 12), 107 objectives (55 + 52).** *(No Chapter tier — Unit → Objective is flat.)*

---

## 4. THIRD CLASS — full breakdown (Paper → Unit → Chapter[lettered] → Objective)

3rd-class Units are the **numbered** areas (1–25); their **lettered sub-topics** are the Chapter/lesson-grained objectives.

### Paper 3A1 — Applied Mathematics, Mechanics, Thermodynamics & Applied Science (Units 1–4)
- **1. Applied Mathematics:** a. Elementary Algebra · b. Trigonometry · c. Mensuration (areas/volumes) · d. Natural & Naperian logarithms.
- **2. Applied Mechanics:** a. Forces & vector diagrams · b. Friction on level surfaces · c. Linear & angular velocity/acceleration · d. Work, power & energy · e. Moments & simple machines (MA, VR, efficiency) · f. Stress & strain; safe working stress; factor of safety · g. Bending of beams; equilibrium, SF & BM · h. Density, SG, fluid pressure & fluid flow.
- **3. Thermodynamics:** a. Temperature measurement · b. Expansion of solids/liquids · c. Quantities of heat; specific heat · d. Changes of state (sensible/latent; saturated/superheated steam) · e. Steam tables; T-h charts; critical point; dryness fraction; equivalent evaporation · f. Heat transfer (conduction/convection/radiation) · g. Work & heat; mechanical equivalent; laws of thermodynamics · h. Gas laws & processes (isothermal/adiabatic/polytropic); P-V diagrams; IHP; thermal efficiency.
- **4. Applied Science:** a. Basic Chemistry · b. Metallurgy & Engineering Materials · c. Industrial Drawings (PFD, P&ID, construction drawings, layout, material balance).

### Paper 3A2 — Codes, Fuels & Combustion, Piping, Electrical & Controls (Units 5–12)
- **5. Industrial Legislation and Codes:** a. B&PV codes/regs & jurisdiction · b. purpose/content of ASME I/IV/V/VI/VII/IX, CSA B51/B52, NBIC.
- **6. Code Calculations, ASME Section I:** a. designed thickness & allowable pressures (tubes/drums/heads) · b. safety-valve sizes & capacities.
- **7. Fuels and Combustion:** a. efficient combustion · b. fuel classification/properties · c. fuel analysis & heat value · d. combustion chemistry & equations · e. combustion calculations (air/excess air) · f. flue-gas analysis · g. emission control (NOx/SO2/particulates).
- **8. Piping:** a. codes/standards (B31.1/B31.3) · b. ferrous materials · c. non-metallic piping · d. strength & temperature effects · e. connection methods & gaskets · f. expansion devices/supports/anchors · g. steam traps · h. water hammer · i. insulation · j. valves.
- **9. Electrotechnology:** a. DC theory · b. DC machines · c. AC theory · d. AC machines · e. AC systems, switchgear & safety.
- **10. Electrical Calculations:** a. Ohm's/Kirchhoff's/Wheatstone · b. work/energy/power · c. sinusoidal wave forms · d. AC circuits (reactance/impedance/PF) · e. poles/frequency/speed · f. transformer calculations.
- **11. Control Instrumentation:** a. control loops & strategies · b. instrument & control devices · c. distributed & logic control (DCS/PLC/SCADA).
- **12. Industrial Safety and Fire Protection:** a. safety management programs · b. fire protection systems.

### Paper 3B1 — Boilers, Feedwater, Pumps, Welding & Pressure Vessels (Units 13–18)
- **13. Boilers:** a. Boiler classification (watertube; special designs) · b. Boiler construction · c. Heat-transfer components (superheaters, economizers, air heaters, sootblowers) · d. High-pressure boiler fittings · e. Fuel, draft & flue-gas systems · f. Boiler operation & maintenance.
- **14. Boiler Control Systems:** a. water-level control (1/2/3-element; swell/shrink) · b. combustion control · c. steam-temperature control.
- **15. Feedwater Treatment:** a. impurities & effects · b. external treatment · c. internal treatment · d. chemical feed systems · e. testing methods.
- **16. Pumps:** a. pumping theory (head, cavitation) · b. reciprocating · c. centrifugal · d. rotary.
- **17. Welding Procedures and Inspection:** a. welding processes · b. electrodes · c. fabrication & repairs (PWHT) · d. weld defects · e. weld inspection · f. welder/procedure qualification (ASME Sect. 9).
- **18. Pressure Vessels:** a. design/construction/operation/repair · b. head/nozzle/manway designs · c. loads & stresses · d. components/fittings · e. safe operation & testing.

### Paper 3B2 — Prime Movers, Compressors, Refrigeration & Plant Equipment (Units 19–25)
- **19. Prime Movers:** a. Steam turbines · b. Gas turbines · c. Internal combustion engines (incl. Otto/Diesel/Brayton cycles).
- **20. Cogeneration:** purpose/advantages; simple & combined cycle; GT & IC engines; shaft arrangements; controls; environment; HRSGs; operating procedures; applications.
- **21. Compressors:** a. theory of compression · b. positive-displacement (reciprocating, rotary) · c. dynamic (centrifugal/axial; surge) · d. start/stop · e. auxiliaries · f. compressed-air system components.
- **22. Refrigeration:** a. refrigerant classifications · b. compression systems (multi-stage) · c. absorption (ammonia) · d. system auxiliaries & controls · e. CSA B52 · f. system operation.
- **23. Special Industrial Equipment:** a. heat exchangers · b. cooling towers · c. fired heaters.
- **24. Wastewater Treatment:** a. purpose & pollutants · b. treatment processes · c. parameters/controls/tests · d. safety.
- **25. Plant Maintenance and Administration:** a. communication/accountability · b. scheduled/preventative maintenance · c. record keeping · d. project control/critical path · e. operating standards · f. training/development · g. environmental supervision.

**3rd-class total: 25 Units across 4 papers**, lettered sub-topics ≈ the ~120 built lessons. *(Chapter tier present here = the lettered sub-topics where a Unit is large.)*

---

## 5. Flags for the founder / Sonnet (from this analysis)

1. **Correct `PAPER_META` subjects** (§2) — the shipped subjects are inaccurate; honesty-critical for the funnel/cards. *(Code change for Sonnet.)*
2. **Add the optional Chapter tier** for 3rd class (§1 data-model implication); 4th class stays Unit → Objective. Confirm whether the built 3rd-class DB "sections" are the numbered Units or the lettered chapters before migrating.
3. **Confirm the `EXAM_WEIGHTINGS` source.** The SOPEEC *syllabus* lists structure but **not** per-area mark weightings. The per-objective/area exam weights driving readiness + the Exam Map + the "54% thermodynamics" claim need a sourced basis (the per-paper question PDFs `course-content/SOPEEC/.../*-questions.pdf` may reveal the real distribution — analyze them to derive honest weightings). Until sourced, treat weightings as estimates and don't publish "54%" as fact.
4. **Map the built lessons to this tree** to verify coverage (the audit says 227 lessons / every objective covered; this doc is the checklist: 107 4th-class objectives + the 3rd-class lettered sub-topics).
5. **Specialty tickets** (refrigeration, compressor, special boiler — in the class ladder) have their own SOPEEC syllabi not covered here; out of scope for 4th/3rd launch.
