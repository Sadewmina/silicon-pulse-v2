import { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';

// Target Grand Buildathon finale timestamp (Feb 25, 2027 09:00 SLST, with rolling fallback if opened past target)
function getTargetTimestamp() {
  const fixedTarget = new Date('2027-02-25T09:00:00+05:30').getTime();
  const now = Date.now();
  if (fixedTarget > now) {
    return fixedTarget;
  }
  return now + 45 * 24 * 60 * 60 * 1000;
}

const TARGET_TIME = getTargetTimestamp();

const FINAL_DATE_LABEL = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: '2-digit',
  year: 'numeric',
})
  .format(new Date(TARGET_TIME))
  .toUpperCase();

function computeTimeLeft() {
  const diff = Math.max(0, TARGET_TIME - Date.now());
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
  const [timeLeft, setTimeLeft] = useState(() => computeTimeLeft());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setTimeLeft(computeTimeLeft());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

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
        <div className="countdown-final-date" aria-label={`Final date ${FINAL_DATE_LABEL}`}>
          <Calendar size={12} aria-hidden="true" />
          <span>FINAL DATE: {FINAL_DATE_LABEL}</span>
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
