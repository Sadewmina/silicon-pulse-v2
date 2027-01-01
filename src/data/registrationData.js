import { useEffect, useState } from 'react';
import {
  computeMilestoneStatus,
  getCachedMilestones,
  useMilestonesData,
} from '../services/milestonesService.js';

/**
 * ============================================================================
 * SILICON PULSE // REGISTRATION STATUS & UNIVERSITIES CONFIGURATION
 * ============================================================================
 * 1. SUPABASE MILESTONE-SYNCED REGISTRATION STATUS (`isRegistrationOpen`):
 *    - Leave as `null` (DEFAULT — SYNCED WITH SUPABASE `public.milestones`):
 *        * Syncs directly with Milestone 1 (`is_registration === true`) from
 *          Supabase `public.milestones` (falling back to `src/data/timelineData.js`
 *          only if Supabase is unreachable or env vars are missing).
 *        * Computed status `'OPEN'` -> displays "REGISTER YOUR SQUAD" + active
 *          "REGISTER SQUAD" modal trigger.
 *        * Computed status `'CLOSED'` -> displays "REGISTRATIONS CLOSED" (disabled).
 *        * Otherwise (`'UPCOMING'`) -> displays "REGISTRATIONS OPEN SOON" (disabled).
 *    - Optional local override: set `'UPCOMING'`, `'OPEN'`, `'CLOSED'` (or `true`/`false`).
 *
 * 2. UNIVERSITIES LIST (`universitiesList`):
 *    - Single editable array populating the "Team University" dropdown in
 *      Tab 1 of the Registration Modal.
 * ============================================================================
 */

/** @type {null | boolean | 'UPCOMING' | 'OPEN' | 'CLOSED'} Keep null to sync directly with Supabase Milestone 1 */
export const isRegistrationOpen = null;

export const MEMBER_COUNT_OPTIONS = [3, 4, 5];

export const universitiesList = [
  'Sri Lanka Technology Campus (SLTC)',
  'University of Moratuwa (UoM)',
  'University of Peradeniya (UoP)',
  'University of Colombo (UoC)',
  'University of Sri Jayewardenepura (USJ)',
  'University of Kelaniya (UoK)',
  'University of Ruhuna (UoR)',
  'University of Jaffna (UoJ)',
  'Wayamba University of Sri Lanka (WUSL)',
  'Sabaragamuwa University of Sri Lanka (SUSL)',
  'Rajarata University of Sri Lanka (RUSL)',
  'Uva Wellassa University (UWU)',
  'Eastern University, Sri Lanka (EUSL)',
  'South Eastern University of Sri Lanka (SEUSL)',
  'University of Vavuniya',
  'Open University of Sri Lanka (OUSL)',
  'General Sir John Kotelawala Defence University (KDU)',
  'University of Vocational Technology (UoVT)',
  'Institute of Technology, University of Moratuwa (ITUM)',
  'Sri Lanka Institute of Information Technology (SLIIT)',
  'Informatics Institute of Technology (IIT)',
  'NSBM Green University',
  'CINEC Campus',
  'APIIT Sri Lanka',
  'Horizon Campus',
  'ICBT Campus',
  'National Institute of Business Management (NIBM)',
  'Other',
];

function formatStateForStatus(status) {
  if (status === 'OPEN') {
    return {
      isOpen: true,
      phase: 'OPEN',
      buttonLabel: 'REGISTER SQUAD',
      headlinePrefix: 'REGISTER YOUR',
      headlineAccent: 'SQUAD',
    };
  }
  if (status === 'CLOSED') {
    return {
      isOpen: false,
      phase: 'CLOSED',
      buttonLabel: 'REGISTRATION CLOSED',
      headlinePrefix: 'REGISTRATIONS',
      headlineAccent: 'CLOSED',
    };
  }
  return {
    isOpen: false,
    phase: 'UPCOMING',
    buttonLabel: 'REGISTRATION OPEN SOON',
    headlinePrefix: 'REGISTRATIONS',
    headlineAccent: 'OPEN SOON',
  };
}

/**
 * Evaluates registration open/closed state directly from Milestone 1
 * (`is_registration === true`) in Supabase `public.milestones` (or fallback).
 */
export function resolveRegistrationState(
  nowMs = Date.now(),
  milestonesList = getCachedMilestones()
) {
  if (isRegistrationOpen === true || isRegistrationOpen === 'OPEN') {
    return formatStateForStatus('OPEN');
  }
  if (isRegistrationOpen === false || isRegistrationOpen === 'UPCOMING') {
    return formatStateForStatus('UPCOMING');
  }
  if (isRegistrationOpen === 'CLOSED') {
    return formatStateForStatus('CLOSED');
  }

  const regMilestone =
    (milestonesList || []).find((m) => m.is_registration) || milestonesList?.[0];

  if (!regMilestone) {
    return formatStateForStatus('UPCOMING');
  }

  const computedStatus = computeMilestoneStatus(regMilestone, nowMs);
  if (computedStatus === 'OPEN') {
    return formatStateForStatus('OPEN');
  }
  if (computedStatus === 'CLOSED' || computedStatus === 'COMPLETED') {
    return formatStateForStatus('CLOSED');
  }
  return formatStateForStatus('UPCOMING');
}

/**
 * Live 1-second tick hook synced directly with Supabase `public.milestones`
 * Milestone 1 (`is_registration === true`).
 */
export function useRegistrationStatus() {
  const milestones = useMilestonesData();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  return resolveRegistrationState(nowMs, milestones);
}
