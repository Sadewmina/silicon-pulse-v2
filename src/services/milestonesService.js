import { useEffect, useState } from 'react';
import { TIMELINE_MILESTONES } from '../data/timelineData.js';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

const VALID_OVERRIDES = new Set(['UPCOMING', 'OPEN', 'LIVE', 'COMPLETED', 'CLOSED']);

/**
 * Maps local `TIMELINE_MILESTONES` (`src/data/timelineData.js`) into the exact
 * normalized schema shape of `public.milestones` for offline/error fallback.
 */
export function getFallbackMilestones() {
  return TIMELINE_MILESTONES.map((item, idx) => {
    const isRegistration = item.kind === 'registration';
    const isPhysical = item.kind === 'finale';
    return {
      id: item.id || idx + 1,
      code: item.index || String(idx + 1).padStart(2, '0'),
      title: item.title || '',
      description: item.description || '',
      start_time: isRegistration ? item.openAt : item.startAt,
      end_time: isRegistration ? item.closeAt : item.endAt,
      platform_or_location: isPhysical ? item.location : item.platform,
      is_physical: isPhysical,
      is_registration: isRegistration,
      status_override: 'AUTO',
      zoom_link: typeof item.zoomLink === 'string' ? item.zoomLink.trim() : '',
      recording_link:
        typeof item.recordingLink === 'string' ? item.recordingLink.trim() : '',
      dateLabel: item.dateLabel || '',
      timeLabel: item.timeLabel || '',
    };
  });
}

function normalizeSupabaseMilestone(row, idx) {
  return {
    id: row.id ?? idx + 1,
    code: row.code || String(idx + 1).padStart(2, '0'),
    title: row.title || '',
    description: row.description || '',
    start_time: row.start_time || '',
    end_time: row.end_time || '',
    platform_or_location: row.platform_or_location || '',
    is_physical: Boolean(row.is_physical),
    is_registration: Boolean(row.is_registration),
    status_override:
      typeof row.status_override === 'string' && row.status_override.trim()
        ? row.status_override.trim().toUpperCase()
        : 'AUTO',
    zoom_link: typeof row.zoom_link === 'string' ? row.zoom_link.trim() : '',
    recording_link:
      typeof row.recording_link === 'string' ? row.recording_link.trim() : '',
    dateLabel: '',
    timeLabel: '',
  };
}

/**
 * Computes a milestone's status string from `status_override` or current time:
 * - Explicit `status_override` (!== 'AUTO') -> returns `status_override` directly
 *   (`UPCOMING`, `OPEN`, `LIVE`, `COMPLETED`, `CLOSED`).
 * - `'AUTO'` ->
 *     * `is_registration === true`: `UPCOMING` | `OPEN` | `CLOSED`
 *     * all other milestones:       `UPCOMING` | `LIVE` | `COMPLETED`
 */
export function computeMilestoneStatus(milestone, nowMs = Date.now()) {
  if (!milestone) return 'UPCOMING';

  const override = (milestone.status_override || 'AUTO').trim().toUpperCase();
  if (override !== 'AUTO' && VALID_OVERRIDES.has(override)) {
    return override;
  }

  const startMs = Date.parse(milestone.start_time);
  const endMs = milestone.end_time ? Date.parse(milestone.end_time) : startMs;

  if (!Number.isNaN(startMs) && nowMs < startMs) {
    return 'UPCOMING';
  }

  if (!Number.isNaN(endMs) && nowMs > endMs) {
    return milestone.is_registration ? 'CLOSED' : 'COMPLETED';
  }

  return milestone.is_registration ? 'OPEN' : 'LIVE';
}

// Shared module cache & subscriber list so EventTimeline and Registration sync
// share one clean Supabase fetch without duplicate network calls
let cachedMilestones = getFallbackMilestones();
let hasLoadedFromSupabase = false;
let inflightPromise = null;
const subscribers = new Set();

function notifySubscribers() {
  subscribers.forEach((fn) => fn(cachedMilestones));
}

export async function fetchLiveMilestones() {
  if (!isSupabaseConfigured || !supabase) {
    return cachedMilestones;
  }

  if (inflightPromise) {
    return inflightPromise;
  }

  inflightPromise = supabase
    .from('milestones')
    .select('*')
    .order('id', { ascending: true })
    .then(({ data, error }) => {
      if (!error && Array.isArray(data) && data.length > 0) {
        cachedMilestones = data.map(normalizeSupabaseMilestone);
        hasLoadedFromSupabase = true;
        notifySubscribers();
      }
      return cachedMilestones;
    })
    .catch(() => cachedMilestones)
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

export function getCachedMilestones() {
  return cachedMilestones;
}

export function useMilestonesData() {
  const [milestones, setMilestones] = useState(() => cachedMilestones);

  useEffect(() => {
    const listener = (next) => setMilestones(next);
    subscribers.add(listener);

    if (!hasLoadedFromSupabase) {
      fetchLiveMilestones();
    } else {
      setMilestones(cachedMilestones);
    }

    return () => {
      subscribers.delete(listener);
    };
  }, []);

  return milestones;
}
