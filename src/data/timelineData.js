/**
 * ============================================================================
 * SILICON PULSE — EDITABLE EVENT TIMELINE CONFIGURATION
 * ============================================================================
 * How to update this file:
 * 1. Dates & Times:
 *    - Always use ISO 8601 strings with the Sri Lanka Standard Time offset (`+05:30`),
 *      e.g. '2027-01-24T19:00:00+05:30'.
 *    - For Milestone 01 (Registration):
 *        * Before `openAt` -> shows status "UPCOMING", Opening Date & Time, and counts down to `openAt`.
 *        * Between `openAt` and `closeAt` -> shows status "ONGOING", Closing Date & Time, and counts down to `closeAt`.
 *        * After `closeAt` -> shows status "CLOSED" and Closing Date & Time.
 *    - Optional `dateLabel` / `timeLabel` on sessions/finale can override the auto-formatted
 *      display text if you want a multi-day label like 'Feb 25 – 26, 2027'.
 *
 * 2. Zoom & Recording Links (Workshops & Virtual Qualification Round):
 *    - Paste the Zoom meeting URL into `zoomLink`:
 *        * More than 30 mins before `startAt` -> "JOIN ZOOM" button stays deactivated/locked.
 *        * Within 30 mins of `startAt` and while "ONGOING" -> "JOIN ZOOM ↗" activates automatically.
 *    - Once a session ends ("COMPLETED"), paste the recording URL into `recordingLink` ->
 *      automatically hides "JOIN ZOOM" and displays "WATCH RECORDING ↗".
 *    - Leave `zoomLink: ''` or `recordingLink: ''` empty to hide that button cleanly.
 *
 * 3. Physical Venue (Final Buildathon & Closing Ceremony):
 *    - Edit `location` in milestone 05 to update the physical campus/auditorium venue.
 * ============================================================================
 */

export const TIMELINE_MILESTONES = [
  {
    id: 'registration-open',
    index: '01',
    kind: 'registration', // Auto-switches UPCOMING (openAt) -> ONGOING (closeAt) -> CLOSED
    title: 'Registration Open',
    description:
      'Assemble a 2–4 member undergraduate squad and submit your official registration to unlock the E-Waste Salvage Rulebook.',
    openAt: '2026-12-28T18:00:00+05:30',  // <-- Edit registration opening date & time (SLST)
    closeAt: '2027-01-31T18:00:00+05:30', // <-- Edit registration closing date & time (SLST)
    platform: 'Online Portal',
    portalHref: '#register',
  },
  {
    id: 'online-workshop-1',
    index: '02',
    kind: 'session',
    title: 'Online Workshop 1',
    description:
      'Safe e-waste harvesting, high-voltage capacitor discharge protocols, and discrete component characterization with IEEE IES mentors.',
    startAt: '2026-12-28T18:00:00+05:30', // <-- Edit Workshop 1 start date & time (SLST)
    endAt: '2026-12-31T18:00:00+05:30',   // <-- Edit Workshop 1 end date & time (SLST)
    platform: 'Zoom',
    zoomLink: 'https://zoom.us/j/siliconpulse-workshop-1', // <-- Paste Workshop 1 Zoom URL here (or '' to hide)
    recordingLink: 'https://zoom.us/j/siliconpulse-workshop-1', // <-- Paste Workshop 1 Recording URL here after session ends (or '' to hide)
  },
  {
    id: 'online-workshop-2',
    index: '03',
    kind: 'session',
    title: 'Online Workshop 2',
    description:
      'Analog & power-stage circuit synthesis from reclaimed silicon, schematic capture standards, and Bill of Salvaged Materials (BoSM) prep.',
    startAt: '2027-01-31T19:00:00+05:30', // <-- Edit Workshop 2 start date & time (SLST)
    endAt: '2027-01-31T21:00:00+05:30',   // <-- Edit Workshop 2 end date & time (SLST)
    platform: 'Zoom',
    zoomLink: 'https://zoom.us/j/siliconpulse-workshop-2', // <-- Paste Workshop 2 Zoom URL here (or '' to hide)
    recordingLink: '', // <-- Paste Workshop 2 Recording URL here after session ends (or '' to hide)
  },
  {
    id: 'virtual-qualification-round',
    index: '04',
    kind: 'session',
    title: 'Virtual Qualification Round',
    description:
      'Live technical schematic defense and donor scrap-board verification before the IEEE IES technical review panel to shortlist Grand Finalists.',
    startAt: '2027-02-10T09:00:00+05:30', // <-- Edit Qualification Round start date & time (SLST)
    endAt: '2027-02-10T17:00:00+05:30',   // <-- Edit Qualification Round end date & time (SLST)
    platform: 'Zoom',
    zoomLink: 'https://zoom.us/j/siliconpulse-qualification', // <-- Paste Qualification Zoom URL here (or '' to hide)
    recordingLink: '', // <-- Paste Qualification Recording URL here after session ends (or '' to hide)
  },
  {
    id: 'final-buildathon-closing',
    index: '05',
    kind: 'finale',
    title: 'Final Buildathon & Closing Ceremony',
    description:
      '24-hour on-campus hardware prototyping sprint using reclaimed e-waste, live oscilloscope signal judging, and the Championship Awards.',
    startAt: '2027-02-25T09:00:00+05:30', // <-- Edit Final Buildathon start date & time (SLST)
    endAt: '2027-02-26T17:00:00+05:30',   // <-- Edit Closing Ceremony end date & time (SLST)
    dateLabel: 'Feb 25 – 26, 2027',
    timeLabel: '09:00 SLST (24H Sprint)',
    location: 'SLTC Research University Campus, Padukka', // <-- Edit physical venue / auditorium here
  },
];
