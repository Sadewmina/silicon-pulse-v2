export const NAV_LINKS = [
  { id: 'hero', label: 'Home', code: '00' },
  { id: 'about', label: 'About', code: '01' },
  { id: 'timeline', label: 'Timeline', code: '02' },
  { id: 'guidelines', label: 'Guidelines', code: '03' },
  { id: 'sponsors', label: 'Sponsors', code: '04' },
  { id: 'faq', label: 'FAQ', code: '05' },
  { id: 'contact', label: 'Contact', code: '06' },
];

export const HERO_STATS = [
  {
    value: '70%+',
    label: 'Min. E-Waste Parts',
    detail: 'Harvested discrete & IC components',
  },
  {
    value: '2–4',
    label: 'Members / Team',
    detail: 'Undergraduate hardware innovators',
  },
  {
    value: '24 HR',
    label: 'Grand Buildathon',
    detail: 'Live soldering & circuit prototyping',
  },
  {
    value: 'SLTC',
    label: 'Host Campus',
    detail: 'IEEE IES Student Branch Chapter',
  },
];

export const ABOUT_PILLARS = [
  {
    code: 'MOD_01',
    title: 'Circular Hardware Engineering',
    description:
      'Millions of tons of functional silicon, copper inductors, power MOSFETs, and precision sensors end up in landfills. Silicon Pulse challenges engineers to harvest, test, and breathe new life into discarded electronics.',
    icon: 'Recycle',
  },
  {
    code: 'MOD_02',
    title: 'True Circuit Design Mastery',
    description:
      'Move beyond plug-and-play modules. Design custom power stages, analog signal conditioners, oscillators, and control loops from discrete salvaged components under real hardware constraints.',
    icon: 'Cpu',
  },
  {
    code: 'MOD_03',
    title: 'Powered by IEEE IES SLTC',
    description:
      'Organized by the Industrial Electronics Society (IES) Student Branch Chapter of IEEE Sri Lanka Technology Campus, bridging academic electronics theory with sustainable industrial innovation.',
    icon: 'Zap',
  },
  {
    code: 'MOD_04',
    title: 'Prototype to Impact',
    description:
      'Compete in front of IEEE industry judges and power-electronics specialists, turning raw e-waste scrapboards into reliable, real-world assistive, energy, or automation devices.',
    icon: 'ShieldCheck',
  },
];

export const EWASTE_SYNTHESIZER = [
  {
    id: 'atx-psu',
    source: 'Defunct ATX Power Supply',
    salvageRate: '92% Recoverable',
    components: [
      'Power MOSFETs & Schottky Diodes',
      'Toroidal Ferrite Inductors',
      'TL494 / LM339 PWM & Comparator ICs',
      'High-Voltage Electrolytic Capacitors',
      '12V Brushless Cooling Fan & Aluminum Heatsinks',
    ],
    innovationIdea: 'Solar MPPT Charge Controller & Smart Bench Power Supply',
    circuitTopology: 'Synchronous Buck-Boost Converter with Current Limiting',
  },
  {
    id: 'optical-drive',
    source: 'Discarded DVD / Inkjet Printer',
    salvageRate: '88% Recoverable',
    components: [
      'Precision Bipolar Stepper Motors',
      'Optical Endstop & Slotted Photo-Interrupters',
      'H-Bridge Motor Driver ICs',
      'Linear Guide Rails & Laser Photodiodes',
      'Tactile Micro-Switches & Ribbon Connectors',
    ],
    innovationIdea: 'Automated Mini PCB Drill / SMD Solder Paste Dispenser',
    circuitTopology: 'Closed-Loop Dual H-Bridge Stepper Drive + Optical Feedback',
  },
  {
    id: 'ups-inverter',
    source: 'Broken Home UPS & Router',
    salvageRate: '90% Recoverable',
    components: [
      'Heavy-Duty Step-Up/Down Transformer',
      'LM324 Quad Op-Amps & Voltage Regulators (7805/AMS1117)',
      'Relays, Optocouplers (PC817) & Piezo Buzzers',
      'RF Chokes & Status LED Arrays',
      'Current Sense Shunt Resistors',
    ],
    innovationIdea: 'Grid Fault Protector & Industrial Load Anomaly Monitor',
    circuitTopology: 'Galvanically Isolated Precision RMS Sensing & Relay Trip Logic',
  },
  {
    id: 'crt-audio',
    source: 'Vintage Audio Amp & Monitor Board',
    salvageRate: '85% Recoverable',
    components: [
      'Class-AB Audio Power Transistors',
      'Polyester Film & Ceramic Capacitors',
      'Potentiometers & Rotary Encoders',
      'High-Gain Instrumentation Transistors',
      'Copper Shielding & Ferrite Beads',
    ],
    innovationIdea: 'Acoustic Machine-Bearing Fault Detector for Factories',
    circuitTopology: 'Active Band-Pass Analog Filter + Envelope Peak Detector',
  },
];

export const TIMELINE_EVENTS = [
  {
    phase: 'PHASE 01',
    date: 'Week 01 • Launch',
    title: 'Registrations Open & Briefing',
    status: 'OPEN',
    mode: 'Online Portal',
    description:
      'Form your squad of 2 to 4 innovators and register officially. Access the official Silicon Pulse E-Waste Component Rulebook and competition problem tracks.',
    deliverable: 'Team Roster & Track Selection',
  },
  {
    phase: 'PHASE 02',
    date: 'Week 02 • Workshop',
    title: 'Safe E-Waste Harvesting & Circuit Clinic',
    status: 'UPCOMING',
    mode: 'Hybrid • SLTC & Live Stream',
    description:
      'Hands-on technical session by IEEE IES SLTC mentors covering desoldering techniques, component testing/characterization, capacitor discharge safety, and schematic capture.',
    deliverable: 'Safety Certification & Salvage Kit Guide',
  },
  {
    phase: 'PHASE 03',
    date: 'Week 04 • Screening',
    title: 'Concept Proposal & Schematic Submission',
    status: 'UPCOMING',
    mode: 'Digital Submission',
    description:
      'Submit your proposed circuit schematic, Bill of Salvaged Materials (BoSM) detailing donor e-waste sources, and a short engineering feasibility report.',
    deliverable: 'Circuit Schematic + Bill of Salvaged Materials',
  },
  {
    phase: 'PHASE 04',
    date: 'Week 05 • Shortlist',
    title: 'Finalist Squads Announcement',
    status: 'UPCOMING',
    mode: 'Official Release',
    description:
      'Top proposals selected by the IEEE IES technical review board advance to the on-campus hardware finale with mentor feedback to refine circuit reliability.',
    deliverable: 'Finalist Confirmation & Lab Bench Allocation',
  },
  {
    phase: 'PHASE 05',
    date: 'Week 07 • Day 01',
    title: 'Silicon Pulse 24-Hour Hardware Buildathon',
    status: 'FINALE',
    mode: 'On-Campus • SLTC Padukka',
    description:
      'Harvest components, solder custom PCBs/perfboards, probe waveforms on oscilloscopes, and bring your e-waste circuit innovation to life alongside PULSE-BOT!',
    deliverable: 'Working Hardware Prototype & Test Logs',
  },
  {
    phase: 'PHASE 06',
    date: 'Week 07 • Day 02',
    title: 'Live Circuit Demo, Judging & Awards',
    status: 'FINALE',
    mode: 'SLTC Main Auditorium',
    description:
      'Demonstrate live signal performance and sustainability impact to industrial electronics judges, followed by the Silicon Pulse Championship ceremony.',
    deliverable: 'Live Hardware Demo & Technical Pitch',
  },
];

export const GUIDELINE_RULES = [
  {
    id: 'teams',
    code: 'RULE_01',
    title: 'Team Composition & Eligibility',
    summary: 'Open to university & technology institute undergraduates passionate about electronics.',
    bullets: [
      'Each team must consist of 2 to 4 undergraduate students (cross-disciplinary hardware/embedded mixes encouraged).',
      'Members from the same institution must register under one official team name and designate a Team Lead.',
      'Each participant may only belong to a single registered Silicon Pulse team.',
      'Valid student identification is required during on-campus finale check-in at Sri Lanka Technology Campus.',
    ],
  },
  {
    id: 'ewaste',
    code: 'RULE_02',
    title: 'E-Waste Utilization & Allowed Parts',
    summary: 'At least 70% of active and passive electronic components must come from genuine e-waste.',
    bullets: [
      'Minimum 70% of total electronic components (resistors, capacitors, inductors, diodes, transistors, op-amps, motors, heatsinks, connectors) must be harvested from discarded e-waste.',
      'Teams must maintain a Bill of Salvaged Materials (BoSM) with photos of the donor scrap boards before desoldering.',
      'Fresh consumables such as lead-free solder wire, flux, hookup wire, blank copper-clad boards / perfboards, and safety fuses are permitted and excluded from the 70% ratio.',
      'Pre-built commercial smart modules doing the core work (e.g., off-the-shelf complete inverter boards) are prohibited — custom circuit design is mandatory.',
    ],
  },
  {
    id: 'safety',
    code: 'RULE_03',
    title: 'Electrical & Lab Safety Protocols',
    summary: 'Strict IEEE industrial electronics safety compliance for every workbench.',
    bullets: [
      'Swollen, punctured, or damaged lithium-ion cells and hazardous CRT vacuum tubes/leaded glass must NEVER be dismantled or powered.',
      'High-voltage capacitors from salvaged PSUs must be safely bled and verified at < 1V with a multimeter prior to desoldering.',
      'Circuits operating above 24V DC or interfacing with AC mains require opto/transformer isolation, proper fusing, and mentor sign-off before power-on.',
      'Protective eyewear and fume extraction must be used at all soldering and PCB cutting stations.',
    ],
  },
  {
    id: 'docs',
    code: 'RULE_04',
    title: 'Schematics, Verification & Fair Play',
    summary: 'Original engineering documented with clear schematics and oscilloscope test points.',
    bullets: [
      'Every prototype must include accessible test points (GND, VCC, key signal nodes) for live multimeter and oscilloscope verification by judges.',
      'Teams must submit complete circuit schematics (KiCad, EasyEDA, Eagle, or clean IEEE-standard CAD diagrams) matching the physical build.',
      'All circuit assembly for the final build must be verifiable by the team during technical Q&A.',
      'Judges’ evaluation on circuit originality, safety compliance, and e-waste authenticity is final.',
    ],
  },
];

export const JUDGING_CRITERIA = [
  {
    label: 'E-Waste Utilization & Salvage Ingenuity',
    weight: 30,
    detail: 'Percentage, variety, and creative repurposing of harvested e-waste parts documented in the BoSM.',
  },
  {
    label: 'Circuit Design & Technical Complexity',
    weight: 30,
    detail: 'Originality of analog/digital/power electronics topology, discrete design depth, and signal conditioning.',
  },
  {
    label: 'Prototype Functionality & Reliability',
    weight: 25,
    detail: 'Live working performance, thermal/electrical stability, build quality, and clean solder workmanship.',
  },
  {
    label: 'Sustainability Impact & Engineering Pitch',
    weight: 15,
    detail: 'Real-world problem relevance, schematic quality, and clarity during technical Q&A.',
  },
];

export const READINESS_CHECKLIST = [
  'Assembled a squad of 2–4 hardware innovators',
  'Identified donor e-waste boards & photographed salvage sources',
  'Verified >= 70% reclaimed component count in Bill of Salvaged Materials',
  'Added accessible GND & signal probe test points to schematic',
  'Confirmed zero damaged Li-ion cells & full HV capacitor discharge safety',
];

export const FAQS = [
  {
    q: 'Can we use a microcontroller like an ATmega, PIC, or ESP chip?',
    a: 'Yes — bonus points if the MCU or logic IC itself is desoldered from discarded electronics (such as an old printer, router, or appliance board)! If using one basic programmable controller within the 30% non-salvaged allowance, the core innovation must still feature substantial custom analog, power, sensor, or driver circuitry built from e-waste.',
  },
  {
    q: 'Does IEEE SLTC provide e-waste boards during the competition?',
    a: 'Teams are encouraged to bring their own documented e-waste donor boards (with pre-desolder photos for their BoSM), and the IEEE IES SLTC organizing committee also maintains a curated E-Waste Salvage Pool during the finale for supplemental parts!',
  },
  {
    q: 'Do all team members need to be Electrical/Electronics majors?',
    a: 'Not at all! Any undergraduate student with an interest in circuits, mechatronics, robotics, physics, or sustainable product design is welcome to compete.',
  },
  {
    q: 'Is registration free for IEEE and non-IEEE student members?',
    a: 'Preliminary proposal submission is completely free for all undergraduate teams. Shortlisted grand-finale teams receive full workbench access, power instruments, and refreshments at SLTC.',
  },
];

export const CONTACTS = [
  {
    role: 'Chapter Chairperson',
    org: 'IEEE IES SBC of SLTC',
    name: 'Kavindu Perera',
    email: 'ies.chair@sltc.ac.lk',
    phone: '+94 71 482 9104',
    code: 'CH_01',
  },
  {
    role: 'Event Co-Chair — Silicon Pulse',
    org: 'Organizing Committee',
    name: 'Nethmi Jayawardena',
    email: 'siliconpulse@sltc.ac.lk',
    phone: '+94 77 319 6420',
    code: 'EV_02',
  },
  {
    role: 'Chapter Secretary & Logistics',
    org: 'IEEE IES SBC of SLTC',
    name: 'Tharindu Bandara',
    email: 'ies.sbc@sltc.ac.lk',
    phone: '+94 76 894 2051',
    code: 'SC_03',
  },
];
