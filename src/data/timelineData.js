/**
 * ============================================================================
 * SILICON PULSE — OFFLINE FALLBACK EVENT TIMELINE CONFIGURATION
 * ============================================================================
 * Live timeline milestones are loaded automatically from Supabase `public.milestones`.
 * This file serves strictly as a resilient fallback if Supabase is unreachable.
 *
 * Rules enforced automatically in `EventTimeline.jsx`:
 * - Online Workshops & Virtual Qualification/Inspection Round:
 *     * More than 30 mins before `start_time` -> `JOIN ZOOM` button is deactivated.
 *     * Within 30 mins of `start_time` and while LIVE -> `JOIN ZOOM` activates.
 * - Online Workshop 1 & Online Workshop 2:
 *     * Adding `recording_link` in Supabase automatically hides `JOIN ZOOM`
 *       and displays `VIEW ZOOM RECORDING`.
 * ============================================================================
 */

export const TIMELINE_MILESTONES = [
  {
    id: 'registration-open',
    index: '01',
    kind: 'registration',
    title: 'Registration Open',
    description:
      'Assemble a 3–5 member undergraduate squad from your university and submit your official registration to enter Silicon Pulse V2.0.',
    openAt: '2026-12-31T09:00:00+05:30',
    closeAt: '2027-01-25T23:59:59+05:30',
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
    startAt: '2027-01-16T19:00:00+05:30',
    endAt: '2027-01-16T21:00:00+05:30',
    platform: 'Zoom',
    zoomLink: '',
    recordingLink: '',
  },
  {
    id: 'online-workshop-2',
    index: '03',
    kind: 'session',
    title: 'Online Workshop 2',
    description:
      'Analog & power-stage circuit synthesis from reclaimed silicon, schematic capture standards, and Bill of Salvaged Materials (BoSM) prep.',
    startAt: '2027-02-06T19:00:00+05:30',
    endAt: '2027-02-06T21:00:00+05:30',
    platform: 'Zoom',
    zoomLink: '',
    recordingLink: '',
  },
  {
    id: 'virtual-qualification-round',
    index: '04',
    kind: 'session',
    title: 'Virtual Qualification Round',
    description:
      'Live technical schematic defense and donor scrap-board verification before the IEEE IES technical review panel to shortlist Grand Finalists.',
    startAt: '2027-02-13T09:00:00+05:30',
    endAt: '2027-02-13T17:00:00+05:30',
    platform: 'Zoom',
    zoomLink: '',
    recordingLink: '',
  },
  {
    id: 'final-buildathon-closing',
    index: '05',
    kind: 'finale',
    title: 'Final Buildathon & Closing Ceremony',
    description:
      'On-campus hardware prototyping sprint using reclaimed e-waste, live oscilloscope signal judging, and the Championship Awards.',
    startAt: '2027-02-25T09:00:00+05:30',
    endAt: '2027-02-25T18:00:00+05:30',
    location: 'SLTC Research University Campus, Padukka',
  },
];
