/**
 * @module data/code-lookup-data
 *
 * Original reference material for the CodeLookup open-book tool.
 *
 * IMPORTANT — IP NOTICE:
 * These tables and reference cards are our own original content.
 * Physical constants (steam properties, refrigerant properties) are
 * thermodynamic facts from the public-domain IAPWS-IF97 standard and are
 * not copyrightable. Formulas are mathematical expressions, also not
 * copyrightable. "Where to find it" cards are original navigational
 * summaries — they do NOT reproduce CSA/ASME text.
 *
 * Founder/SME task (flagged): verify all steam, R-134a, and formula values
 * before this content goes live. Values are sourced from IAPWS-IF97 and
 * standard engineering references; flag any discrepancy.
 */

export type CodeLookupEntry =
  | {
      kind: 'table';
      id: string;
      title: string;
      tags: string[];
      columns: string[];
      rows: (string | number)[][];
    }
  | {
      kind: 'formula';
      id: string;
      title: string;
      tags: string[];
      formula: string;
      variables: { symbol: string; description: string; units: string }[];
      notes?: string;
    }
  | {
      kind: 'reference';
      id: string;
      title: string;
      tags: string[];
      code: string;
      section: string;
      howTo: string;
    };

// ---------------------------------------------------------------------------
// TABLES
// ---------------------------------------------------------------------------

/**
 * Saturated Steam Properties by pressure (IAPWS-IF97).
 * Columns: Pressure (kPa) | Sat. Temp (°C) | vf (m³/kg) | vg (m³/kg) |
 *          hf (kJ/kg) | hfg (kJ/kg) | hg (kJ/kg)
 *
 * SME flag: verify each row against IAPWS-IF97 before publishing.
 */
const saturatedSteamByPressure: CodeLookupEntry = {
  kind: 'table',
  id: 'steam-sat-pressure',
  title: 'Saturated Steam Properties (by Pressure)',
  tags: [
    'steam',
    'saturated',
    'pressure',
    'thermodynamics',
    'specific volume',
    'enthalpy',
    'vf',
    'vg',
    'hf',
    'hfg',
    'hg',
    'tables',
    '100 kPa',
    '200 kPa',
    '300 kPa',
    '400 kPa',
    '500 kPa',
    '600 kPa',
    '700 kPa',
    '800 kPa',
    '900 kPa',
    '1000 kPa',
    '1200 kPa',
    '1500 kPa',
    '2000 kPa',
    'IAPWS',
    'IF97',
    'boiler',
  ],
  columns: [
    'Pressure (kPa)',
    'Sat. Temp (°C)',
    'vf (m³/kg)',
    'vg (m³/kg)',
    'hf (kJ/kg)',
    'hfg (kJ/kg)',
    'hg (kJ/kg)',
  ],
  // prettier-ignore
  rows: [
    //  P (kPa) | T_sat (°C) |    vf         |   vg     |   hf    |  hfg    |   hg
    [  100,       99.63,       0.001043,       1.6940,    417.44,   2258.0,   2675.5 ],
    [  200,      120.23,       0.001061,       0.8857,    504.71,   2201.6,   2706.3 ],
    [  300,      133.55,       0.001073,       0.6058,    561.15,   2163.5,   2724.7 ],
    [  400,      143.63,       0.001084,       0.4625,    604.74,   2133.4,   2738.1 ],
    [  500,      151.86,       0.001093,       0.3749,    640.23,   2108.0,   2748.2 ],
    [  600,      158.85,       0.001101,       0.3157,    670.56,   2086.3,   2756.8 ],
    [  700,      165.00,       0.001108,       0.2729,    697.22,   2066.3,   2763.5 ],
    [  800,      170.43,       0.001115,       0.2404,    721.11,   2048.0,   2769.1 ],
    [  900,      175.38,       0.001121,       0.2150,    742.83,   2031.1,   2773.9 ],
    [ 1000,      179.91,       0.001127,       0.1944,    762.81,   2015.3,   2778.1 ],
    [ 1200,      187.99,       0.001139,       0.1633,    798.65,   1986.2,   2784.8 ],
    [ 1500,      198.32,       0.001154,       0.1325,    844.89,   1947.3,   2792.2 ],
    [ 2000,      212.42,       0.001177,       0.09963,   908.79,   1890.7,   2799.5 ],
  ],
};

/**
 * Saturated Steam Properties by temperature (IAPWS-IF97).
 * Columns: Sat. Temp (°C) | Sat. Pressure (kPa) | vf (m³/kg) | vg (m³/kg) |
 *          hf (kJ/kg) | hfg (kJ/kg) | hg (kJ/kg)
 *
 * SME flag: verify each row against IAPWS-IF97 before publishing.
 */
const saturatedSteamByTemperature: CodeLookupEntry = {
  kind: 'table',
  id: 'steam-sat-temperature',
  title: 'Saturated Steam Properties (by Temperature)',
  tags: [
    'steam',
    'saturated',
    'temperature',
    'thermodynamics',
    'specific volume',
    'enthalpy',
    'vf',
    'vg',
    'hf',
    'hfg',
    'hg',
    'tables',
    '100°C',
    '120°C',
    '140°C',
    '160°C',
    '180°C',
    '200°C',
    '220°C',
    '240°C',
    '260°C',
    '280°C',
    '300°C',
    'IAPWS',
    'IF97',
    'boiler',
  ],
  columns: [
    'Sat. Temp (°C)',
    'Sat. Pressure (kPa)',
    'vf (m³/kg)',
    'vg (m³/kg)',
    'hf (kJ/kg)',
    'hfg (kJ/kg)',
    'hg (kJ/kg)',
  ],
  // prettier-ignore
  rows: [
    //  T (°C) | P_sat (kPa) |    vf         |    vg     |   hf    |  hfg    |   hg
    [ 100,       101.35,       0.001044,       1.6729,    419.06,   2256.9,   2675.6 ],
    [ 120,       198.54,       0.001060,       0.8919,    503.71,   2202.6,   2706.3 ],
    [ 140,       361.40,       0.001080,       0.5089,    589.13,   2144.7,   2733.9 ],
    [ 160,       618.23,       0.001102,       0.3071,    675.57,   2082.6,   2758.1 ],
    [ 180,      1002.2,        0.001127,       0.1941,    763.22,   2015.3,   2778.2 ],
    [ 200,      1554.9,        0.001157,       0.1274,    852.45,   1940.7,   2793.2 ],
    [ 220,      2319.6,        0.001190,       0.08619,   943.62,   1858.5,   2802.1 ],
    [ 240,      3347.0,        0.001229,       0.05977,  1037.6,    1766.5,   2804.2 ],
    [ 260,      4694.3,        0.001276,       0.04221,  1134.9,    1662.5,   2796.4 ],
    [ 280,      6417.0,        0.001333,       0.03017,  1236.0,    1543.6,   2779.6 ],
    [ 300,      8588.0,        0.001404,       0.02167,  1345.0,    1404.9,   2749.0 ],
  ],
};

/**
 * R-134a Saturation Properties (refrigerant).
 * Columns: Temp (°C) | Sat. Pressure (kPa) | hf (kJ/kg) | hg (kJ/kg)
 *
 * Values from standard R-134a saturation tables (ASHRAE-compatible).
 * SME flag: verify each row before publishing.
 */
const r134aSaturation: CodeLookupEntry = {
  kind: 'table',
  id: 'r134a-saturation',
  title: 'R-134a Saturation Properties',
  tags: [
    'R-134a',
    'refrigerant',
    'saturation',
    'refrigeration',
    'enthalpy',
    'hf',
    'hg',
    'pressure',
    'temperature',
    'CSA B52',
    '-20°C',
    '-10°C',
    '0°C',
    '10°C',
    '20°C',
    '30°C',
    '40°C',
  ],
  columns: ['Temp (°C)', 'Sat. Pressure (kPa)', 'hf (kJ/kg)', 'hg (kJ/kg)'],
  // prettier-ignore
  rows: [
    //  T (°C) | P_sat (kPa) |  hf (kJ/kg) |  hg (kJ/kg)
    [ -20,       132.68,        173.65,        386.55 ],
    [ -10,       200.74,        186.72,        392.28 ],
    [   0,       292.80,        200.00,        398.68 ],
    [  10,       414.61,        213.58,        404.33 ],
    [  20,       572.07,        227.49,        409.84 ],
    [  30,       770.64,        241.79,        415.04 ],
    [  40,      1016.60,        256.54,        419.84 ],
  ],
};

// ---------------------------------------------------------------------------
// FORMULAS
// ---------------------------------------------------------------------------

const bernoulliFormula: CodeLookupEntry = {
  kind: 'formula',
  id: 'bernoulli',
  title: "Bernoulli's Equation",
  tags: [
    'bernoulli',
    'fluid mechanics',
    'pressure',
    'velocity',
    'flow',
    'pipe',
    'head',
    'hydraulics',
  ],
  formula: 'P₁/ρ + v₁²/2 + g·z₁  =  P₂/ρ + v₂²/2 + g·z₂',
  variables: [
    { symbol: 'P₁, P₂', description: 'Static pressure at points 1 and 2', units: 'Pa' },
    { symbol: 'ρ', description: 'Fluid density (assumed constant)', units: 'kg/m³' },
    { symbol: 'v₁, v₂', description: 'Fluid velocity at points 1 and 2', units: 'm/s' },
    { symbol: 'g', description: 'Gravitational acceleration (9.81)', units: 'm/s²' },
    { symbol: 'z₁, z₂', description: 'Elevation above datum at points 1 and 2', units: 'm' },
  ],
  notes:
    'Applies to steady, incompressible, inviscid flow along a streamline. For real piping systems, add friction losses (head loss, h_L) to the right-hand side.',
};

const boilerEfficiencyFormula: CodeLookupEntry = {
  kind: 'formula',
  id: 'boiler-efficiency',
  title: 'Boiler Efficiency',
  tags: [
    'boiler',
    'efficiency',
    'thermal efficiency',
    'heat input',
    'steam generation',
    'fuel',
    'calorific value',
    'feedwater',
  ],
  formula: 'η = [ṁₛ · (hₛ − hfw)] / (ṁf · CV)',
  variables: [
    { symbol: 'η', description: 'Boiler thermal efficiency', units: 'dimensionless (0–1)' },
    { symbol: 'ṁₛ', description: 'Mass flow rate of steam produced', units: 'kg/s' },
    { symbol: 'hₛ', description: 'Specific enthalpy of steam leaving the boiler', units: 'kJ/kg' },
    { symbol: 'hfw', description: 'Specific enthalpy of feedwater entering the boiler', units: 'kJ/kg' },
    { symbol: 'ṁf', description: 'Mass flow rate of fuel burned', units: 'kg/s' },
    { symbol: 'CV', description: 'Calorific (heating) value of the fuel', units: 'kJ/kg' },
  ],
  notes:
    'Multiply η × 100 for percentage. Stack losses, radiation, and blow-down reduce η below 100%. Typical well-maintained fire-tube boiler: 80–88%.',
};

const rankineEfficiencyFormula: CodeLookupEntry = {
  kind: 'formula',
  id: 'rankine-efficiency',
  title: 'Rankine Cycle Thermal Efficiency',
  tags: [
    'Rankine',
    'cycle',
    'efficiency',
    'turbine',
    'pump',
    'heat added',
    'thermodynamics',
    'power plant',
    'steam cycle',
  ],
  formula: 'η_thermal = (W_turbine − W_pump) / Q_boiler',
  variables: [
    {
      symbol: 'η_thermal',
      description: 'Rankine cycle thermal efficiency',
      units: 'dimensionless (0–1)',
    },
    {
      symbol: 'W_turbine',
      description: 'Specific turbine work output (h₁ − h₂)',
      units: 'kJ/kg',
    },
    { symbol: 'W_pump', description: 'Specific pump work input (h₄ − h₃)', units: 'kJ/kg' },
    {
      symbol: 'Q_boiler',
      description: 'Specific heat added in the boiler (h₁ − h₄)',
      units: 'kJ/kg',
    },
  ],
  notes:
    'Subscripts: 1 = turbine inlet, 2 = turbine exit/condenser inlet, 3 = condenser exit (saturated liquid), 4 = pump exit/boiler inlet. W_pump is often small relative to W_turbine and is sometimes neglected in approximations.',
};

const heatConductionFormula: CodeLookupEntry = {
  kind: 'formula',
  id: 'heat-conduction',
  title: "Heat Transfer by Conduction (Fourier's Law)",
  tags: [
    'heat transfer',
    'conduction',
    'Fourier',
    'thermal conductivity',
    'temperature',
    'wall',
    'insulation',
    'pipe',
  ],
  formula: 'Q = k · A · (T₁ − T₂) / L',
  variables: [
    { symbol: 'Q', description: 'Rate of heat transfer', units: 'W' },
    { symbol: 'k', description: 'Thermal conductivity of the material', units: 'W/(m·K)' },
    { symbol: 'A', description: 'Cross-sectional area perpendicular to heat flow', units: 'm²' },
    { symbol: 'T₁ − T₂', description: 'Temperature difference across the material', units: 'K (or °C)' },
    { symbol: 'L', description: 'Thickness of the material in the direction of heat flow', units: 'm' },
  ],
  notes:
    'For cylindrical walls (pipe insulation), use the logarithmic mean area. Steady-state, one-dimensional conduction assumption.',
};

const pipeWallThicknessFormula: CodeLookupEntry = {
  kind: 'formula',
  id: 'pipe-wall-thickness-b311',
  title: 'Pipe Minimum Wall Thickness (ASME B31.1)',
  tags: [
    'pipe',
    'wall thickness',
    'pressure',
    'ASME',
    'B31.1',
    'power piping',
    'design',
    'allowable stress',
    'pressure rating',
  ],
  formula: 't = (P · D) / (2 · S · E + 2 · y · P)',
  variables: [
    { symbol: 't', description: 'Minimum required wall thickness (calculated)', units: 'mm (or in)' },
    { symbol: 'P', description: 'Internal design gauge pressure', units: 'MPa (or psi)' },
    { symbol: 'D', description: 'Outside diameter of the pipe', units: 'mm (or in)' },
    { symbol: 'S', description: 'Allowable stress of the pipe material at design temperature', units: 'MPa (or psi)' },
    { symbol: 'E', description: 'Longitudinal joint quality factor (1.0 for seamless; lower for welded)', units: 'dimensionless' },
    { symbol: 'y', description: 'Wall thickness coefficient (depends on material and temperature; typically 0.4 for T < 900°F)', units: 'dimensionless' },
  ],
  notes:
    'Add mill tolerance (typically +12.5%) and any corrosion/erosion allowance to t to get the specified nominal wall thickness. Always verify the current edition of B31.1 for applicable S and y values for the specific material and temperature.',
};

// AUDIT NOTE (2026-07-17): this entry previously shipped the formula INVERTED
// as `W = (A · P) / 51.45` — a safety-critical error caught in audit. The
// canonical source form of Napier's rule for saturated steam is W = A·P/70 in
// lb/s; converting to lb/hr gives W = (3600/70)·A·P ≈ 51.43·A·P, conventionally
// written with the constant 51.45. The constant is a MULTIPLIER: W = 51.45·A·P
// (W in lb/hr, A in in², P in psia). Never divide by it.
const napierSafetyValveFormula: CodeLookupEntry = {
  kind: 'formula',
  id: 'napier-safety-valve',
  title: "Safety Valve Steam Discharge Capacity (Napier's Rule)",
  tags: [
    'safety valve',
    'relief valve',
    'discharge capacity',
    'Napier',
    'steam',
    'pressure',
    'boiler',
    'ASME',
    'CSA B51',
    'capacity',
    'sizing',
  ],
  formula: 'W = 51.45 · A · P',
  variables: [
    { symbol: 'W', description: 'Theoretical steam flow capacity', units: 'lb/hr' },
    { symbol: 'A', description: 'Valve nozzle throat (curtain) area', units: 'in²' },
    { symbol: 'P', description: 'Absolute relieving pressure (set pressure + overpressure + 14.7)', units: 'psia' },
    { symbol: '51.45', description: 'Napier constant — the empirical multiplier for saturated steam (A·P/70 lb/s expressed per hour: 3600/70 ≈ 51.45)', units: 'dimensionless' },
  ],
  notes:
    "Napier's rule is an approximation for saturated steam only. Actual rated capacity is derated by a coefficient of discharge (typically 0.90 per ASME) from theoretical. For SI-unit problems, use the valve's ASME-rated capacity in kg/hr directly.",
};

const superheatFormula: CodeLookupEntry = {
  kind: 'formula',
  id: 'degree-of-superheat',
  title: 'Degree of Superheat',
  tags: [
    'superheat',
    'steam',
    'temperature',
    'saturation',
    'superheated steam',
    'boiler',
    'turbine',
  ],
  formula: 'Superheat = T_actual − T_sat(P)',
  variables: [
    { symbol: 'Superheat', description: 'Degrees of superheat above saturation', units: '°C (or K)' },
    { symbol: 'T_actual', description: 'Actual measured steam temperature at the given pressure', units: '°C' },
    {
      symbol: 'T_sat(P)',
      description: 'Saturation temperature at the same pressure (from steam tables)',
      units: '°C',
    },
  ],
  notes:
    'Superheat is always positive for superheated steam. T_actual = T_sat means the steam is saturated (no superheat). Look up T_sat from the saturated steam table at the measured pressure.',
};

const compressionRatioFormula: CodeLookupEntry = {
  kind: 'formula',
  id: 'compression-ratio',
  title: 'Compression Ratio (Reciprocating Compressor / Engine)',
  tags: [
    'compression ratio',
    'compressor',
    'reciprocating',
    'clearance volume',
    'swept volume',
    'displacement',
    'refrigeration',
    'air compressor',
  ],
  formula: 'CR = (V_clearance + V_swept) / V_clearance',
  variables: [
    { symbol: 'CR', description: 'Compression ratio (volumetric)', units: 'dimensionless' },
    {
      symbol: 'V_clearance',
      description: 'Clearance volume (space remaining at end of compression stroke)',
      units: 'm³ (or cm³)',
    },
    {
      symbol: 'V_swept',
      description: 'Swept (displacement) volume of the cylinder per stroke',
      units: 'm³ (or cm³)',
    },
  ],
  notes:
    'Also expressed as CR = V_max / V_min, where V_max = clearance + swept and V_min = clearance. A lower clearance volume (smaller V_clearance) gives a higher CR. Typical refrigeration compressor CR: 3–8; air compressor stages: 3–4 per stage.',
};

// ---------------------------------------------------------------------------
// REFERENCE CARDS — "Where to find it"
// ---------------------------------------------------------------------------

const safetyValveRef: CodeLookupEntry = {
  kind: 'reference',
  id: 'ref-safety-valve',
  title: 'Safety Valve Sizing and Capacity',
  tags: [
    'safety valve',
    'relief valve',
    'pressure relief',
    'sizing',
    'capacity',
    'CSA B51',
    'ASME Section I',
    'PG-67',
    'PG-73',
    'boiler',
    'overpressure',
  ],
  code: 'CSA B51 | ASME Section I',
  section: 'CSA B51 — pressure relief device requirements; ASME Section I — PG-67 through PG-73',
  howTo:
    "For required relieving capacity, look up the boiler's maximum designed steam output (from the boiler rating plate or the heat input calculation). In ASME I, PG-67 gives the minimum aggregate capacity rule; PG-70 covers the set-pressure limits; PG-73 covers testing and certification. CSA B51 adopts ASME I by reference and adds Canadian jurisdictional requirements.",
};

const pipingDesignRef: CodeLookupEntry = {
  kind: 'reference',
  id: 'ref-piping-design',
  title: 'Pipe Wall Thickness and Pressure Rating',
  tags: [
    'pipe',
    'wall thickness',
    'pressure rating',
    'B31.1',
    'B31.3',
    'power piping',
    'process piping',
    'ASME',
    'allowable stress',
    'design',
  ],
  code: 'ASME B31.1 | ASME B31.3',
  section:
    'B31.1 (Power Piping) — Chapter II, Design; B31.3 (Process Piping) — Chapter II, Design',
  howTo:
    'B31.1 covers steam, feedwater, and boiler external piping above 15 psi. B31.3 covers chemical and process plant piping. For wall thickness use the formula t = PD/(2SE + 2yP). Look up material allowable stress S in the applicable Table A for your pipe specification and design temperature. E comes from Table A-1B or A-1C based on pipe manufacturing method.',
};

const boilerInspectionRef: CodeLookupEntry = {
  kind: 'reference',
  id: 'ref-boiler-inspection',
  title: 'Boiler Inspection Requirements',
  tags: [
    'boiler',
    'inspection',
    'jurisdiction',
    'ASME Section I',
    'CSA B51',
    'certificate',
    'authorized inspector',
    'TSSA',
    'ABSA',
    'TSASK',
  ],
  code: 'ASME Section I | CAN/CSA B51 | Provincial Jurisdiction',
  section:
    'ASME Section I — PG-104 through PG-113 (certification, stamping, data reports); CAN/CSA B51 — Clause 10 and 11 (inspection and testing); your provincial authority (ABSA, TSSA, TSASK, etc.) for local jurisdiction requirements',
  howTo:
    'Internal inspections are governed by your provincial pressure equipment safety act; intervals depend on boiler type and service class (typically annual for power boilers). The ASME "S" stamp confirms design/construction code compliance. The National Board "NB" stamp confirms registration. Always confirm current provincial inspection intervals with the local authority having jurisdiction (AHJ).',
};

const refrigerationRef: CodeLookupEntry = {
  kind: 'reference',
  id: 'ref-refrigeration',
  title: 'Refrigeration System Safety and Design',
  tags: [
    'refrigeration',
    'CSA B52',
    'mechanical refrigeration',
    'refrigerant',
    'safety',
    'design',
    'R-134a',
    'R-22',
    'compressor',
    'system design',
  ],
  code: 'CSA B52',
  section:
    'CSA B52 (Mechanical Refrigeration Code) — Part 7 (Safety), Part 8 (Design and Construction), applicable refrigerant classification tables',
  howTo:
    'B52 is the governing Canadian code for refrigeration systems. It classifies refrigerants by toxicity and flammability (A1, A2, B1, B2, etc.) and sets machinery room ventilation, detector, and pressure relief requirements based on the classification and charge size. For equipment room design look at the table of occupancy limits. For piping design apply B31.5 (Refrigeration Piping and Heat Transfer Components).',
};

const weldingRef: CodeLookupEntry = {
  kind: 'reference',
  id: 'ref-welding',
  title: 'Welding Procedure and Welder Qualification',
  tags: [
    'welding',
    'ASME Section IX',
    'WPS',
    'PQR',
    'welder qualification',
    'procedure qualification',
    'brazing',
    'boiler',
    'pressure vessel',
  ],
  code: 'ASME Section IX',
  section:
    'ASME Section IX (Welding, Brazing, and Fusing Qualifications) — Part QW (Welding), Part QB (Brazing)',
  howTo:
    'A Welding Procedure Specification (WPS) documents the variables for a weld. It is supported by a Procedure Qualification Record (PQR) from a test weld. QW-200 covers WPS requirements; QW-300 covers welder performance qualifications. Essential variables (QW-251 et seq.) — if changed, a new PQR is required. Supplementary essential variables are required when impact testing is needed. The Contractor (not ASME) certifies the WPS; the AHJ accepts it.',
};

const pressureVesselRef: CodeLookupEntry = {
  kind: 'reference',
  id: 'ref-pressure-vessel',
  title: 'Pressure Vessel Inspection and Design',
  tags: [
    'pressure vessel',
    'ASME Section VIII',
    'Division 1',
    'Division 2',
    'NBIC',
    'National Board',
    'inspection',
    'design',
    'U stamp',
    'R stamp',
  ],
  code: 'ASME Section VIII | NBIC',
  section:
    'ASME Section VIII Div. 1 — Part UG (General Requirements for all methods of construction); NBIC (National Board Inspection Code) — Part 2 (Inspection), Part 3 (Repair and Alteration)',
  howTo:
    'For new vessel design, apply UG-22 (loadings), UG-27 (cylindrical shell thickness), UG-32 (formed head thickness), UG-125 to UG-137 (pressure relief). The "U" stamp certifies the vessel. For in-service inspection and repairs use the NBIC; repairs require an "R" stamp holder. The NBIC Part 2 tables give recommended inspection intervals by service and risk.',
};

const waterTreatmentRef: CodeLookupEntry = {
  kind: 'reference',
  id: 'ref-water-treatment',
  title: 'Boiler Water Treatment Limits',
  tags: [
    'water treatment',
    'boiler water',
    'feedwater',
    'TDS',
    'pH',
    'blowdown',
    'dissolved oxygen',
    'hardness',
    'ASME Section I',
    'jurisdiction',
    'chemistry',
  ],
  code: 'ASME Section I | Provincial Jurisdiction',
  section:
    'ASME Section I — Appendix II (Recommended Guidelines for the Care of Power Boilers); provincial authority guidelines (ABSA, TSSA, etc.) for jurisdiction-specific limits',
  howTo:
    'ASME I Appendix II provides recommended water quality limits (pH, total dissolved solids, hardness, dissolved oxygen, silica) by boiler pressure range. These are guidelines, not mandatory minimums; the jurisdiction and boiler manufacturer may specify tighter limits. For continuous blowdown rate: blowdown (%) ≈ feedwater TDS / (boiler water TDS − feedwater TDS) × 100. Always consult a water treatment specialist for site-specific chemistry programs.',
};

// ---------------------------------------------------------------------------
// ASSEMBLED EXPORT
// ---------------------------------------------------------------------------

export const CODE_LOOKUP_DATA: CodeLookupEntry[] = [
  // Tables first
  saturatedSteamByPressure,
  saturatedSteamByTemperature,
  r134aSaturation,

  // Formulas
  bernoulliFormula,
  boilerEfficiencyFormula,
  rankineEfficiencyFormula,
  heatConductionFormula,
  pipeWallThicknessFormula,
  napierSafetyValveFormula,
  superheatFormula,
  compressionRatioFormula,

  // Reference cards
  safetyValveRef,
  pipingDesignRef,
  boilerInspectionRef,
  refrigerationRef,
  weldingRef,
  pressureVesselRef,
  waterTreatmentRef,
];
