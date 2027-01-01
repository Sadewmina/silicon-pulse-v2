/**
 * ============================================================================
 * SILICON PULSE // FREQUENTLY ASKED QUESTIONS (FAQ) CONFIGURATION
 * ============================================================================
 * Edit this single array to add, remove, or update questions and answers in
 * the #faq ("SUPPORT // QUERY LOG") accordion section.
 *
 * Fields for each FAQ entry:
 * - `id`: unique identifier string (e.g. "faq-01")
 * - `code`: optional mono index label (e.g. "Q.01"; auto-generated if omitted)
 * - `question`: question heading shown in the collapsed/expanded row trigger
 * - `answer`: clear, concise response revealed when the row expands
 * ============================================================================
 */

export const faqData = [
  {
    id: 'faq-01',
    code: 'Q.01',
    question: 'Who is eligible to compete, and what is the required squad size?',
    answer:
      'Silicon Pulse is open to currently enrolled undergraduate students from recognized Sri Lankan universities and higher-education institutes. Squads must consist of 2 to 4 members from the same institution—cross-disciplinary mixes across electronics, power systems, mechatronics, and embedded engineering are highly encouraged.',
  },
  {
    id: 'faq-02',
    code: 'Q.02',
    question: 'Is there any registration fee to participate in Silicon Pulse?',
    answer:
      'No. Squad registration, both IEEE IES online technical workshops, and Virtual Qualification Round participation are completely free of charge. Shortlisted squads advancing to the Final Buildathon at SLTC receive full laboratory workbench access, test equipment, and refreshments.',
  },
  {
    id: 'faq-03',
    code: 'Q.03',
    question: 'Are reclaimed e-waste components provided, or should squads bring their own?',
    answer:
      'Squads are expected to harvest and bring their own documented e-waste donor boards/components (with pre-desoldering photos recorded in their Bill of Salvaged Materials) to satisfy the 70%+ reclaimed hardware rule. The IEEE IES SLTC committee also maintains a supplemental on-site E-Waste Salvage Pool plus standard solder and safety consumables during the finale.',
  },
  {
    id: 'faq-04',
    code: 'Q.04',
    question: 'Is attendance mandatory for the Online Workshops on Zoom?',
    answer:
      'At least one squad representative—and ideally your full team—should attend Online Workshop 1 and Online Workshop 2 live on Zoom, as they cover mandatory high-voltage capacitor discharge safety, BoSM verification guidelines, and circuit evaluation criteria. Session recordings are also linked directly in the Event Timeline after each workshop concludes.',
  },
  {
    id: 'faq-05',
    code: 'Q.05',
    question: 'What should finalist squads bring to the on-campus Final Buildathon at SLTC?',
    answer:
      'Bring valid university student IDs for every member, your harvested e-waste components and donor board documentation, a laptop with your final circuit schematics, and any preferred personal hand tools. Regulated DC bench supplies, digital oscilloscopes, multimeters, soldering stations, and fume extractors are provided at SLTC laboratories.',
  },
  {
    id: 'faq-06',
    code: 'Q.06',
    question: 'How can our squad contact the organizers for technical or registration support?',
    answer:
      'You can reach any member of the IEEE IES SLTC organizing committee directly via the email addresses or phone numbers in the Contact the Committee directory below, or write to our official signal desk email in the footer for registration updates and component eligibility inquiries.',
  },
];

export default faqData;
