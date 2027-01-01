import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

/**
 * ============================================================================
 * SILICON PULSE // ATOMIC SUPABASE REGISTRATION & WHATSAPP FORMATTING SERVICE
 * ============================================================================
 * Submits multi-tab squad registrations via a single atomic PostgreSQL RPC:
 *   `supabase.rpc('register_team_atomic', { ... })`
 * so `public.teams` and `public.team_members` succeed or roll back together in
 * one transaction — strictly preventing orphaned `teams` rows when a member
 * email or WhatsApp constraint fails.
 * ============================================================================
 */

const LOCAL_REGISTRATIONS_KEY = 'silicon_pulse_v2_registrations';

/**
 * Extracts up to 9 Sri Lankan subscriber digits after `+94`, stripping any
 * leading `94` country prefix or domestic trunk `0` (e.g. `0771234567` -> `771234567`).
 */
export function extractSriLankaSubscriberDigits(raw = '') {
  let digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('94') && digits.length > 9) {
    digits = digits.slice(2);
  } else if (String(raw).trim().startsWith('+94') && digits.startsWith('94')) {
    digits = digits.slice(2);
  }

  while (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  return digits.slice(0, 9);
}

/**
 * Formats the 9 subscriber digits after `+94` for the input field (`77 123 4567`).
 */
export function formatSriLankaLocalDisplay(raw = '') {
  const sub = extractSriLankaSubscriberDigits(raw);
  if (!sub) return '';
  if (sub.length <= 2) return sub;
  if (sub.length <= 5) return `${sub.slice(0, 2)} ${sub.slice(2)}`;
  return `${sub.slice(0, 2)} ${sub.slice(2, 5)} ${sub.slice(5)}`;
}

/**
 * Normalizes a Sri Lankan WhatsApp input into canonical E.164 (`+94771234567`).
 */
export function normalizeSriLankaWhatsAppE164(raw = '') {
  const sub = extractSriLankaSubscriberDigits(raw);
  return sub ? `+94${sub}` : '';
}

/**
 * Validates a Sri Lankan mobile WhatsApp number (`+94` + 9 digits starting with
 * valid mobile operator prefix `70`, `71`, `72`, `74`, `75`, `76`, `77`, `78`).
 * Returns an empty string `''` if valid, or a clear error message if invalid.
 */
export function validateSriLankaWhatsApp(raw = '') {
  const sub = extractSriLankaSubscriberDigits(raw);
  if (!sub) {
    return 'WhatsApp Number is required.';
  }
  if (!sub.startsWith('7')) {
    return 'Sri Lankan mobile WhatsApp numbers must start with 7 after +94 (e.g. +94 77 123 4567).';
  }
  if (sub.length >= 2 && !/^7[01245678]/.test(sub)) {
    return 'Enter a valid Sri Lankan mobile prefix (70, 71, 72, 74, 75, 76, 77, or 78).';
  }
  if (sub.length !== 9) {
    return 'Enter all 9 digits after +94 (e.g. +94 77 123 4567).';
  }
  return '';
}

function generateFallbackUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function readStoredRegistrations() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_REGISTRATIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredRegistrations(records) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_REGISTRATIONS_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Atomically registers a squad and all members via `register_team_atomic` RPC,
 * mapping PostgreSQL unique-constraint violations (`code === '23505'`) back to
 * Tab 1 (`team_name`) or the offending member tab (`email` / `whatsapp`).
 *
 * @param {{
 *   teamName: string,
 *   memberCount: number,
 *   university: string,
 *   sameUniversityConfirmed: boolean,
 *   leader: { name: string, whatsapp: string, email: string, ieeeNumber?: string },
 *   members: Array<{ slotNumber: number, name: string, whatsapp: string, email: string, ieeeNumber?: string }>
 * }} payload
 */
export async function submitRegistrationToDB(payload) {
  const cleanTeamName = (payload.teamName || '').trim();
  const cleanUniversity = (payload.university || '').trim();
  const memberCount = Number(payload.memberCount) || 3;
  const sameUniversityConfirmed = Boolean(payload.sameUniversityConfirmed);

  const additionalMembers = Array.isArray(payload.members) ? payload.members : [];

  const membersPayload = [
    ...(payload.leader
      ? [
          {
            role: 'leader',
            name: (payload.leader.name || '').trim(),
            whatsapp: normalizeSriLankaWhatsAppE164(payload.leader.whatsapp || ''),
            email: (payload.leader.email || '').trim().toLowerCase(),
            ieee_membership_number:
              (payload.leader.ieeeNumber || '').trim() || null,
          },
        ]
      : []),
    ...additionalMembers.map((m) => ({
      role: m?.role === 'leader' ? 'leader' : 'member',
      name: (m?.name || '').trim(),
      whatsapp: normalizeSriLankaWhatsAppE164(m?.whatsapp || ''),
      email: (m?.email || '').trim().toLowerCase(),
      ieee_membership_number:
        (m?.ieeeNumber ?? m?.ieee_membership_number ?? '').toString().trim() || null,
    })),
  ];

  const allSubmittedEmails = membersPayload.map((m) => m.email).filter(Boolean);
  const allSubmittedPhones = membersPayload.map((m) => m.whatsapp).filter(Boolean);

  // 1. Live Atomic Supabase RPC path (prevents orphaned `teams` rows on any member error)
  if (isSupabaseConfigured && supabase) {
    const { data, error: rpcError } = await supabase.rpc('register_team_atomic', {
      p_team_name: cleanTeamName,
      p_member_count: memberCount,
      p_university: cleanUniversity,
      p_same_university_confirmed: sameUniversityConfirmed,
      p_members: membersPayload,
    });

    if (rpcError) {
      const errBlob = `${rpcError.message || ''} ${rpcError.details || ''} ${
        rpcError.hint || ''
      }`.toLowerCase();

      const isUniqueViolation =
        rpcError.code === '23505' ||
        errBlob.includes('already exists') ||
        errBlob.includes('already registered') ||
        errBlob.includes('unique constraint') ||
        errBlob.includes('duplicate key');

      if (isUniqueViolation) {
        const isTeamNameConflict =
          errBlob.includes('team_name') ||
          errBlob.includes('teams_team_name') ||
          (cleanTeamName &&
            errBlob.includes(cleanTeamName.toLowerCase()) &&
            !errBlob.includes('email') &&
            !errBlob.includes('whatsapp'));

        if (isTeamNameConflict) {
          return {
            ok: false,
            duplicateTeamName: true,
            duplicateEmails: [],
            duplicatePhones: [],
          };
        }

        const matchedEmails = allSubmittedEmails.filter(
          (em) => em && errBlob.includes(em.toLowerCase())
        );
        const matchedPhones = allSubmittedPhones.filter(
          (ph) => ph && errBlob.includes(ph.toLowerCase())
        );

        if (matchedEmails.length > 0 || errBlob.includes('email')) {
          return {
            ok: false,
            duplicateTeamName: false,
            duplicateEmails: Array.from(new Set(matchedEmails)),
            duplicatePhones: [],
            errorMessage:
              matchedEmails.length === 0
                ? 'Email is already registered in another team.'
                : '',
          };
        }

        if (matchedPhones.length > 0 || errBlob.includes('whatsapp')) {
          return {
            ok: false,
            duplicateTeamName: false,
            duplicateEmails: [],
            duplicatePhones: Array.from(new Set(matchedPhones)),
            errorMessage:
              matchedPhones.length === 0
                ? 'WhatsApp Number is already registered in another team.'
                : '',
          };
        }
      }

      return {
        ok: false,
        duplicateTeamName: false,
        duplicateEmails: [],
        duplicatePhones: [],
        errorMessage:
          rpcError.message || 'Unable to complete squad registration. Please try again.',
      };
    }

    // Trigger confirmation emails via Supabase Edge Function only after `register_team_atomic` succeeds.
    // Includes EVERY member in `membersPayload` (team leader + all additional team members).
    const emailMembers = membersPayload.map((m) => ({
      name: m.name,
      email: m.email,
      role: m.role,
    }));

    console.log(
      '[registrationService] membersPayload.length:',
      membersPayload.length,
      emailMembers
    );

    try {
      const { data: fnData, error: fnError } = await supabase.functions.invoke(
        'send-registration-email',
        {
          body: {
            teamName: cleanTeamName,
            university: cleanUniversity,
            members: emailMembers,
          },
        }
      );
      if (fnError) {
        console.error('Failed to trigger confirmation email:', fnError);
      } else if (fnData) {
        console.log('[registrationService] send-registration-email response:', fnData);
      }
    } catch (emailErr) {
      console.error('Failed to trigger confirmation email:', emailErr);
    }

    return {
      ok: true,
      registrationId: data || generateFallbackUuid(),
    };
  }

  // 2. Offline / missing-env local fallback adapter (also atomic)
  await new Promise((resolve) => setTimeout(resolve, 350));
  const existing = readStoredRegistrations();
  const normalizedTeam = cleanTeamName.toLowerCase();

  const existingTeams = new Set(
    existing.map((rec) => (rec.teamName || '').trim().toLowerCase()).filter(Boolean)
  );
  const existingEmails = new Set();
  const existingPhones = new Set();

  existing.forEach((rec) => {
    if (rec.leader?.email) existingEmails.add(rec.leader.email.trim().toLowerCase());
    if (rec.leader?.whatsapp) {
      existingPhones.add(normalizeSriLankaWhatsAppE164(rec.leader.whatsapp));
    }
    if (Array.isArray(rec.members)) {
      rec.members.forEach((m) => {
        if (m?.email) existingEmails.add(m.email.trim().toLowerCase());
        if (m?.whatsapp) existingPhones.add(normalizeSriLankaWhatsAppE164(m.whatsapp));
      });
    }
  });

  const duplicateTeamName = Boolean(normalizedTeam && existingTeams.has(normalizedTeam));
  const duplicateEmails = allSubmittedEmails.filter((em) => existingEmails.has(em));
  const duplicatePhones = allSubmittedPhones.filter((ph) => existingPhones.has(ph));

  if (duplicateTeamName || duplicateEmails.length > 0 || duplicatePhones.length > 0) {
    return {
      ok: false,
      duplicateTeamName,
      duplicateEmails: Array.from(new Set(duplicateEmails)),
      duplicatePhones: Array.from(new Set(duplicatePhones)),
    };
  }

  const record = {
    id: generateFallbackUuid(),
    submittedAt: new Date().toISOString(),
    ...payload,
    leader: {
      ...payload.leader,
      whatsapp: membersPayload[0].whatsapp,
      email: membersPayload[0].email,
    },
    members: (payload.members || []).map((m, idx) => ({
      ...m,
      whatsapp: membersPayload[idx + 1].whatsapp,
      email: membersPayload[idx + 1].email,
    })),
  };
  writeStoredRegistrations([...existing, record]);

  return {
    ok: true,
    registrationId: record.id,
  };
}

/**
 * Optional confirmation email hook (ready for Supabase Edge Function / Resend / EmailJS).
 */
export async function sendConfirmationEmails(payload) {
  return {
    ok: true,
    notifiedCount: 1 + (payload.members?.length || 0),
  };
}
