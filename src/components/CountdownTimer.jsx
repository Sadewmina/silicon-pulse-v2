import { useEffect, useMemo, useState } from 'react';
import { Calendar } from 'lucide-react';
import { useMilestonesData } from '../services/milestonesService.js';

const FALLBACK_FINALE_ISO = '2027-02-25T09:00:00+05:30';

const SL_FINAL_DATE_FMT = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Colombo',
  month: 'short',
  day: '2-digit',
  year: 'numeric',
});

function resolveTargetTimestamp(milestones) {
  const finaleMilestone =
    (milestones || []).find((m) => m.is_physical) ||
    (milestones && milestones.length > 0 ? milestones[milestones.length - 1] : null);

  if (finaleMilestone?.start_time) {
    const parsed = Date.parse(finaleMilestone.start_time);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }

  return Date.parse(FALLBACK_FINALE_ISO);
}

function computeTimeLeft(targetMs, nowMs) {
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

export default function CountdownTimer({ className = '' }) {
  const milestones = useMilestonesData();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const targetMs = useMemo(() => resolveTargetTimestamp(milestones), [milestones]);
  const finalDateLabel = useMemo(
    () => SL_FINAL_DATE_FMT.format(new Date(targetMs)).toUpperCase(),
    [targetMs]
  );
  const timeLeft = computeTimeLeft(targetMs, nowMs);

  const units = [
    { key: 'days', value: timeLeft.days, label: 'DAYS' },
    { key: 'hours', value: timeLeft.hours, label: 'HOURS' },
    { key: 'minutes', value: timeLeft.minutes, label: 'MINS' },
    { key: 'seconds', value: timeLeft.seconds, label: 'SECS' },
  ];

  return (
    <div
      className={`countdown-panel ${className}`.trim()}
      role="timer"
      aria-label="Competition countdown timer"
    >
      <div className="countdown-header">
        <div className="countdown-header-left">
          <span className="countdown-pulse-dot" aria-hidden="true" />
          <span>GRAND FINALE COUNTDOWN</span>
        </div>
        <div className="countdown-final-date" aria-label={`Final date ${finalDateLabel}`}>
          <Calendar size={12} aria-hidden="true" />
          <span>FINAL DATE: {finalDateLabel}</span>
        </div>
      </div>

      <div className="countdown-grid">
        {units.map((unit, index) => (
          <div key={unit.key} className="countdown-cell-wrap">
            <div className={`countdown-cell ${unit.key === 'seconds' ? 'is-seconds' : ''}`}>
              <span className="countdown-digits">{unit.value}</span>
              <span className="countdown-unit">{unit.label}</span>
            </div>
            {index < units.length - 1 && (
              <span className="countdown-sep" aria-hidden="true">
                :
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
