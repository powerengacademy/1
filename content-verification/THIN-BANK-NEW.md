# Thin-bank top-ups — 41 NEW draft questions for sign-off

Authored to bring 20 under-floor objectives up to 10 questions. Inserted as DRAFTS (not served). Review; on your OK I flip them to published + human_verified.

### [3rd 3a2-t10-e] A 12-pole alternator is driven so that it generates a frequency of 50 Hz. At what speed must it rotate?
- A [KEY]: 500 rpm
- B: 250 rpm
- C: 600 rpm
- D: 1000 rpm

_Using the AC machine relationship N = 120 f / P (P = total poles), N = 120 x 50 / 12 = 500 rpm. Option B (250 rpm) uses the constant 60 instead of 120 (N = 60 f / P); that 60 belongs to the pole-pair form f = pN/60, and applying it to total poles halves the speed. Option C (600 rpm) substitutes 60 Hz in place of the stated 50 Hz, the misread-frequency trap. Option D (1000 rpm) divides by the 6 pole pairs instead of the 12 total poles, the classic pairs/total confusion._

---

### [3rd 3a2-t10-e] A low-speed hydroelectric generator turns at only 100 rpm yet must deliver 60 Hz. How many poles (total) must it have?
- A: 36 poles
- B [KEY]: 72 poles
- C: 144 poles
- D: 200 poles

_Rearranging the relationship to solve for poles, P = 120 f / N = 120 x 60 / 100 = 72 poles; slow hydro machines genuinely need many poles. Option A (36 poles) uses the constant 60 (P = 60 f / N), which yields the number of pole PAIRS and reports it as total poles, the pairs/total confusion. Option C (144 poles) treats the correct 72 as pole pairs and doubles it again, applying the pairs-to-total conversion one time too many. Option D (200 poles) inverts the formula to P = 120 N / f, swapping speed and frequency, the transposition trap._

---

### [3rd 3a2-t10-e] Two alternators are synchronized in parallel on the same 60 Hz bus. One machine has 4 poles; the second has 10 poles. At what speed must the 10-pole machine be driven?
- A [KEY]: 720 rpm
- B: 1800 rpm
- C: 360 rpm
- D: 1440 rpm

_Paralleled machines must match FREQUENCY, not speed, so each runs at its own synchronous speed: N = 120 f / P = 120 x 60 / 10 = 720 rpm. Option B (1800 rpm) is the 4-pole machine's speed and reflects the misconception that paralleled machines must turn at the same rpm; with different pole counts they run at different speeds but the same frequency. Option C (360 rpm) uses the constant 60 instead of 120, halving the result. Option D (1440 rpm) divides by the 5 pole pairs instead of the 10 total poles, the pairs/total confusion._

---

### [3rd 3a2-t10-e] Generator X has 2 poles and Generator Y has 8 poles, and both must supply the same 60 Hz system. How do their required driving speeds compare?
- A [KEY]: Generator X must run four times faster than Generator Y
- B: Generator Y must run four times faster than Generator X
- C: Generator X must run twice as fast as Generator Y
- D: Both must run at the same speed because the frequency is identical

_Since N = 120 f / P, speed is inversely proportional to pole count at fixed frequency. X (2 poles) needs 3600 rpm and Y (8 poles) needs 900 rpm, and 3600 / 900 = 4, so X must run four times faster. Option B reverses the inverse relationship, wrongly assuming more poles means higher speed (a direct-proportion error). Option C applies the 2-versus-8 pole counts as a factor of only 2 instead of the true factor of 4. Option D is the common misconception that equal frequency forces equal speed; in reality equal frequency with different pole counts forces different speeds._

---

### [3rd 3a1-t3-f] Two identical bare steam pipes run side by side at the same temperature; one is painted dull black and rough, the other is polished bright aluminium. Which statement correctly compares their heat loss by radiation?
- A: The polished pipe loses more heat because bright surfaces are the best radiators
- B [KEY]: The dull black pipe loses more heat because dark, rough surfaces are better radiators
- C: Both pipes lose equal radiant heat because their surface temperatures are equal
- D: Neither pipe loses heat by radiation because the surrounding air is the medium

_A dull, dark, rough surface is a good emitter (and absorber) of radiant energy, so the black pipe loses more heat by radiation than the polished one; this is why bright or aluminium lagging jackets are used to REDUCE radiant loss. Option A reverses the rule: bright, polished surfaces are poor radiators (good reflectors), the classic emitter/reflector mix-up. Option C is the trap of thinking radiant emission depends only on temperature; at the same temperature the emissivity of the surface still controls the rate. Option D is wrong because radiation is electromagnetic waves and needs no medium at all; it travels even through a vacuum._

---

### [3rd 3a1-t3-f] A flat boiler wall 25 mm thick and 3.0 m^2 in area conducts 9000 W of heat with a temperature difference of 50 degC across it. Using Q = kA(deltaT)/L, what is the thermal conductivity k of the wall material?
- A: 4.5 W/m degC
- B: 60 W/m degC
- C [KEY]: 1.5 W/m degC
- D: 1500 W/m degC

_Rearrange to k = QL/(A x deltaT) = (9000 x 0.025)/(3.0 x 50) = 225/150 = 1.5 W/m degC. Option D (1500) leaves the thickness in millimetres (uses L = 25 instead of 0.025 m), a unit-conversion error that inflates the answer 1000-fold. Option A (4.5) drops the area term, computing QL/deltaT only. Option B (60) drops the thickness term, computing Q/(A x deltaT). Always convert the wall thickness to metres and keep all four quantities in the formula._

---

### [3rd 3a1-t3-f] A vacuum (Thermos) flask keeps liquids hot using a vacuum between its double glass walls and silvered (mirror) inner surfaces. Which statement correctly explains how each feature limits heat transfer?
- A [KEY]: The vacuum stops conduction and convection; the silvering reduces radiation
- B: The silvering stops conduction and convection; the vacuum reduces radiation
- C: The vacuum stops radiation and convection; the silvering reduces conduction
- D: The silvering stops radiation and conduction; the vacuum reduces convection

_Conduction and convection both require a material medium (solid molecules or a moving fluid), so removing the air to form a vacuum defeats both; the silvered surfaces are poor emitters and good reflectors, which cuts the radiant loss that can still cross the empty gap. Option B swaps the roles and wrongly claims the vacuum blocks radiation, but radiation needs no medium and passes straight through a vacuum. Option C wrongly assigns conduction reduction to the silvering and claims the vacuum blocks radiation. Option D again credits the silvering with stopping conduction, which it does not do. Match each barrier to the mode that depends on a medium versus the mode that does not._

---

### [4th 4b-b7-obj-1] Which early device is generally credited as the first to demonstrate that steam could produce mechanical motion?
- A [KEY]: The aeolipile built by Hero of Alexandria
- B: The atmospheric engine built by Thomas Newcomen
- C: The pumping engine built by Thomas Savery
- D: The double-acting engine built by James Watt

_Correct: Hero of Alexandria's aeolipile, built in ancient times, was a hollow sphere that spun as steam escaped from bent nozzles, the first device to turn steam's energy into motion (by reaction). Newcomen's atmospheric engine (B) was an 18th-century working engine, far later, and is the trap for those who recall the first PRACTICAL engine rather than the first DEMONSTRATION. Savery's 'Miner's Friend' (C) was an early pump but came after Hero and did no rotary work. Watt's double-acting engine (D) is later still and represents a refinement, not the origin._

---

### [4th 4b-b7-obj-1] What was James Watt's principal improvement that greatly increased the efficiency of the early steam engine?
- A: Adding a heavy flywheel to store rotational energy
- B: Replacing the piston with a bladed rotating wheel
- C [KEY]: Adding a separate condenser to keep the cylinder hot
- D: Raising the steam pressure well above atmospheric

_Correct: Watt added a separate condenser so the steam was condensed in a vessel apart from the cylinder, letting the working cylinder stay hot; the older Newcomen engine wasted heat by cooling and reheating the cylinder each stroke. The flywheel (A) smooths speed and is a real part of an engine, but it stores energy rather than improving thermal efficiency, so it is the storage-versus-efficiency trap. Replacing the piston with a bladed wheel (B) describes the steam TURBINE (Parsons), a later and different machine. Raising pressure above atmospheric (D) was Trevithick's high-pressure work, not Watt's signature contribution._

---

### [4th 4b-b7-obj-1] Why is the reciprocating steam engine classified as an external-combustion engine?
- A: The fuel is burned inside the working cylinder
- B [KEY]: The fuel is burned outside the working cylinder
- C: It exhausts its spent steam to the atmosphere
- D: It runs on stored steam pressure and burns no fuel

_Correct: in a steam engine the fuel is burned in a separate boiler (outside the cylinder) to raise steam, and that steam is then admitted to the cylinder to do work; combustion is EXTERNAL to the working space. Option A states the opposite and describes an INTERNAL-combustion engine such as a gasoline or diesel engine, the central trap. Option C misreads 'external' as referring to where the spent steam goes rather than where combustion occurs. Option D is wrong because a steam plant most certainly burns fuel; the steam carries the heat released by that external combustion._

---

### [3rd 3a2-t10-c] A sinusoidal current has a maximum (peak) value of 50 A. What is its average value taken over one half cycle?
- A: 35.35 A
- B [KEY]: 31.85 A
- C: 25.00 A
- D: 100.0 A

_The average value of a sine wave over a half cycle is 0.637 x maximum = 0.637 x 50 = 31.85 A. Option A (35.35 A) applies the RMS factor 0.707 instead of the average factor 0.637 - the classic average/RMS mix-up, since both are fractions of the peak but only 0.637 is the half-cycle mean. Option C (25.00 A) assumes the average is simply half the peak, which is true for a triangular wave but not a sinusoid. Option D (100.0 A) is the peak-to-peak value (2 x 50), a swing rather than an average. Note 0.637 is always smaller than the RMS factor 0.707, so the average is the lowest of the meaningful values._

---

### [3rd 3a2-t10-c] A sinusoidal voltage is expressed as v = 170 sin(theta). What is the instantaneous voltage when theta = 30 degrees?
- A: 147.2 V
- B: 120.2 V
- C [KEY]: 85.0 V
- D: 170.0 V

_The instantaneous value is v = Vmax x sin(theta) = 170 x sin(30 degrees) = 170 x 0.5 = 85.0 V. Option A (147.2 V) uses cos(30 degrees) = 0.866 instead of sin - the cofunction error of reading the wrong trig ratio for the angle measured from the zero crossing. Option B (120.2 V) multiplies the peak by 0.707, treating every angle as if it were 45 degrees or confusing the instantaneous value with the RMS value. Option D (170.0 V) simply reports the peak, ignoring that the angle of 30 degrees places the waveform well below its crest. Instantaneous value depends on sin of the actual phase angle measured from the zero point._

---

### [3rd 3a2-t10-c] In a 60 Hz circuit, the current waveform lags the voltage waveform by a time interval of 1.39 ms. What is the phase angle between them?
- A: 15 degrees
- B: 25 degrees
- C: 60 degrees
- D [KEY]: 30 degrees

_One full cycle (360 degrees) of a 60 Hz wave has a period T = 1/60 = 16.67 ms. The phase angle = (time lag / period) x 360 = (1.39 / 16.67) x 360 = 30 degrees. Option A (15 degrees) multiplies the time ratio by 180 instead of 360, treating a half cycle as a full revolution - the half-cycle/full-cycle confusion. Option C (60 degrees) divides by the half-period (8.33 ms) rather than the full period, doubling the answer. Option B (25 degrees) is an off-value result from rounding the period to 16 ms or mishandling the division. A complete cycle is always 360 degrees over the full period T = 1/f._

---

### [3rd 3b2-t25-a] A maintenance team leader delegates a specific pump overhaul to a trades person on the crew. Which statement best describes how responsibility and accountability now apply to that job?
- A: Both responsibility and accountability transfer fully to the trades person
- B [KEY]: Responsibility may be delegated, but accountability stays with the leader
- C: Accountability may be delegated, but responsibility stays with the leader
- D: Neither responsibility nor accountability may be delegated at all

_Correct: a leader can delegate the responsibility to carry out a task, but the leader who delegates remains accountable for the outcome to those above. That is the core management principle of an accountability structure. Option A is the common 'delegation washes my hands' misconception; handing off the work does not hand off accountability. Option C reverses the two terms, the classic accountability/responsibility swap the chapter warns against. Option D is wrong because responsibility for day-to-day tasks is delegated constantly down a normal chain of command; it is only accountability that cannot be passed off._

---

### [3rd 3b2-t25-a] An operator prepares a written end-of-shift report and a suggestion to improve a feedwater routine, then forwards them to the shift supervisor. On the internal communications model, how is this flow of communication classified?
- A: Downward communication
- B [KEY]: Upward communication
- C: Horizontal communication
- D: External communication

_Correct: a report or suggestion travelling from a worker to a higher level (supervisor) is upward communication, the flow that carries reports, feedback, and ideas up the chart. Option A, downward, is the opposite direction (orders, policies, and instructions passing from supervisor to operator). Option C, horizontal, is communication between people or departments at the same level, such as operations talking to maintenance; the supervisor is above the operator, not alongside, so this is the direction trap. Option D, external, involves parties outside the organization (regulators, suppliers, public); a shift report stays inside the plant._

---

### [3rd 3b2-t25-a] A newly hired operator is unsure of a procedure and, rather than asking the immediate supervisor, goes straight to the plant manager for an answer. Why is bypassing the established chain of communication generally discouraged?
- A: It allows decisions to be made considerably faster than usual
- B [KEY]: It leaves the immediate supervisor uninformed, weakening accountability
- C: It always produces a technically incorrect answer from the manager
- D: It is forbidden by provincial boiler regulations in every case

_Correct: skipping a level cuts the immediate supervisor out of the loop, so the person accountable for that operator and that area no longer knows what was asked or decided, which undermines coordination and the accountability structure. Option A treats skipping the chain as a benefit; speed gained by going over a supervisor's head is not the point and it damages the structure that keeps everyone informed. Option C overstates the case, since the manager may well give a correct answer, the problem is the broken chain, not the technical content. Option D invents a regulatory ban; the chain of communication is an organizational and management practice, not a statutory requirement under boiler regulations._

---

### [3rd 3a1-t2-b] On a level surface, the coefficient of friction between two contacting bodies is best defined as which of the following?
- A: The ratio of the friction force to the weight of the object
- B: The ratio of the normal reaction force to the friction force
- C [KEY]: The ratio of the friction force to the normal reaction force
- D: The product of the friction force and the normal reaction force

_Correct: the coefficient of friction is mu = F / RN, the ratio of the friction force F to the normal reaction force RN. Option A swaps RN for the weight W; that substitution only happens to give the same number on a level floor with a purely horizontal effort (where RN = W), but it is not the definition and fails the moment an applied force has a vertical component that changes RN. Option B inverts the ratio (RN/F instead of F/RN), giving the reciprocal. Option D uses the wrong operation entirely, multiplying the two forces instead of dividing them, which would not even yield a dimensionless number._

---

### [3rd 3a1-t2-b] A 600 kg skid rests on a level floor where the static coefficient of friction is 0.30. It is pulled by an effort applied at 20 degrees ABOVE the horizontal. What pulling force is required to just start it moving? Use g = 9.81 m/s^2. (cos 20 = 0.9397, sin 20 = 0.3420)
- A: 1766 N
- B [KEY]: 1694 N
- C: 1879 N
- D: 2110 N

_Correct: an upward-angled pull lifts part of the load, so RN = W - P sin20. Balancing horizontally, P cos20 = mu*RN = mu(W - P sin20). Solving for P gives P = mu*W / (cos20 + mu*sin20) = (0.30 x 5886) / (0.9397 + 0.30 x 0.3420) = 1765.8 / 1.0423 = 1694 N. Option A (1766 N) is mu*W with the angle ignored entirely, treating the effort as if it were horizontal. Option C (1879 N) keeps RN = W (forgetting the upward component reduces the normal reaction) and divides only by cos20: 1765.8/0.9397. Option D (2110 N) reverses the sign in the denominator (cos20 - mu*sin20), which corresponds to pushing the load DOWN into the floor and increasing RN, the opposite of an upward pull._

---

### [3rd 3a1-t1-c] An annular steel ring plate has an outer radius of 0.6 m and an inner radius of 0.4 m. What is the area of the flat ring (the metal face)? Use pi = 3.1416.
- A [KEY]: 0.628 m^2
- B: 1.131 m^2
- C: 1.634 m^2
- D: 0.126 m^2

_The area of an annulus (a ring) is the outer circle minus the inner circle: A = pi(R^2 - r^2) = 3.1416 x (0.6^2 - 0.4^2) = 3.1416 x (0.36 - 0.16) = 3.1416 x 0.20 = 0.628 m^2. Option B (1.131) is pi x R^2 = 3.1416 x 0.36, which uses only the outer circle and forgets to subtract the central hole. Option C (1.634) is pi(R^2 + r^2), adding the two circles instead of subtracting them. Option D (0.126) is pi(R - r)^2 = 3.1416 x 0.2^2, the common error of subtracting the radii first and then squaring, instead of squaring each radius first then subtracting._

---

### [3rd 3a1-t1-c] A spherical storage tank has a radius of 5 m. What is its total outside surface area? Use the formula A = 4 pi r^2 and pi = 3.1416.
- A: 78.54 m^2
- B [KEY]: 314.16 m^2
- C: 523.60 m^2
- D: 62.83 m^2

_Surface area of a sphere = 4 pi r^2 = 4 x 3.1416 x 5^2 = 4 x 3.1416 x 25 = 314.16 m^2. Option A (78.54) is pi x r^2, the area of a single great circle, dropping the factor of 4 that accounts for the whole curved surface. Option C (523.60) is the sphere VOLUME, (4/3) pi r^3 = 4.18879 x 125, the classic volume-for-surface-area mix-up (and it would carry units of m^3, not m^2). Option D (62.83) is 4 pi r = 4 x 3.1416 x 5, which omits the square on the radius and gives a length, not an area._

---

### [3rd 3b1-t15-a] Which feedwater impurity is the principal cause of localized pitting corrosion in boiler tubes, drums, and economizer surfaces?
- A [KEY]: Dissolved oxygen
- B: Dissolved carbon dioxide
- C: Calcium bicarbonate hardness
- D: Colloidal silica

_Dissolved oxygen is the chief agent of pitting (localized) corrosion: it attacks small anodic spots on the steel and drills deep, penetrating pits that can perforate a tube even when overall metal loss is small, which is why feedwater is deaerated and an oxygen scavenger is dosed. Option B (carbon dioxide) is a real corrosive gas but it produces general, grooving acid attack in the CONDENSATE and return lines, not boiler pitting — confusing the two corrosive gases is the named trap. Option C (calcium bicarbonate hardness) deposits insulating scale on heating surfaces; it causes overheating, not pitting. Option D (silica) forms hard glassy scale and volatile turbine deposits, again a scaling/deposit problem, not a pitting corrosion problem._

---

### [3rd 3b1-t15-a] Among the calcium and magnesium scales deposited from hard feedwater, which forms the hardest, densest, and most adherent scale that is the most difficult to remove from boiler heating surfaces?
- A: Calcium carbonate
- B [KEY]: Calcium sulfate
- C: Magnesium carbonate
- D: Calcium bicarbonate

_Calcium sulfate (gypsum-type) scale is hard, dense, tightly adherent, and very difficult to remove because its solubility falls as temperature rises, so it bakes onto the hottest surfaces as a tenacious layer. Option A (calcium carbonate) is the MOST COMMON scale, which is exactly why it is wrongly assumed to be the worst — but it is comparatively soft, porous, and flakes off relatively easily, so 'most common' is not 'hardest.' Option C (magnesium carbonate) tends to form a softer, less troublesome deposit and is not the hardest. Option D (calcium bicarbonate) is a trap because it is the DISSOLVED form of temporary hardness carried in solution; on heating it decomposes and precipitates as calcium carbonate rather than depositing as bicarbonate scale itself, so it is not a scale species._

---

### [3rd 3b1-t15-d] Why are boiler chemical feed pumps almost always of the positive-displacement (metering) type rather than centrifugal?
- A: A centrifugal pump cannot handle the corrosive chemicals, whereas a metering pump can
- B: A metering pump runs faster, which disperses the chemical more thoroughly in the drum
- C [KEY]: A metering pump delivers a fixed, accurate volume per stroke against full boiler pressure
- D: A centrifugal pump would overdose the boiler because its flow never changes with load

_Correct: a positive-displacement metering pump (plunger or diaphragm) discharges a fixed, accurately measured volume on every stroke regardless of the discharge pressure, and it can develop a pressure higher than boiler pressure so the chemical actually enters the drum or line. Option A is a material-selection issue, not a pump-type issue: both pump types can be built of corrosion-resistant materials, so corrosion is not the reason. Option B is wrong because dispersion in the drum has nothing to do with pump speed; the reason is metered volume, not mixing. Option D states the opposite of the truth, the named trap: a centrifugal pump's flow DOES change with discharge pressure (it falls off as boiler pressure rises), which is exactly why it cannot meter a dependable dose._

---

### [3rd 3b1-t15-d] A positive-displacement chemical feed pump injects into the boiler feed line. Which protective device is essential on the pump discharge, and why?
- A [KEY]: A relief valve, because the pump keeps building pressure against a shut discharge until a part fails
- B: A foot valve, because the pump cylinder must stay primed with chemical between strokes
- C: An orifice plate, because the chemical must be throttled down before it enters the steam drum
- D: A vacuum breaker, because the day tank would otherwise collapse as it is drawn down

_Correct: a positive-displacement pump moves the same volume each stroke no matter what, so if its discharge is blocked or a downstream valve is shut, pressure climbs without limit until piping, the pump head, or a gasket ruptures. A relief valve set above normal injection pressure is therefore mandatory to protect the line. Option B confuses the device's purpose: a foot valve sits in the suction/tank, not on the discharge, and priming is not the hazard being guarded against. Option C is wrong because the pump must develop pressure ABOVE drum pressure to inject; throttling it down with an orifice would prevent injection, the reverse of what is needed. Option D names a suction-side concern (tank venting) and misapplies it to the discharge, where overpressure, not collapse, is the danger._

---

### [3rd 3b1-t17-a] In submerged arc welding (SAW), what shields the arc and the molten weld pool from atmospheric oxygen and nitrogen?
- A: A continuous flow of inert argon or helium gas
- B [KEY]: A blanket of granular flux laid over the joint
- C: The baked flux coating on a covered electrode
- D: A ceramic cup directing gas at the tungsten

_In SAW the arc and weld pool are buried beneath a layer of loose granular flux fed ahead of the welding head; the flux melts to form slag and gases that completely cover the molten metal, which is why the process is called 'submerged' (the arc is hidden, with no visible flash). Option A describes the inert shielding gas of GMAW/GTAW, not SAW, which uses no shielding gas at all. Option C describes the flux coating bonded to an SMAW stick electrode; SAW uses a bare wire electrode with the flux supplied separately as granules. Option D describes the gas cup of a GTAW torch, an entirely different process. The trap is confusing the three shielding methods (separate granular flux vs. inert gas vs. bonded electrode coating)._

---

### [3rd 3b1-t17-a] Aluminum is to be joined by gas tungsten arc welding (GTAW). Which type of welding current is normally selected so that the tenacious aluminum-oxide film is broken up during welding?
- A: Direct current, electrode negative
- B: Direct current, electrode positive
- C [KEY]: Alternating current (AC)
- D: High-frequency pulsed current

_Alternating current is chosen for GTAW of aluminum because each electrode-positive half-cycle provides the surface 'cleaning' action that breaks up the refractory aluminum-oxide film, while each electrode-negative half-cycle gives penetration and keeps the tungsten cool; AC blends both effects every cycle. Option A (DCEN) puts most heat in the work and gives good penetration but provides NO oxide cleaning, so it leaves the oxide intact (DCEN is the choice for steel). Option B (DCEP) does give cleaning but drives most heat into the electrode, overheating and balling the tungsten while giving only shallow penetration, so it is impractical for all but the thinnest work. Option D, high-frequency, is an arc-starting and arc-stabilizing aid superimposed on the current, not the polarity selection itself, so it does not answer which current type cleans the oxide._

---

### [4th 4a-a-obj-1] A 1500 kg vehicle traveling at 20 m/s is brought to rest by a steady braking force in 8 s. What is the magnitude of that braking force?
- A: 30000 N
- B [KEY]: 3750 N
- C: 1875 N
- D: 187.5 N

_First find the (de)acceleration: a = (v - u)/t = (0 - 20)/8 = -2.5 m/s^2, so its magnitude is 2.5 m/s^2. Then F = m x a = 1500 x 2.5 = 3750 N. Option A (30000 N) treats the 20 m/s velocity as if it were the acceleration (F = m x v), omitting the division by time entirely - the most common slip. Option C (1875 N) inserts a spurious factor of one-half, borrowing the 1/2 from the kinetic-energy formula where it does not belong in F = ma, giving exactly half the true force. Option D (187.5 N) divides the mass by the time (1500/8), confusing the multiply-by-acceleration operation with a quotient. Note that even though the vehicle is decelerating, the force MAGNITUDE is what is asked, so the negative sign is dropped in the final answer._

---

### [4th 4a-a-obj-1] Which statement correctly distinguishes a scalar quantity from a vector quantity in mechanics?
- A [KEY]: A scalar has magnitude only, while a vector has both magnitude and direction
- B: A scalar has direction only, while a vector has magnitude alone
- C: A scalar has both magnitude and direction, while a vector has magnitude only
- D: A scalar applies only at rest, while a vector applies only during motion

_Correct: a scalar is fully described by magnitude alone (for example mass, speed, energy, and time), while a vector requires both magnitude and direction (for example velocity, force, and acceleration). Option B reverses the magnitude attribute, claiming a scalar carries only direction - direction is precisely what a scalar lacks. Option C swaps the two definitions outright, the classic scalar/vector reversal trap, giving the scalar the vector's pair of attributes. Option D invents a rest-versus-motion distinction that does not exist; mass is a scalar yet a moving body still has it, and a force is a vector whether or not the body moves, so the test is magnitude-only versus magnitude-and-direction, never the state of motion._

---

### [3rd 3a1-t1-a] Ohm's law for a circuit is written V = I x R. Transpose the formula to make R the subject, then find R when V = 240 and I = 16.
- A: R = 0.067
- B [KEY]: R = 15
- C: R = 224
- D: R = 3840

_To isolate R, divide both sides of V = I x R by I, giving R = V / I = 240 / 16 = 15. Option A (0.067) inverts the division and computes I / V = 16 / 240; flipping the ratio is the most common transposition error when the unknown starts on the multiplied side. Option C (224) treats the I x R product as if it were a sum and transposes by subtraction, R = V - I = 240 - 16, confusing a factor with an added term. Option D (3840) multiplies instead of dividing, R = V x I, which is the wrong inverse operation entirely. The rule is that a multiplying factor moves across by division, so R = V / I._

---

### [3rd 3a1-t1-a] Solve the equation 3(x - 4) = 2(x + 1) for x.
- A: x = -10
- B: x = 13
- C [KEY]: x = 14
- D: x = 6

_Expand both brackets first: 3(x - 4) = 3x - 12 and 2(x + 1) = 2x + 2, giving 3x - 12 = 2x + 2. Transpose the 2x to the left and the -12 to the right: 3x - 2x = 2 + 12, so x = 14. Option A (-10) comes from a sign slip when collecting the constants, writing 3x - 2x = 2 - 12 instead of +12, the classic transposition sign error. Option B (13) results from multiplying only the x inside the right bracket and forgetting to multiply the +1 by 2 (using 2x + 1), an incomplete-distribution error. Option D (6) multiplies the first term of the left bracket by 3 but leaves the -4 unmultiplied (using 3x - 4), the same incomplete-distribution mistake on the other side. Every term inside a bracket must be multiplied by the factor outside it._

---

### [3rd 3a2-t7-a] A fuel analysis gives the exact theoretical (stoichiometric) air required, yet boilers are deliberately operated with some excess air. What is the primary reason for supplying this excess air?
- A [KEY]: To make sure each fuel particle meets enough oxygen to burn fully
- B: To raise the peak flame temperature reached inside the furnace
- C: To reduce the total volume of flue gas passing up the stack
- D: To lower the proportion of nitrogen carried in with the air

_Correct: in a real furnace the fuel and air never mix perfectly in the available time, so a margin of excess air is supplied to guarantee that every combustible particle finds the oxygen it needs, preventing CO and soot from forming. Option B is the trap that 'more air means a hotter flame'; in fact excess air dilutes the gases and carries heat away, so it LOWERS flame temperature rather than raising it. Option C is backward: excess air INCREASES flue-gas volume and stack heat loss, which is why too much excess air hurts efficiency. Option D misunderstands air composition: air stays roughly 23% O2 and 77% N2 by mass no matter how much is supplied, so you cannot change the nitrogen fraction by adding air._

---

### [3rd 3a2-t7-a] Among the requirements for complete combustion, adequate turbulence in the furnace is needed mainly to accomplish which of the following?
- A: Extend the time the gases remain within the furnace volume
- B: Raise the gas temperature above the fuel's ignition point
- C [KEY]: Mix the fuel thoroughly with air so oxygen reaches all the fuel
- D: Carry the ash particles out through the flue gas passages

_Correct: turbulence brings the combustion air into intimate contact with the fuel, so oxygen reaches every particle and the burn goes to completion. Option A names the separate 'time' requirement (gases must have enough residence time to finish burning), not turbulence. Option B names the separate 'temperature' requirement (the fuel must be brought to and held above its ignition/kindling temperature); confusing one of the three T's for another is the classic trap here. Option D is wrong because turbulence is provided to mix the air and fuel, not to sweep ash out of the furnace._

---

### [3rd 3a2-t8-d] A seamless steam pipe has an outside diameter D of 219.1 mm and a wall thickness t of 8.18 mm. Using the PG-27.2.2 relationship solved for pressure, P = 2SEt/(D - 2yt), with S = 110 MPa, E = 1.0, and y = 0.4, what is the maximum allowable working pressure?
- A: 8.21 MPa
- B [KEY]: 8.47 MPa
- C: 7.98 MPa
- D: 4.23 MPa

_Correct: numerator 2SEt = 2 x 110 x 1.0 x 8.18 = 1799.6; denominator D - 2yt = 219.1 - (2 x 0.4 x 8.18) = 219.1 - 6.544 = 212.556; P = 1799.6/212.556 = 8.47 MPa. Option A (8.21) drops the 2yt correction and divides by D alone, ignoring the temperature-coefficient term that shrinks the effective denominator. Option C (7.98) reverses the sign and ADDS 2yt (denominator 225.644), the classic sign error on the y term. Option D (4.23) omits the factor of 2 in the numerator (uses SEt instead of 2SEt), halving the pressure. All units stay in MPa and mm so the ratio is dimensionally consistent._

---

### [3rd 3a2-t8-d] As the metal operating temperature of a steel steam pipe rises, how does the maximum allowable stress value S used in the PG-27 thickness formula behave, and what is the effect on the required wall thickness?
- A: S increases, so a thinner wall is required
- B: S stays constant, so the wall thickness is unaffected
- C [KEY]: S decreases, so a thicker wall is required
- D: S decreases, so a thinner wall is required

_Correct: the maximum allowable stress S is tabulated against metal temperature and falls as temperature climbs because steel loses strength when hot. In t = PD/(2SE + 2yP) a smaller S makes the denominator smaller, so the required wall thickness t increases. Option A reflects the misconception that hotter metal is stronger (S rising), which is backwards. Option B treats S as a fixed material constant rather than a temperature-dependent value read from the code tables. Option D correctly recognizes that S decreases but mishandles the formula, concluding a thinner wall; a lower S in the denominator actually demands MORE thickness, not less._

---

### [4th 4a-a-obj-2] An 8 m beam is simply supported at each end (R1 at the left, R2 at the right). It carries a 300 N point load 2 m from the left support and a 500 N point load 6 m from the left support. Taking moments about R1, what is the reaction R2 at the right support?
- A: 350 N
- B: 400 N
- C [KEY]: 450 N
- D: 800 N

_Correct: take moments about R1 so that R1 (acting at the pivot) drops out. R2 x 8 = (300 x 2) + (500 x 6) = 600 + 3000 = 3600, so R2 = 3600/8 = 450 N. Option A (350 N) is actually R1 (the total load 800 N minus R2), the trap of solving for the wrong reaction or summing moments about the wrong support. Option B (400 N) splits the total load evenly (800/2), which is only valid for a symmetric load and ignores that the 500 N load sits closer to R2. Option D (800 N) is the total downward load, the error of dumping the whole load onto one support and forgetting to take moments at all._

---

### [4th 4a-a-obj-2] A horizontal shaft is acted on by two forces: a 40 N force whose line of action is 0.5 m from the centre, tending to turn the shaft clockwise, and a 30 N force 0.8 m from the centre, tending to turn it counterclockwise. What is the net (resultant) turning moment about the centre?
- A: 4 N.m clockwise
- B [KEY]: 4 N.m counterclockwise
- C: 20 N.m clockwise
- D: 44 N.m counterclockwise

_Correct: compute each moment as force x perpendicular distance, then subtract opposing senses. Clockwise = 40 x 0.5 = 20 N.m; counterclockwise = 30 x 0.8 = 24 N.m. Net = 24 - 20 = 4 N.m, and because the larger moment is counterclockwise the resultant acts counterclockwise. Option A (4 N.m clockwise) gets the right magnitude but the wrong sense, the misconception that the larger force (40 N) must dominate even though it has the smaller moment arm. Option C (20 N.m clockwise) reports only the clockwise moment and forgets the opposing 24 N.m, the error of not balancing both moments. Option D (44 N.m counterclockwise) adds the two moments (20 + 24) instead of subtracting, treating opposing moments as if they act in the same direction._

---

### [3rd 3a2-t8-c] Compared with steel piping of the same size, why must thermoplastic piping generally be given more frequent or continuous support along its run?
- A [KEY]: Its low modulus of elasticity lets it sag and creep under its own weight
- B: Its high internal pressure rating demands extra anchoring at each joint
- C: Its greater mass per metre overloads conventional steel pipe hangers
- D: Its high thermal conductivity requires supports to act as cooling points

_Correct: thermoplastics have a much lower modulus of elasticity (low stiffness) than steel, so an unsupported plastic span sags between hangers and, over time, slowly deforms (creep) under its own weight; closer or continuous support is needed to keep the line straight. Option B inverts a key fact - plastic piping is restricted to LOW pressures (see the B31.1 Appendix N limit), so high pressure is not the reason for extra support; this is the 'plastic is strong' trap. Option C reverses the weight comparison - plastic is far LIGHTER per metre than steel, not heavier, so it does not overload hangers. Option D misstates plastic's thermal behaviour - plastics are poor heat conductors (good insulators), the opposite of the claim, and supports are not cooling devices._

---

### [3rd 3a2-t7-e] Using the combustion relationship C + O2 -> CO2, how many kilograms of oxygen are required to completely burn 1 kg of carbon to carbon dioxide?
- A [KEY]: 2.67 kg
- B: 1.33 kg
- C: 3.67 kg
- D: 11.60 kg

_Correct: in C + O2 -> CO2 the masses are 12 kg carbon + 32 kg oxygen -> 44 kg CO2, so the oxygen needed per kg of carbon is 32/12 = 8/3 = 2.67 kg. Option B (1.33 kg) uses the incomplete-combustion reaction C + 1/2 O2 -> CO, giving 16/12 = 1.33 kg O2 — that is the oxygen to make carbon monoxide, not the full burn to CO2. Option C (3.67 kg) is the mass of CO2 produced per kg of carbon (44/12), confusing the product mass with the oxygen required. Option D (11.60 kg) divides 2.67 by 0.23 and reports the AIR required, not the oxygen — the air/oxygen mix-up; the question asked only for oxygen._

---

### [3rd 3b1-t14-a] A boiler operating at steady load experiences a sudden, large DECREASE in steam demand (a downstream valve closes quickly). Which sequence of effects correctly describes shrinkage in the steam drum?
- A [KEY]: Drum pressure rises, the steam bubbles below the water surface collapse, and the indicated drum level falls
- B: Drum pressure falls, the steam bubbles below the water surface expand, and the indicated drum level rises
- C: Drum pressure rises, the steam bubbles below the water surface expand, and the indicated drum level rises
- D: Drum pressure falls, the steam bubbles below the water surface collapse, and the indicated drum level falls

_Correct: when demand drops suddenly, less steam leaves the drum than is being generated, so drum pressure RISES. The higher pressure compresses and condenses the steam bubbles entrained in the water, the steam/water mixture occupies less volume, and the indicated level FALLS even though the actual mass of water is unchanged - this is shrinkage. Option B describes SWELL exactly backwards into this scenario (falling pressure, expanding bubbles, rising level); that is what happens on a sudden demand INCREASE, the opposite event, so it is the classic swell/shrinkage reversal trap. Option C keeps the correct pressure rise but wrongly says the bubbles expand and the level rises - it misapplies the idea that more pressure means more steam volume, when in fact higher pressure collapses the bubbles. Option D pairs a falling pressure (a demand-increase symptom) with collapsing bubbles, an internally inconsistent mix that cannot occur together. The hazard is that a single-element controller reads the false low level and ADDS feedwater during shrinkage, the wrong correction._

---

### [3rd 3a1-t2-d] A motor shaft delivers a steady torque of 150 N m while rotating at 1500 rpm. What power is being transmitted by the shaft? (Use power = 2 x pi x N x T, with N in revolutions per second.)
- A: 3.75 kW
- B [KEY]: 23.56 kW
- C: 225 kW
- D: 1414 kW

_Correct: convert speed to rev/s first, N = 1500/60 = 25 rev/s, then power = 2 x pi x N x T = 2 x 3.1416 x 25 x 150 = 23 562 W = 23.56 kW. Option A (3.75 kW) drops the 2 x pi factor entirely (it uses N x T / 60 = 1500 x 150 / 60), the misconception that one revolution equals one radian instead of 2 x pi radians. Option C (225 kW) is T x N with N left in rpm and the 2 x pi omitted (150 x 1500 = 225 000 W), combining both the no-conversion and the no-2-pi errors. Option D (1414 kW) keeps the 2 x pi but forgets to convert rpm to rev/s (2 x pi x 1500 x 150), making the answer 60 times too large - the classic per-minute/per-second mix-up._

---

### [4th 4a-h-obj-2] After the magnetizing current is switched off, an iron-cored electromagnet still holds a small amount of magnetism in its core. This retained magnetism is correctly termed:
- A: Core reluctance
- B [KEY]: Residual magnetism
- C: Core permeability
- D: Coercive force

_Correct: the magnetism that remains in a core after the magnetizing current is removed is residual magnetism (a measure of the material's retentivity). This is the property that lets a self-excited DC generator build up its own field from a small leftover flux when first started. Option A, reluctance, is the opposition a magnetic circuit offers to the establishment of flux (the magnetic analogue of resistance) and is not the leftover magnetism. Option C, permeability, is the ease with which a material carries or establishes flux while it is being magnetized, not what remains afterward. Option D, coercive force, is the reverse (demagnetizing) field that must be applied to drive the residual magnetism back to zero; it is the force used to REMOVE the retained magnetism, so it is the closely related trap, but it is not the retained magnetism itself._
