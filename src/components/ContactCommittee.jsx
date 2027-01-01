import { useEffect, useRef, useState } from 'react';
import { Mail, Phone } from 'lucide-react';
import { contactsData } from '../data/contactsData.js';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function ContactAvatar({ name, imageUrl }) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const trimmedUrl = typeof imageUrl === 'string' ? imageUrl.trim() : '';
  const shouldAttemptImg = trimmedUrl.length > 0 && !imgFailed;

  useEffect(() => {
    setImgLoaded(false);
    setImgFailed(false);
  }, [trimmedUrl]);

  return (
    <div className="dossier-avatar-outer">
      <div className="dossier-avatar-inner">
        <span className="dossier-avatar-initials" aria-hidden="true">
          {getInitials(name)}
        </span>

        {shouldAttemptImg && (
          <img
            src={trimmedUrl}
            alt={name}
            loading="lazy"
            decoding="async"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgFailed(true)}
            className={`dossier-avatar-img ${imgLoaded ? 'is-loaded' : ''}`}
          />
        )}
      </div>
    </div>
  );
}

export default function ContactCommittee() {
  const [isVisible, setIsVisible] = useState(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return true;
    }
    return false;
  });

  const gridRef = useRef(null);

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );

    if (gridRef.current) {
      observer.observe(gridRef.current);
    }

    const handleMotionChange = (e) => {
      if (e.matches) {
        setIsVisible(true);
        observer.disconnect();
      }
    };

    motionQuery.addEventListener('change', handleMotionChange);
    return () => {
      observer.disconnect();
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <div className="contact-committee-shell">
      <div className="spec-sheet-header">
        <div className="spec-sheet-header-main">
          <div className="spec-sheet-eyebrow">
            DIRECTORY <span className="spec-eyebrow-slash">//</span> SIGNAL DESK
          </div>
          <h2 id="contact-heading" className="spec-sheet-headline">
            CONTACT THE COMMITTEE
          </h2>
        </div>

        <div className="spec-sheet-meta-stamp" aria-hidden="true">
          <span>{String(contactsData.length).padStart(2, '0')} COMMITTEE NODES</span>
          <span className="spec-meta-dot">&middot;</span>
          <span>DIRECT UPLINK</span>
        </div>
      </div>

      <div ref={gridRef} className="committee-dossier-grid">
        {contactsData.map((member, index) => {
          const cleanTel = (member.phone || '').replace(/[^\d+]/g, '');
          const pinStamp = `PIN.${String(index + 1).padStart(2, '0')}`;

          return (
            <article
              key={member.id}
              style={isVisible ? { transitionDelay: `${index * 80}ms` } : undefined}
              className={`committee-dossier-card ${isVisible ? 'is-revealed' : ''}`}
            >
              <span className="dossier-top-trace" aria-hidden="true" />

              <div className="dossier-pin-meta" aria-hidden="true">
                <span>{pinStamp}</span>
                <span className="dossier-node-dot" />
              </div>

              <div className="dossier-profile-block">
                <ContactAvatar name={member.name} imageUrl={member.imageUrl} />
                <h3 className="dossier-name">{member.name}</h3>
                <div className="dossier-position">{member.position}</div>
                <div className="dossier-org">{member.organization}</div>
              </div>

              <div className="dossier-comms-footer">
                {member.email && (
                  <a href={`mailto:${member.email}`} className="dossier-comm-link">
                    <Mail size={14} aria-hidden="true" />
                    <span>{member.email}</span>
                  </a>
                )}

                {member.phone && (
                  <a href={`tel:${cleanTel}`} className="dossier-comm-link">
                    <Phone size={14} aria-hidden="true" />
                    <span>{member.phone}</span>
                  </a>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
