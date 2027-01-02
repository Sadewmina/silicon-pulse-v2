export const NAV_LINKS = [
  { id: 'hero', label: 'Home', code: '00' },
  { id: 'about', label: 'About', code: '01' },
  { id: 'timeline', label: 'Timeline', code: '02' },
  { id: 'guidelines', label: 'Guidelines', code: '03' },
  { id: 'sponsors', label: 'Sponsors', code: '04' },
  { id: 'faq', label: 'FAQ', code: '05' },
  { id: 'contact', label: 'Contact', code: '06' },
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
