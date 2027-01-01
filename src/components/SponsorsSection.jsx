import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Mail } from 'lucide-react';
import {
  sponsorContactEmail as fallbackSponsorContactEmail,
  sponsors as fallbackSponsors,
} from '../data/sponsorsData.js';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

function normalizeExternalUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function normalizeSponsorRow(row, idx) {
  return {
    id: String(row.id ?? `sponsor-${idx + 1}`),
    name: row.name || '',
    title: row.title || '',
    logoUrl: row.logo_url ?? row.logoUrl ?? '',
    websiteUrl: row.website_url ?? row.websiteUrl ?? '',
  };
}

function SponsorUnit({ sponsor, isClone = false }) {
  const [imgFailed, setImgFailed] = useState(false);

  const logoSrc = typeof sponsor.logoUrl === 'string' ? sponsor.logoUrl.trim() : '';
  const websiteHref = normalizeExternalUrl(sponsor.websiteUrl);

  useEffect(() => {
    setImgFailed(false);
  }, [logoSrc]);

  const innerContent = (
    <>
      <div className="sponsor-logo-frame">
        {logoSrc && !imgFailed ? (
          <img
            src={logoSrc}
            alt={isClone ? '' : `${sponsor.name} logo`}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="sponsor-logo-img"
          />
        ) : (
          <span className="sponsor-logo-wordmark">{sponsor.name}</span>
        )}
      </div>
      <div className="sponsor-company-name">{sponsor.name}</div>
      {sponsor.title && <div className="sponsor-tier-title">{sponsor.title}</div>}
    </>
  );

  if (websiteHref) {
    return (
      <a
        href={websiteHref}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={isClone ? -1 : undefined}
        aria-hidden={isClone ? 'true' : undefined}
        className="sponsor-unit is-link"
      >
        {innerContent}
      </a>
    );
  }

  return (
    <div aria-hidden={isClone ? 'true' : undefined} className="sponsor-unit">
      {innerContent}
    </div>
  );
}

export default function SponsorsSection() {
  const [sponsorsList, setSponsorsList] = useState(() => fallbackSponsors);
  const [contactEmail, setContactEmail] = useState(() => fallbackSponsorContactEmail);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (e) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Fetch active sponsors & sponsor_contact_email from Supabase (keeping sponsorsData strictly as error fallback)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;

    let cancelled = false;

    async function loadSponsorsAndSettings() {
      try {
        const [sponsorsRes, emailRes] = await Promise.all([
          supabase
            .from('sponsors')
            .select('*')
            .eq('is_active', true)
            .order('sort_order', { ascending: true }),
          supabase
            .from('site_settings')
            .select('key, value')
            .eq('key', 'sponsor_contact_email')
            .maybeSingle(),
        ]);

        if (cancelled) return;

        // If query succeeds (even with 0 rows), apply Supabase rows so 0 rows renders the empty-state message
        if (!sponsorsRes.error && Array.isArray(sponsorsRes.data)) {
          setSponsorsList(sponsorsRes.data.map(normalizeSponsorRow));
        }

        if (
          !emailRes.error &&
          emailRes.data &&
          typeof emailRes.data.value === 'string' &&
          emailRes.data.value.trim()
        ) {
          setContactEmail(emailRes.data.value.trim());
        }
      } catch {
        // Keep local sponsorsData fallback only if the fetch fails
      }
    }

    loadSponsorsAndSettings();

    return () => {
      cancelled = true;
    };
  }, []);

  const hasSponsors = Array.isArray(sponsorsList) && sponsorsList.length > 0;

  // Repeat sponsors inside one half-track so even 1-3 sponsor logos span wider than
  // wide desktop viewports and loop seamlessly right-to-left with zero gaps or jumps
  const repeatedHalfTrack = useMemo(() => {
    if (!hasSponsors) return [];
    const repeatFactor = Math.max(1, Math.ceil(8 / sponsorsList.length));
    const items = [];
    for (let r = 0; r < repeatFactor; r += 1) {
      sponsorsList.forEach((sp, idx) => {
        items.push({
          key: `${sp.id || idx}-r${r}`,
          sponsor: sp,
          isDuplicateInHalf: r > 0,
        });
      });
    }
    return items;
  }, [hasSponsors, sponsorsList]);

  const cleanEmail =
    typeof contactEmail === 'string' ? contactEmail.trim() : '';
  const sponsorMailtoHref = cleanEmail
    ? `mailto:${cleanEmail}?subject=${encodeURIComponent(
        'Sponsorship Inquiry - Silicon Pulse V2.0'
      )}`
    : '#contact';

  // Scale duration smoothly with item count so sliding speed feels serene and museum-grade
  const marqueeDurationSec = Math.max(26, repeatedHalfTrack.length * 4.2);

  return (
    <div className="sponsors-monograph-shell">
      {/* 1. Section Header */}
      <div className="spec-sheet-header">
        <div className="spec-sheet-header-main">
          <div className="spec-sheet-eyebrow">
            ALLIANCE <span className="spec-eyebrow-slash">//</span> BACKERS &amp; PARTNERS
          </div>
          <h2 id="sponsors-heading" className="spec-sheet-headline">
            SPONSORS &amp; PARTNERS
          </h2>
        </div>

        <div className="spec-sheet-meta-stamp" aria-hidden="true">
          <span>OFFICIAL ALLIANCE</span>
          <span className="spec-meta-dot">&middot;</span>
          <span>SYS.02</span>
        </div>
      </div>

      {/* 2. Dynamic Sponsor Showcase (Empty State vs Transparent Right-to-Left Marquee) */}
      {!hasSponsors ? (
        <div className="sponsors-empty-showcase">
          <p className="sponsors-empty-message">
            Our official partners for Silicon Pulse V2.0 are being revealed soon. Watch this
            space.
          </p>
        </div>
      ) : prefersReducedMotion ? (
        <div className="sponsors-static-row" aria-label="Official Sponsors and Partners">
          {sponsorsList.map((sponsor, idx) => (
            <SponsorUnit key={sponsor.id || idx} sponsor={sponsor} />
          ))}
        </div>
      ) : (
        <div className="sponsors-marquee-viewport" aria-label="Official Sponsors and Partners">
          <div
            className="sponsors-marquee-track"
            style={{ '--sponsors-marquee-duration': `${marqueeDurationSec}s` }}
          >
            <div className="sponsors-marquee-half">
              {repeatedHalfTrack.map((entry) => (
                <SponsorUnit
                  key={`half-a-${entry.key}`}
                  sponsor={entry.sponsor}
                  isClone={entry.isDuplicateInHalf}
                />
              ))}
            </div>

            <div className="sponsors-marquee-half" aria-hidden="true">
              {repeatedHalfTrack.map((entry) => (
                <SponsorUnit
                  key={`half-b-${entry.key}`}
                  sponsor={entry.sponsor}
                  isClone
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. Permanent "Be a Part of the Journey" CTA Block (Always Visible) */}
      <div className="sponsors-journey-anchor">
        <div className="sponsors-journey-copy">
          <h3 className="sponsors-journey-headline">BE A PART OF THE JOURNEY</h3>
          <p className="sponsors-journey-subtext">
            Partner with Sri Lanka&rsquo;s premier e-waste circuit design competition and empower
            the next generation of hardware innovators.
          </p>
        </div>

        <div className="sponsors-journey-actions">
          <a href={sponsorMailtoHref} className="btn-amber-solid sponsors-become-btn">
            <span>BECOME A SPONSOR</span>
            <ArrowRight size={15} aria-hidden="true" />
          </a>

          {cleanEmail && (
            <a href={`mailto:${cleanEmail}`} className="sponsors-direct-email">
              <Mail size={14} aria-hidden="true" />
              <span>{cleanEmail}</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
