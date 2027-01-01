import { useEffect, useRef, useState } from 'react';
import { Clock, FileText } from 'lucide-react';
import {
  delegateHandbookUrl as fallbackHandbookUrl,
  guidelines as fallbackGuidelines,
} from '../data/guidelinesData.js';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

function normalizeGuidelineRow(row, idx) {
  let detailsList = [];
  if (Array.isArray(row.details)) {
    detailsList = row.details.map((entry) => String(entry)).filter(Boolean);
  } else if (typeof row.details === 'string' && row.details.trim()) {
    try {
      const parsed = JSON.parse(row.details);
      detailsList = Array.isArray(parsed)
        ? parsed.map((entry) => String(entry)).filter(Boolean)
        : [row.details.trim()];
    } catch {
      detailsList = [row.details.trim()];
    }
  }

  return {
    id: String(row.id ?? `rule-${idx + 1}`),
    code: row.code || `RULE ${String(idx + 1).padStart(2, '0')}`,
    title: row.title || '',
    summary: row.summary || '',
    details: detailsList,
  };
}

export default function CompetitionGuidelines() {
  const [rulesList, setRulesList] = useState(() => fallbackGuidelines);
  const [handbookUrl, setHandbookUrl] = useState(() => fallbackHandbookUrl);
  const [activeRuleId, setActiveRuleId] = useState(
    () => fallbackGuidelines[0]?.id ?? null
  );
  const [revealedMap, setRevealedMap] = useState(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return Object.fromEntries(fallbackGuidelines.map((rule) => [rule.id, 0]));
    }
    return {};
  });

  const rowRefs = useRef([]);

  // Fetch active guidelines & delegate_handbook_url from Supabase (keeping guidelinesData as fallback)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;

    let cancelled = false;

    async function loadGuidelinesAndHandbook() {
      try {
        const [guidelinesRes, settingRes] = await Promise.all([
          supabase
            .from('guidelines')
            .select('*')
            .eq('is_active', true)
            .order('sort_order', { ascending: true }),
          supabase
            .from('site_settings')
            .select('key, value')
            .eq('key', 'delegate_handbook_url')
            .maybeSingle(),
        ]);

        if (cancelled) return;

        if (
          !guidelinesRes.error &&
          Array.isArray(guidelinesRes.data) &&
          guidelinesRes.data.length > 0
        ) {
          const mapped = guidelinesRes.data.map(normalizeGuidelineRow);
          setRulesList(mapped);
          setActiveRuleId((prevId) =>
            mapped.some((r) => r.id === prevId) ? prevId : mapped[0]?.id ?? null
          );
        }

        if (!settingRes.error && settingRes.data) {
          setHandbookUrl(
            typeof settingRes.data.value === 'string' ? settingRes.data.value : ''
          );
        }
      } catch {
        // Keep local guidelinesData fallback on network/fetch failure
      }
    }

    loadGuidelinesAndHandbook();

    return () => {
      cancelled = true;
    };
  }, []);

  // Sequential one-by-one scroll reveal observer (re-attaches cleanly if Supabase rows replace fallback)
  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches || typeof IntersectionObserver === 'undefined') {
      setRevealedMap(Object.fromEntries(rulesList.map((rule) => [rule.id, 0])));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const newlyIntersecting = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => {
            const idxA = Number(a.target.getAttribute('data-rule-idx') || 0);
            const idxB = Number(b.target.getAttribute('data-rule-idx') || 0);
            return idxA - idxB;
          });

        if (newlyIntersecting.length === 0) return;

        setRevealedMap((prev) => {
          const next = { ...prev };
          let batchStep = 0;
          newlyIntersecting.forEach((entry) => {
            const ruleId = entry.target.getAttribute('data-rule-id');
            if (ruleId && next[ruleId] === undefined) {
              next[ruleId] = batchStep * 95;
              batchStep += 1;
            }
            observer.unobserve(entry.target);
          });
          return next;
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.1 }
    );

    rowRefs.current.slice(0, rulesList.length).forEach((node) => {
      if (node) observer.observe(node);
    });

    const handleMotionChange = (e) => {
      if (e.matches) {
        setRevealedMap(Object.fromEntries(rulesList.map((rule) => [rule.id, 0])));
        observer.disconnect();
      }
    };

    motionQuery.addEventListener('change', handleMotionChange);
    return () => {
      observer.disconnect();
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, [rulesList]);

  const handleToggleRule = (ruleId) => {
    setActiveRuleId((prev) => (prev === ruleId ? null : ruleId));
  };

  const normalizedHandbookUrl =
    typeof handbookUrl === 'string' ? handbookUrl.trim() : '';
  const isHandbookAvailable = normalizedHandbookUrl.length > 0;
  const isLocalDirectDownload =
    isHandbookAvailable &&
    normalizedHandbookUrl.startsWith('/') &&
    /\.(pdf|zip|docx?)$/i.test(normalizedHandbookUrl);

  return (
    <div className="guidelines-spec-sheet">
      {/* Section Header */}
      <div className="spec-sheet-header">
        <div className="spec-sheet-header-main">
          <div className="spec-sheet-eyebrow">
            SPECIFICATIONS <span className="spec-eyebrow-slash">//</span> RULEBOOK
          </div>
          <h2 id="guidelines-heading" className="spec-sheet-headline">
            COMPETITION GUIDELINES
          </h2>
        </div>

        <div className="spec-sheet-meta-stamp" aria-hidden="true">
          <span>{String(rulesList.length).padStart(2, '0')} MANDATORY PROTOCOLS</span>
          <span className="spec-meta-dot">&middot;</span>
          <span>REV // SYS.02</span>
        </div>
      </div>

      {/* "One-by-One" Interactive Editorial Specification Index */}
      <div className="spec-index-list" role="list">
        {rulesList.map((rule, index) => {
          const isOpen = activeRuleId === rule.id;
          const revealDelay = revealedMap[rule.id];
          const isRevealed = revealDelay !== undefined;
          const triggerId = `rule-${rule.id}-trigger`;
          const panelId = `rule-${rule.id}-panel`;
          const displayCode =
            rule.code || `RULE ${String(index + 1).padStart(2, '0')}`;

          return (
            <div
              key={rule.id}
              ref={(el) => {
                rowRefs.current[index] = el;
              }}
              role="listitem"
              data-rule-id={rule.id}
              data-rule-idx={index}
              style={
                isRevealed && revealDelay > 0
                  ? { transitionDelay: `${revealDelay}ms` }
                  : undefined
              }
              className={`spec-index-row ${isRevealed ? 'is-revealed' : ''} ${
                isOpen ? 'is-expanded' : ''
              }`}
            >
              <span className="spec-left-trace" aria-hidden="true" />

              <h3 className="spec-row-heading">
                <button
                  type="button"
                  id={triggerId}
                  className="spec-row-trigger"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => handleToggleRule(rule.id)}
                >
                  <span className="spec-rule-index">{displayCode}</span>
                  <span className="spec-rule-title">{rule.title}</span>
                  <span className="spec-rule-toggle" aria-hidden="true">
                    {isOpen ? '\u2212' : '+'}
                  </span>
                </button>
              </h3>

              <div
                id={panelId}
                role="region"
                aria-labelledby={triggerId}
                aria-hidden={!isOpen}
                className={`spec-row-collapse ${isOpen ? 'is-open' : ''}`}
              >
                <div className="spec-row-collapse-inner">
                  <div className="spec-row-body">
                    {rule.summary && (
                      <p className="spec-rule-summary">{rule.summary}</p>
                    )}

                    {Array.isArray(rule.details) && rule.details.length > 0 && (
                      <ul className="spec-rule-bullets">
                        {rule.details.map((detail, detailIdx) => (
                          <li key={`${rule.id}-d-${detailIdx}`}>{detail}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Smart Delegate Handbook Action Anchor */}
      <div className="handbook-release-bar" aria-label="Official Delegate Handbook Release">
        <div className="handbook-release-info">
          <div className="handbook-icon-frame" aria-hidden="true">
            <FileText size={18} />
          </div>
          <div className="handbook-text-group">
            <div className="handbook-label">
              OFFICIAL DELEGATE HANDBOOK <span className="spec-eyebrow-slash">//</span> SYS.02
            </div>
            <p className="handbook-subcopy">
              Complete circuit evaluation rubric, salvaged component BOM templates, and SLTC
              laboratory safety regulations.
            </p>
          </div>
        </div>

        <div className="handbook-release-action">
          {isHandbookAvailable ? (
            <a
              href={normalizedHandbookUrl}
              target="_blank"
              rel="noopener noreferrer"
              download={isLocalDirectDownload ? '' : undefined}
              className="handbook-btn is-active"
            >
              <span>DOWNLOAD DELEGATE HANDBOOK &darr;</span>
            </a>
          ) : (
            <button
              type="button"
              className="handbook-btn is-pending"
              disabled
              aria-disabled="true"
            >
              <Clock size={14} aria-hidden="true" />
              <span>DELEGATE HANDBOOK COMING SOON</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
