import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Mail } from 'lucide-react';
import {
  GRAPHICS_LEVELS,
  useGraphicsLevel,
} from '../context/GraphicsContext.jsx';
import { FOOTER_CONFIG } from '../data/footerData.js';

const ORG_SB_LOGO = '/assets/Logos/organizers/sb-logo-white.png';
const ORG_IES_LOGO = '/assets/Logos/organizers/SLTC%20IES%20White%20Logo@2x.png';

const buildPrivacySections = (contactEmail) => [
  {
    code: '01',
    title: 'What we collect',
    body: 'Name, email address, WhatsApp number, university name, and university ID.',
  },
  {
    code: '02',
    title: 'Why we collect it',
    body: 'To register you for Silicon Pulse, verify your eligibility, and send competition-related updates.',
  },
  {
    code: '03',
    title: 'How we use it',
    body: 'We use your information only to manage your participation in the competition.',
  },
  {
    code: '04',
    title: 'Sharing',
    body: 'We do not sell, rent, or lease your personal data. We share it only with service providers who help us run the competition, when needed.',
  },
  {
    code: '05',
    title: 'Keeping your data safe',
    body: 'We take reasonable steps to protect your information from unauthorized access, loss, or misuse.',
  },
  {
    code: '06',
    title: 'How long we keep it',
    body: 'We keep your information only as long as needed to administer the competition and meet applicable record-keeping requirements.',
  },
  {
    code: '07',
    title: 'Your choices',
    renderBody: () => (
      <>
        You may ask to access, correct, update, or delete your information, or withdraw your
        consent, by contacting{' '}
        {contactEmail ? (
          <a href={`mailto:${contactEmail}`} className="privacy-inline-mailto">
            {contactEmail}
          </a>
        ) : (
          'the organizing committee'
        )}
        .
      </>
    ),
  },
  {
    code: '08',
    title: 'Effect of deletion',
    body: 'If you ask us to delete information needed to manage your registration, we may be unable to continue your participation. Some information may need to be retained where required by law or to resolve competition-related matters.',
  },
  {
    code: '09',
    title: 'Consent',
    body: 'By submitting the registration form, you agree to this collection and use of your information as described above.',
  },
];

export default function SiteFooter() {
  const { graphicsLevel, setGraphicsLevel } = useGraphicsLevel();
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const triggerBtnRef = useRef(null);
  const dialogRef = useRef(null);
  const closeBtnRef = useRef(null);

  const { contactEmail, developerName, developerUrl, privacyLastUpdated } = FOOTER_CONFIG;
  const normalizedDeveloperUrl =
    typeof developerUrl === 'string' && developerUrl.trim().length > 0
      ? /^https?:\/\//i.test(developerUrl.trim())
        ? developerUrl.trim()
        : `https://${developerUrl.trim()}`
      : '';
  const privacySections = buildPrivacySections(contactEmail);

  useEffect(() => {
    if (!privacyOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setPrivacyOpen(false);
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;

        const firstEl = focusable[0];
        const lastEl = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      triggerBtnRef.current?.focus();
    };
  }, [privacyOpen]);

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      setPrivacyOpen(false);
    }
  };

  return (
    <>
      <footer className="site-footer">
        <div className="container footer-monograph-wrap">
          {/* 1. Main Footer Row (Organizers Left, Contact Email Right — NO Silicon Pulse Logo) */}
          <div className="footer-main-row">
            <div className="footer-organizers-row" aria-label="Organizing Chapters">
              <img
                src={ORG_SB_LOGO}
                alt="SLTC IEEE Student Branch"
                className="footer-org-logo-sb"
                width="148"
                height="28"
                decoding="async"
              />
              <img
                src={ORG_IES_LOGO}
                alt="IEEE Industrial Electronics Society Student Branch Chapter of SLTC"
                className="footer-org-logo-ies"
                width="72"
                height="36"
                decoding="async"
              />
            </div>

            {contactEmail && (
              <a href={`mailto:${contactEmail}`} className="footer-email-link">
                <Mail size={15} aria-hidden="true" />
                <span>{contactEmail}</span>
              </a>
            )}
          </div>

          {/* 2. Bottom Legal / Colophon Bar */}
          <div className="footer-colophon-bar">
            <div className="footer-copyright-text">
              2027 SILICON PULSE V2.0 IEEE IES Student Branch Chapter of SLTC
            </div>

            <div className="footer-legal-links">
              <div
                className="footer-graphics-toggle"
                role="group"
                aria-label="Graphics quality level"
              >
                <span className="footer-graphics-label">Graphics:</span>
                {GRAPHICS_LEVELS.map((opt, idx) => (
                  <span key={opt.value} className="footer-graphics-opt-wrap">
                    <button
                      type="button"
                      className={`footer-graphics-btn ${
                        graphicsLevel === opt.value ? 'is-active' : ''
                      }`}
                      aria-pressed={graphicsLevel === opt.value}
                      onClick={() => setGraphicsLevel(opt.value)}
                    >
                      {opt.label}
                    </button>
                    {idx < GRAPHICS_LEVELS.length - 1 && (
                      <span className="footer-graphics-pipe" aria-hidden="true">
                        |
                      </span>
                    )}
                  </span>
                ))}
              </div>

              <span className="footer-legal-sep" aria-hidden="true">
                &middot;
              </span>

              <button
                type="button"
                ref={triggerBtnRef}
                className="footer-inline-action"
                aria-haspopup="dialog"
                aria-expanded={privacyOpen}
                onClick={() => setPrivacyOpen(true)}
              >
                Privacy Policy
              </button>

              {developerName && normalizedDeveloperUrl && (
                <>
                  <span className="footer-legal-sep" aria-hidden="true">
                    &middot;
                  </span>
                  <a
                    href={normalizedDeveloperUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer-inline-action"
                  >
                    <span>{developerName}</span>
                    <span className="footer-dev-arrow" aria-hidden="true">
                      &#8599;
                    </span>
                  </a>
                </>
              )}
            </div>
          </div>
        </div>
      </footer>

      {/* 3. Interactive Privacy Policy Modal Dialog (Portaled to document.body above all sections) */}
      {privacyOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="privacy-modal-backdrop"
            onMouseDown={handleBackdropClick}
            role="presentation"
          >
          <div
            ref={dialogRef}
            className="privacy-modal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="privacy-policy-heading"
          >
            <div className="privacy-modal-header">
              <div>
                <div className="privacy-modal-eyebrow">
                  DATA GOVERNANCE <span className="spec-eyebrow-slash">//</span> SYS.02
                </div>
                <h2 id="privacy-policy-heading" className="privacy-modal-title">
                  PRIVACY POLICY
                </h2>
                {privacyLastUpdated && (
                  <div className="privacy-modal-updated">
                    LAST UPDATED: {privacyLastUpdated}
                  </div>
                )}
              </div>

              <button
                type="button"
                ref={closeBtnRef}
                className="privacy-modal-close-x"
                aria-label="Close Privacy Policy dialog"
                onClick={() => setPrivacyOpen(false)}
              >
                &times;
              </button>
            </div>

            <div className="privacy-modal-body techie-dialog-scroll">
              <ul className="privacy-points-list">
                {privacySections.map((section) => (
                  <li key={section.code} className="privacy-point-item">
                    <div className="privacy-point-heading">
                      <span className="privacy-point-code">
                        {section.code} <span className="privacy-code-slash">//</span>
                      </span>
                      <strong>{section.title}</strong>
                    </div>
                    <p className="privacy-point-copy">
                      {section.renderBody ? section.renderBody() : section.body}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="privacy-modal-footer">
              {contactEmail && (
                <a href={`mailto:${contactEmail}`} className="privacy-contact-link">
                  <Mail size={14} aria-hidden="true" />
                  <span>Any Inquiry: {contactEmail}</span>
                </a>
              )}

              <button
                type="button"
                className="privacy-close-btn"
                onClick={() => setPrivacyOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
          </div>,
          document.body
        )}
    </>
  );
}
