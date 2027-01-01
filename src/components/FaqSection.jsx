import { useEffect, useRef, useState } from 'react';
import { faqData } from '../data/faqData.js';

export default function FaqSection() {
  const [activeId, setActiveId] = useState(() => faqData[0]?.id ?? null);
  const [revealedMap, setRevealedMap] = useState(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return Object.fromEntries(faqData.map((item) => [item.id, 0]));
    }
    return {};
  });

  const rowRefs = useRef([]);

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches || typeof IntersectionObserver === 'undefined') {
      setRevealedMap(Object.fromEntries(faqData.map((item) => [item.id, 0])));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const newlyVisible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => {
            const idxA = Number(a.target.getAttribute('data-faq-idx') || 0);
            const idxB = Number(b.target.getAttribute('data-faq-idx') || 0);
            return idxA - idxB;
          });

        if (newlyVisible.length === 0) return;

        setRevealedMap((prev) => {
          const next = { ...prev };
          let step = 0;
          newlyVisible.forEach((entry) => {
            const faqId = entry.target.getAttribute('data-faq-id');
            if (faqId && next[faqId] === undefined) {
              next[faqId] = step * 80;
              step += 1;
            }
            observer.unobserve(entry.target);
          });
          return next;
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.08 }
    );

    rowRefs.current.forEach((node) => {
      if (node) observer.observe(node);
    });

    const handleMotionChange = (e) => {
      if (e.matches) {
        setRevealedMap(Object.fromEntries(faqData.map((item) => [item.id, 0])));
        observer.disconnect();
      }
    };

    motionQuery.addEventListener('change', handleMotionChange);
    return () => {
      observer.disconnect();
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  const handleToggle = (id) => {
    setActiveId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="faq-monograph-shell">
      <div className="spec-sheet-header">
        <div className="spec-sheet-header-main">
          <div className="spec-sheet-eyebrow">
            SUPPORT <span className="spec-eyebrow-slash">//</span> QUERY LOG
          </div>
          <h2 id="faq-heading" className="spec-sheet-headline">
            FREQUENTLY ASKED QUESTIONS
          </h2>
        </div>

        <div className="spec-sheet-meta-stamp" aria-hidden="true">
          <span>{String(faqData.length).padStart(2, '0')} INDEXED QUERIES</span>
          <span className="spec-meta-dot">&middot;</span>
          <span>IEEE IES DESK</span>
        </div>
      </div>

      <div className="faq-monograph-list" role="list">
        {faqData.map((item, index) => {
          const isOpen = activeId === item.id;
          const revealDelay = revealedMap[item.id];
          const isRevealed = revealDelay !== undefined;
          const triggerId = `${item.id}-trigger`;
          const panelId = `${item.id}-panel`;
          const displayCode = item.code || `Q.${String(index + 1).padStart(2, '0')}`;

          return (
            <div
              key={item.id}
              ref={(el) => {
                rowRefs.current[index] = el;
              }}
              role="listitem"
              data-faq-id={item.id}
              data-faq-idx={index}
              style={
                isRevealed && revealDelay > 0
                  ? { transitionDelay: `${revealDelay}ms` }
                  : undefined
              }
              className={`faq-monograph-row ${isRevealed ? 'is-revealed' : ''} ${
                isOpen ? 'is-expanded' : ''
              }`}
            >
              <span className="spec-left-trace" aria-hidden="true" />

              <h3 className="spec-row-heading">
                <button
                  type="button"
                  id={triggerId}
                  className="faq-row-trigger"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => handleToggle(item.id)}
                >
                  <span className="faq-row-code">{displayCode}</span>
                  <span className="faq-row-question">{item.question}</span>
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
                  <div className="faq-row-body">
                    <p className="faq-row-answer">{item.answer}</p>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
