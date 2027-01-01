/**
 * ============================================================================
 * SILICON PULSE // ORGANIZING COMMITTEE CONTACT DIRECTORY CONFIGURATION
 * ============================================================================
 * Edit this single array to update the 4 committee cards displayed in the
 * #contact ("DIRECTORY // SIGNAL DESK") section.
 *
 * Fields for each contact entry:
 * - `id`: unique identifier string (e.g. "contact-01")
 * - `name`: full name displayed in crisp white display typography
 * - `position`: role/title rendered in molten-amber mono uppercase
 * - `organization`: chapter/event sub-label (e.g. "IEEE IES SLTC · Silicon Pulse")
 * - `imageUrl`: portrait URL or local path under `public/` (e.g. "/assets/contacts/chair.jpg").
 *               If left empty ("") or if the image fails to load, the card
 *               automatically displays a stylized circular initials medallion.
 * - `email`: official contact email (rendered as a clickable `mailto:` link)
 * - `phone`: phone number (rendered as a clickable `tel:` link)
 * ============================================================================
 */

export const contactsData = [
  {
    id: 'contact-01',
    name: 'Chanula Kalpitha',
    position: 'CHAPTER CHAIRPERSON',
    organization: 'IEEE IES SLTC',
    imageUrl: '/assets/contacts/contact-01.jpg',
    email: 'ies.chair@sltc.ac.lk',
    phone: '+94 76 623 7600',
  },
  {
    id: 'contact-02',
    name: 'Ushan Chathushka',
    position: 'EVENT CHAIRPERSON',
    organization: 'Silicon Pulse v2.0',
    imageUrl: '/assets/contacts/contact-02.jpg',
    email: 'siliconpul.chair@sltc.ac.lk',
    phone: '+94 75 233 1998',
  },
  {
    id: 'contact-03',
    name: 'Piyumi Methmini',
    position: 'EVENT SECRATARY',
    organization: 'Silicon Pulse v2.0',
    imageUrl: '/assets/contacts/contact-03.jpg',
    email: 'siliconpul.secretary@sltc.ac.lk',
    phone: '+94 71 834 5925',
  },
  {
    id: 'contact-04',
    name: 'NAME',
    position: 'DELEGATES HANDLING HEAD',
    organization: 'Silicon Pulse v2.0',
    imageUrl: '/assets/contacts/contact-04.jpg',
    email: 'siliconpul.delegates@sltc.ac.lk',
    phone: '+94 70 541 3892',
  },
];

export default contactsData;
