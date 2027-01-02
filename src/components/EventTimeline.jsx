import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  Lock,
  MapPin,
  PlayCircle,
  Video,
} from 'lucide-react';
import {
  computeMilestoneStatus,
  useMilestonesData,
} from '../services/milestonesService.js';

const SL_DATE_FMT = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Colombo',
  month: 'short',
  day: '2-digit',
  year: 'numeric',
});

const SL_TIME_FMT = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Colombo',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function formatSingleDate(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  return Number.isNaN(d.getTime()) ? '' : SL_DATE_FMT.format(d);
}

function formatSingleTime(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  return Number.isNaN(d.getTime()) ? '' : `${SL_TIME_FMT.format(d)} SLST`;
}

function formatDateSpan(startIso, endIso) {
  if (!startIso) return '';
  const startDate = formatSingleDate(startIso);
  if (!endIso) return startDate;
  const endDate = formatSingleDate(endIso);
  if (!endDate || endDate === startDate) return startDate;
  return `${startDate} – ${endDate}`;
}

function formatTimeRange(startIso, endIso) {
  if (!startIso) return '';
  const s = new Date(startIso);
  if (Number.isNaN(s.getTime())) return '';
  const startStr = SL_TIME_FMT.format(s);
  if (!endIso) return `${startStr} SLST`;
  const e = new Date(endIso);
  if (Number.isNaN(e.getTime())) return `${startStr} SLST`;
  const endStr = SL_TIME_FMT.format(e);
  return endStr === startStr ? `${startStr} SLST` : `${startStr} – ${endStr} SLST`;
}

function formatCountdownParts(targetMs, nowMs) {
  const diff = Math.max(0, targetMs - nowMs);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

/**
 * Evaluates each milestone's computed status (`UPCOMING`, `OPEN`, `LIVE`, `COMPLETED`, `CLOSED`),
 * visual badge tone, SLST Date/Time labels, and individual live countdown target.
 */
export function evaluateMilestoneState(milestone, nowMs) {
  const status = computeMilestoneStatus(milestone, nowMs);
  const startMs = Date.parse(milestone.start_time);
  const endMs = milestone.end_time ? Date.parse(milestone.end_time) : startMs;

  let tone = 'upcoming';
  if (status === 'OPEN') tone = 'open';
  else if (status === 'LIVE') tone = 'live';
  else if (status === 'CLOSED' || status === 'COMPLETED') tone = 'ended';

  if (milestone.is_registration) {
    const showOpening = status === 'UPCOMING';
    const refIso = showOpening
      ? milestone.start_time
      : milestone.end_time || milestone.start_time;

    let countdownTarget = null;
    let countdownPrefix = null;
    let endedLabel = null;

    if (status === 'UPCOMING') {
      if (!Number.isNaN(startMs) && startMs > nowMs) {
        countdownTarget = startMs;
        countdownPrefix = 'OPENS IN';
      } else {
        endedLabel = 'OPENS SOON';
      }
    } else if (status === 'OPEN' || status === 'LIVE') {
      if (!Number.isNaN(endMs) && endMs > nowMs) {
        countdownTarget = endMs;
        countdownPrefix = 'CLOSES IN';
      } else {
        endedLabel = 'REGISTRATION OPEN';
      }
    } else {
      endedLabel = status === 'CLOSED' ? 'REGISTRATION CLOSED' : 'PHASE ENDED';
    }

    return {
      status,
      tone,
      dateKeyLabel: showOpening ? 'Opening Date' : 'Closing Date',
      timeKeyLabel: showOpening ? 'Opening Time' : 'Closing Time',
      dateValue: formatSingleDate(refIso),
      timeValue: formatSingleTime(refIso),
      countdownTarget,
      countdownPrefix,
      endedLabel,
    };
  }

  const dateValue =
    milestone.dateLabel ||
    (milestone.is_physical
      ? formatDateSpan(milestone.start_time, milestone.end_time)
      : formatSingleDate(milestone.start_time));
  const timeValue =
    milestone.timeLabel || formatTimeRange(milestone.start_time, milestone.end_time);

  let countdownTarget = null;
  let countdownPrefix = null;
  let endedLabel = null;

  if (status === 'UPCOMING') {
    if (!Number.isNaN(startMs) && startMs > nowMs) {
      countdownTarget = startMs;
      countdownPrefix = 'T-MINUS';
    } else {
      endedLabel = 'UPCOMING';
    }
  } else if (status === 'LIVE' || status === 'OPEN') {
    if (!Number.isNaN(endMs) && endMs > nowMs) {
      countdownTarget = endMs;
      countdownPrefix = 'ENDS IN';
    } else {
      endedLabel = status === 'LIVE' ? 'LIVE NOW' : 'OPEN NOW';
    }
  } else {
    endedLabel = status === 'CLOSED' ? 'CLOSED' : 'PHASE ENDED';
  }

  return {
    status,
    tone,
    dateKeyLabel: 'Date',
    timeKeyLabel: 'Time',
    dateValue,
    timeValue,
    countdownTarget,
    countdownPrefix,
    endedLabel,
  };
}

export default function EventTimeline() {
  const milestones = useMilestonesData();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [litMask, setLitMask] = useState(() =>
    milestones.map((_, idx) => idx === 0)
  );

  const busContainerRef = useRef(null);
  const spineFillRef = useRef(null);
  const spinePacketRef = useRef(null);
  const nodeRefs = useRef([]);

  // 1Hz clock for live milestone countdowns & automatic status transitions
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Scroll-driven PCB Copper Bus-Trace Spine fill & via-node illumination
  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReduced = motionQuery.matches;
    let rafId = null;
    let currentProgress = 0;
    let initialized = false;

    const updateSpine = () => {
      const container = busContainerRef.current;
      if (!container) {
        rafId = null;
        return;
      }

      if (prefersReduced) {
        if (spineFillRef.current) {
          spineFillRef.current.style.transform = 'scaleY(1)';
        }
        if (spinePacketRef.current) {
          spinePacketRef.current.style.opacity = '0';
        }
        setLitMask(milestones.map(() => true));
        rafId = null;
        return;
      }

      const rect = container.getBoundingClientRect();
      const totalH = Math.max(1, rect.height);
      const railH = Math.max(1, totalH - 48);
      const triggerY = window.innerHeight * 0.64;
      const rawRatio = Math.min(1, Math.max(0, (triggerY - rect.top) / totalH));

      if (!initialized) {
        currentProgress = rawRatio;
        initialized = true;
      } else {
        currentProgress += (rawRatio - currentProgress) * 0.16;
      }

      // Animate ONLY GPU-composited transform & opacity (zero height/top layout thrashing)
      if (spineFillRef.current) {
        spineFillRef.current.style.transform = `scaleY(${currentProgress.toFixed(4)})`;
      }
      if (spinePacketRef.current) {
        const packetY = currentProgress * railH;
        spinePacketRef.current.style.transform = `translate3d(-50%, ${packetY.toFixed(1)}px, 0)`;
        spinePacketRef.current.style.opacity =
          currentProgress > 0.01 && currentProgress < 0.995 ? '1' : '0';
      }

      const filledPx = currentProgress * totalH;
      const nextMask = milestones.map((_, idx) => {
        const nodeEl = nodeRefs.current[idx];
        if (!nodeEl) return idx === 0;
        const nodeCenterY = nodeEl.offsetTop + 26;
        return filledPx >= nodeCenterY - 12;
      });

      setLitMask((prev) => {
        if (prev.length !== nextMask.length) return nextMask;
        for (let i = 0; i < nextMask.length; i++) {
          if (prev[i] !== nextMask[i]) return nextMask;
        }
        return prev;
      });

      if (Math.abs(rawRatio - currentProgress) > 0.0008) {
        rafId = window.requestAnimationFrame(updateSpine);
      } else {
        rafId = null;
      }
    };

    const requestUpdate = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateSpine);
      }
    };

    const handleMotionChange = (e) => {
      prefersReduced = e.matches;
      requestUpdate();
    };

    updateSpine();
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate, { passive: true });
    if (motionQuery.addEventListener) {
      motionQuery.addEventListener('change', handleMotionChange);
    }

    return () => {
      window.removeEventListener('scroll', requestUpdate);
      window.removeEventListener('resize', requestUpdate);
      if (motionQuery.removeEventListener) {
        motionQuery.removeEventListener('change', handleMotionChange);
      }
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [milestones]);

  return (
    <div ref={busContainerRef} className="pcb-timeline-bus">
      {/* Central PCB Copper Bus-Trace Spine (left-aligned on mobile) */}
      <div className="pcb-spine-rail" aria-hidden="true">
        <span className="pcb-spine-parallel left" />
        <span className="pcb-spine-parallel right" />
        <div ref={spineFillRef} className="pcb-spine-fill" />
        <span ref={spinePacketRef} className="pcb-spine-packet" />
      </div>

      <div className="pcb-milestones-list">
        {milestones.map((item, idx) => {
          const sideClass = idx % 2 === 0 ? 'is-left' : 'is-right';
          const isLit = Boolean(litMask[idx]);
          const state = evaluateMilestoneState(item, nowMs);
          const countdown =
            state.countdownTarget !== null
              ? formatCountdownParts(state.countdownTarget, nowMs)
              : null;

          const hasZoomLink =
            typeof item.zoom_link === 'string' && item.zoom_link.trim().length > 0;
          const hasRecordingLink =
            typeof item.recording_link === 'string' &&
            item.recording_link.trim().length > 0;

          const titleLower = (item.title || '').toLowerCase();
          const isZoomPlatform = (item.platform_or_location || '')
            .toLowerCase()
            .includes('zoom');
          const isOnlineSession = !item.is_registration && !item.is_physical;
          const isOnlineWorkshop =
            isOnlineSession && titleLower.includes('workshop');

          // For the 2 Online Workshops: as soon as `recording_link` is added in Supabase,
          // hide `JOIN ZOOM` and display `VIEW ZOOM RECORDING`.
          const showViewRecordingButton = isOnlineWorkshop && hasRecordingLink;

          // For the 2 Online Workshops & Virtual Inspection/Qualification Round:
          // Keep `JOIN ZOOM` visible & deactivated until 30 minutes before `start_time`,
          // activate at T - 30 mins and while LIVE/OPEN (when `zoom_link` is provided),
          // and hide once COMPLETED/CLOSED or once `recording_link` replaces it.
          const startMs = Date.parse(item.start_time);
          const THIRTY_MINS_MS = 30 * 60 * 1000;
          const isWithin30MinsOfStart =
            !Number.isNaN(startMs) && nowMs >= startMs - THIRTY_MINS_MS;

          const isSessionUpcomingOrLive =
            state.status === 'UPCOMING' ||
            state.status === 'LIVE' ||
            state.status === 'OPEN';

          const showZoomSlot =
            isOnlineSession &&
            (isZoomPlatform || hasZoomLink) &&
            isSessionUpcomingOrLive &&
            !showViewRecordingButton;

          const isZoomButtonActive =
            showZoomSlot &&
            hasZoomLink &&
            (state.status === 'LIVE' ||
              state.status === 'OPEN' ||
              (state.status === 'UPCOMING' && isWithin30MinsOfStart));

          return (
            <article
              key={item.id}
              ref={(el) => {
                nodeRefs.current[idx] = el;
              }}
              className={`pcb-milestone-row ${sideClass} ${isLit ? 'is-lit' : ''} tone-${
                state.tone
              }`}
            >
              {/* PCB Annular Via Node & Branch Trace on the Spine */}
              <div className="pcb-via-hub" aria-hidden="true">
                <span className="pcb-via-ring">
                  <span className="pcb-via-drill" />
                </span>
                <span className="pcb-branch-trace" />
              </div>

              {/* Matte Dark Anodized Milestone Box */}
              <div className="pcb-milestone-card">
                <div className="pcb-card-header">
                  <span className="pcb-phase-badge">PHASE {item.code}</span>
                  <span className={`pcb-status-badge status-${state.tone}`}>
                    {(state.tone === 'open' || state.tone === 'live') && (
                      <span className="pcb-status-pulse" aria-hidden="true" />
                    )}
                    {state.status === 'COMPLETED' && (
                      <CheckCircle2 size={12} aria-hidden="true" />
                    )}
                    <span>{state.status}</span>
                  </span>
                </div>

                <h3 className="pcb-card-title">{item.title}</h3>

                <p className="pcb-card-desc">{item.description}</p>

                {/* Separate Labeled Rows for Date, Time (SLST), and Platform / Location */}
                <div className="pcb-meta-stack">
                  <div className="pcb-meta-row">
                    <Calendar size={13} aria-hidden="true" />
                    <span>
                      <strong className="pcb-meta-key">{state.dateKeyLabel}:</strong>{' '}
                      {state.dateValue}
                    </span>
                  </div>

                  <div className="pcb-meta-row">
                    <Clock size={13} aria-hidden="true" />
                    <span>
                      <strong className="pcb-meta-key">{state.timeKeyLabel}:</strong>{' '}
                      {state.timeValue}
                    </span>
                  </div>

                  <div className="pcb-meta-row">
                    {item.is_physical ? (
                      <>
                        <MapPin size={13} aria-hidden="true" />
                        <span>
                          <strong className="pcb-meta-key">Location:</strong>{' '}
                          {item.platform_or_location}
                        </span>
                      </>
                    ) : (
                      <>
                        {isZoomPlatform ? (
                          <Video size={13} aria-hidden="true" />
                        ) : (
                          <Globe size={13} aria-hidden="true" />
                        )}
                        <span>
                          <strong className="pcb-meta-key">Platform:</strong>{' '}
                          {item.platform_or_location}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Footer Bar: Individual Live Tabular Countdown + Conditional Zoom / Recording CTA */}
                <div className="pcb-card-footer">
                  {countdown ? (
                    <div
                      className="pcb-inline-countdown"
                      role="timer"
                      aria-label={`${item.title} countdown`}
                    >
                      <span className="pcb-cd-prefix">{state.countdownPrefix}</span>
                      <span className="pcb-cd-values">
                        <b>{countdown.days}</b>d <span className="pcb-cd-sep">:</span>{' '}
                        <b>{countdown.hours}</b>h <span className="pcb-cd-sep">:</span>{' '}
                        <b>{countdown.minutes}</b>m <span className="pcb-cd-sep">:</span>{' '}
                        <b className="pcb-cd-sec">{countdown.seconds}</b>s
                      </span>
                    </div>
                  ) : (
                    <div className="pcb-ended-stamp">{state.endedLabel}</div>
                  )}

                  {showZoomSlot &&
                    (isZoomButtonActive ? (
                      <a
                        href={item.zoom_link.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="pcb-action-btn btn-zoom"
                      >
                        <span>JOIN ZOOM</span>
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="pcb-action-btn btn-zoom is-disabled"
                        disabled
                        aria-disabled="true"
                        title="Activates 30 minutes before the session starts"
                      >
                        <Lock size={12} aria-hidden="true" />
                        <span>JOIN ZOOM</span>
                      </button>
                    ))}

                  {showViewRecordingButton && (
                    <a
                      href={item.recording_link.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pcb-action-btn btn-recording"
                    >
                      <PlayCircle size={13} aria-hidden="true" />
                      <span>VIEW ZOOM RECORDING</span>
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
