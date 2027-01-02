/**
 * ============================================================================
 * SILICON PULSE // COMPETITION GUIDELINES & DELEGATE HANDBOOK CONFIGURATION
 * ============================================================================
 * Edit this single file to update the Official Delegate Handbook link and
 * all competition rules displayed in the #guidelines PCB Spec Sheet section.
 *
 * 1. DELEGATE HANDBOOK URL (`delegateHandbookUrl`):
 *    - While NOT YET RELEASED: set `delegateHandbookUrl` to `""` or `null`.
 *      The action bar will automatically render a muted, non-clickable
 *      "DELEGATE HANDBOOK COMING SOON" pending state.
 *    - When READY FOR RELEASE: paste your direct PDF path or Google Drive URL
 *      (e.g. "https://drive.google.com/file/d/YOUR_FILE_ID/view" or
 *      "/docs/Silicon-Pulse-Delegate-Handbook-v2.pdf").
 *      The button will automatically switch to an active molten-amber
 *      "DOWNLOAD DELEGATE HANDBOOK ↓" link.
 *
 * 2. COMPETITION GUIDELINES (`guidelines`):
 *    - Each entry supports:
 *      - `id`: unique string identifier (e.g. "rule-01")
 *      - `code`: mono rule index shown on the left (e.g. "RULE 01")
 *      - `title`: clear bold specification heading
 *      - `summary`: 1-2 sentence high-level rule overview
 *      - `details`: optional string[] bullet list expanded on click/Enter
 * ============================================================================
 */

/** @type {string | null} Paste PDF / Google Drive URL here when released, or keep "" / null */
export const delegateHandbookUrl = '';
// Example when released:
// export const delegateHandbookUrl = 'https://drive.google.com/your-handbook-link';

export const guidelines = [
  {
    id: 'rule-01',
    code: 'RULE 01',
    title: 'Squad Composition & Eligibility',
    summary:
      'Open to undergraduate squads from recognized Sri Lankan universities and higher-education institutes competing in teams of three to five members.',
    details: [
      'Each squad must comprise 3 to 5 currently enrolled undergraduate students from the same institution; cross-department teams are encouraged.',
      'An individual competitor may register under only one squad across the entire Silicon Pulse competition cycle.',
      'All members must present valid university identification during Virtual Qualification defense and on-campus Final Buildathon check-in at SLTC.',
    ],
  },
  {
    id: 'rule-02',
    code: 'RULE 02',
    title: 'Reclaimed E-Waste Requirement',
    summary:
      'At least 70% of active and passive electronic components in your prototype must be genuinely harvested from discarded or obsolete e-waste hardware.',
    details: [
      'Eligible donor hardware includes defunct ATX/SMPS power supplies, CRT/LCD monitor boards, optical drives, telecom routers, printers, and industrial control PCBs.',
      'Squads must maintain a Bill of Salvaged Materials (BoSM) with clear before-desoldering photographs of each donor circuit board for technical inspection.',
      'Brand-new consumables are strictly limited to lead-free solder, hookup wire, blank copper-clad/perfboard substrates, fasteners, and protective fuses.',
      'Pre-assembled commercial functional modules (off-the-shelf buck/boost modules, pre-built sensor breakouts, or ready-made motor shields) are prohibited unless salvaged from scrap devices.',
    ],
  },
  {
    id: 'rule-03',
    code: 'RULE 03',
    title: 'Hardware & Safety Compliance',
    summary:
      'All salvaged cells, power stages, and bench setups must pass mandatory IEEE IES electrical and thermal safety screening prior to energization.',
    details: [
      'Swollen, punctured, or unverified lithium-ion cells, leaking electrolytic capacitors, and fractured leaded CRT glass are strictly banned from the build floor.',
      'High-voltage primary-side SMPS capacitors salvaged from donor boards must be safely discharged below 1.0V DC and verified by a lab marshal before desoldering.',
      'Circuits operating above 24V DC or interfacing with mains AC require galvanic isolation, inline over-current fusing, and explicit IEEE IES technical mentor sign-off.',
      'Protective eyewear and benchtop solder-fume extraction must be used throughout all desoldering and rework operations.',
    ],
  },
  {
    id: 'rule-04',
    code: 'RULE 04',
    title: 'Originality & Judging Criteria',
    summary:
      'Prototypes are evaluated out of 100 points on discrete circuit ingenuity, salvage ratio, live benchtop signal stability, and real-world sustainability impact.',
    details: [
      'E-Waste Utilization & Salvage Ingenuity (30%): verified percentage of reclaimed silicon/passives and creative repurposing of salvaged analog, power, or logic ICs.',
      'Discrete Circuit Design & Complexity (30%): schematic originality, stage-level engineering depth, noise immunity, and thermal management over plug-and-play blocks.',
      'Live Prototype Functionality & Reliability (25%): stable real-time hardware execution verified under oscilloscope and multimeter probing at exposed test points.',
      'Sustainability Impact & Technical Defense (15%): clarity of engineering documentation, BoSM traceability, and defense before the IEEE IES judging panel.',
    ],
  },
  {
    id: 'rule-05',
    code: 'RULE 05',
    title: 'Submission & Time Limits',
    summary:
      'All qualification schematics and Final Buildathon hardware assemblies must be completed and locked within the official competition clock windows.',
    details: [
      'Qualification proposals (block architecture, circuit schematic, and preliminary BoSM) must be uploaded prior to the Virtual Qualification deadline in SLST.',
      'Finalist squads assemble, solder, test, and calibrate their physical circuit prototypes on-site during the timed Final Buildathon sprint at SLTC Padukka.',
      'Final hardware presented at the judging bench must match the squad’s declared schematic topology; undisclosed pre-fabricated sub-assemblies lead to disqualification.',
      'All technical rulings and scoring decisions made by the IEEE IES SLTC judging panel are final.',
    ],
  },
];

export const GUIDELINES_DATA = {
  delegateHandbookUrl,
  guidelines,
};

export default GUIDELINES_DATA;
