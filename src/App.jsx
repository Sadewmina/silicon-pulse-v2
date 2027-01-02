import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Cpu,
  Menu,
  Recycle,
  ShieldCheck,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import CircuitBackground from './components/CircuitBackground.jsx';
import CompetitionGuidelines from './components/CompetitionGuidelines.jsx';
import ContactCommittee from './components/ContactCommittee.jsx';
import CountdownTimer from './components/CountdownTimer.jsx';
import EventTimeline from './components/EventTimeline.jsx';
import FaqSection from './components/FaqSection.jsx';
import HeroAboutRobotRig from './components/HeroAboutRobotRig.jsx';
import RegistrationSection from './components/RegistrationSection.jsx';
import RobotBriefingControl, {
  MobileBriefingTrigger,
  WordHighlightedCaption,
  useRobotBriefing,
} from './components/RobotBriefingControl.jsx';
import SectionDivider from './components/SectionDivider.jsx';
import SiteFooter from './components/SiteFooter.jsx';
import SponsorsSection from './components/SponsorsSection.jsx';
import { useGraphicsLevel } from './context/GraphicsContext.jsx';
import {
  ABOUT_PILLARS,
  EWASTE_SYNTHESIZER,
  NAV_LINKS,
} from './data/eventData.js';
import { useRegistrationStatus } from './data/registrationData.js';

const PILLAR_ICONS = {
  Recycle,
  Cpu,
  Zap,
  ShieldCheck,
};

const BRAND_EMBLEM_LOGO = '/assets/Logos/1SP Logo 01 Orange.png';
const ORG_SB_LOGO = '/assets/Logos/organizers/sb-logo-white.png';
const ORG_IES_LOGO = '/assets/Logos/organizers/SLTC%20IES%20White%20Logo@2x.png';

export default function App() {
  const { graphicsLevel } = useGraphicsLevel();
  const graphicsLevelRef = useRef(graphicsLevel);
  graphicsLevelRef.current = graphicsLevel;

  const regStatus = useRegistrationStatus();
  const briefing = useRobotBriefing();
  const {
    briefingPhase,
    isActive: isBriefingActive,
    isPlaying: isBriefingPlaying,
    subtitle: briefingSubtitle,
    stopBriefing,
    subscribeVoiceFrame,
  } = briefing;
  // On mobile (< lg), hide SYS.02 description block only while voice is actively playing
  const isMobileSubtitleActive = isBriefingPlaying;

  const [isCompactViewport, setIsCompactViewport] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 1024
  );
  const [activeSection, setActiveSection] = useState('hero');
  const [isScrolled, setIsScrolled] = useState(
    () => typeof window !== 'undefined' && window.scrollY > 0
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSynthId, setActiveSynthId] = useState(EWASTE_SYNTHESIZER[0].id);

  const heroTrackRef = useRef(null);
  const briefingControlRef = useRef(null);
  const aboutSectionRef = useRef(null);
  const timelineSectionRef = useRef(null);
  const timelineDockRef = useRef(null);
  const guidelinesSectionRef = useRef(null);
  const robotStageLayerRef = useRef(null);
  const robotColRef = useRef(null);
  const heroViewportRef = useRef(null);
  const heroEyebrowRef = useRef(null);
  const heroHeadingRef = useRef(null);
  const heroBacklightRef = useRef(null);
  const heroLeftTitleRef = useRef(null);
  const heroRightTitleRef = useRef(null);
  const heroColophonRef = useRef(null);
  const heroTitleMetricsRef = useRef(null);
  const partingStateRef = useRef({ scrollT: 0, ptrX: 0, ptrY: 0 });

  const measureHeroCopyLayout = useCallback(() => {
    const viewportEl = heroViewportRef.current;
    const eyebrowEl = heroEyebrowRef.current;
    const headingEl = heroHeadingRef.current;
    if (!viewportEl || !eyebrowEl || !headingEl) {
      return null;
    }

    const getOffsetRelativeTo = (el, ancestor) => {
      let top = 0;
      let left = 0;
      let node = el;
      while (node && node !== ancestor) {
        top += node.offsetTop;
        left += node.offsetLeft;
        node = node.offsetParent;
      }
      return { top, left };
    };

    const eyebrowPos = getOffsetRelativeTo(eyebrowEl, viewportEl);
    const headingPos = getOffsetRelativeTo(headingEl, viewportEl);
    const metrics = {
      viewportEl,
      eyebrowBottom: eyebrowPos.top + eyebrowEl.offsetHeight,
      titleTop: headingPos.top,
      titleHeight: headingEl.offsetHeight,
      titleBottom: headingPos.top + headingEl.offsetHeight,
    };
    heroTitleMetricsRef.current = metrics;
    return metrics;
  }, []);

  const applyMonographParallax = useCallback(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isCompact = window.innerWidth <= 1024;
    const isLite = graphicsLevelRef.current === 'lite';
    if (prefersReducedMotion || isCompact || isLite) {
      if (heroLeftTitleRef.current) heroLeftTitleRef.current.style.transform = 'none';
      if (heroRightTitleRef.current) heroRightTitleRef.current.style.transform = 'none';
      if (heroBacklightRef.current) heroBacklightRef.current.style.transform = 'none';
      return;
    }

    const { scrollT, ptrX, ptrY } = partingStateRef.current;
    // Gentle 6-12px parting shift across the top headline + soft backlight drift
    const basePart = scrollT * 7 + Math.abs(ptrX) * 4;
    const asymShift = ptrX * 2.5;
    const leftX = -(basePart - asymShift);
    const rightX = basePart + asymShift;

    if (heroLeftTitleRef.current) {
      heroLeftTitleRef.current.style.transform = `translate3d(${leftX.toFixed(2)}px, 0, 0)`;
    }
    if (heroRightTitleRef.current) {
      heroRightTitleRef.current.style.transform = `translate3d(${rightX.toFixed(2)}px, 0, 0)`;
    }
    if (heroBacklightRef.current) {
      const glowX = ptrX * 12;
      const glowY = ptrY * 9 - scrollT * 10;
      heroBacklightRef.current.style.transform = `translate3d(${glowX.toFixed(
        2
      )}px, ${glowY.toFixed(2)}px, 0)`;
    }
  }, []);

  const handleHeroScrollProgress = useCallback(
    (hProg, aProg = 0) => {
      if (!heroTitleMetricsRef.current) {
        measureHeroCopyLayout();
      }
      partingStateRef.current.scrollT = Math.min(1, Math.max(0, hProg / 0.65));
      applyMonographParallax();

      // Feed 0% (Searching Pose) -> 100% (Standing Pose) directly into right-side Pose Sequence bar
      const poseSeqT = Math.min(1, Math.max(0, hProg / 0.86));
      briefingControlRef.current?.setPoseProgress(poseSeqT);

      if (heroColophonRef.current) {
        if (window.innerWidth <= 1024) {
          heroColophonRef.current.style.opacity = '1';
        } else {
          const t = Math.min(1, Math.max(0, (aProg - 0.04) / 0.4));
          const fade = 1 - t * t * (3 - 2 * t);
          heroColophonRef.current.style.opacity = fade.toFixed(3);
        }
      }
    },
    [applyMonographParallax, measureHeroCopyLayout]
  );

  const handleSeekHeroPose = useCallback((targetSeqT) => {
    const heroEl = heroTrackRef.current;
    if (!heroEl) return;

    const clampedT = Math.min(1, Math.max(0, Number(targetSeqT) || 0));
    if (window.innerWidth <= 1024) {
      briefingControlRef.current?.setPoseProgress(clampedT);
      return;
    }

    const navH =
      parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue('--nav-height')
      ) || 84;
    const viewportH = window.innerHeight - navH;
    const scrollable = Math.max(1, heroEl.offsetHeight - viewportH);
    const heroTopDoc = heroEl.getBoundingClientRect().top + window.scrollY - navH;
    const targetHeroProg = clampedT * 0.86;

    window.scrollTo({
      top: Math.max(0, heroTopDoc + targetHeroProg * scrollable),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
  }, []);

  // Subtle pointer-driven headline parting & backlight shift (paused under prefers-reduced-motion)
  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches || !window.matchMedia('(pointer: fine)').matches) {
      return undefined;
    }

    let rafId = null;
    const target = { x: 0, y: 0 };

    const tick = () => {
      if (motionQuery.matches) {
        rafId = null;
        applyMonographParallax();
        return;
      }
      const cur = partingStateRef.current;
      cur.ptrX += (target.x - cur.ptrX) * 0.08;
      cur.ptrY += (target.y - cur.ptrY) * 0.08;
      applyMonographParallax();

      if (Math.abs(target.x - cur.ptrX) > 0.002 || Math.abs(target.y - cur.ptrY) > 0.002) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const handlePointerMove = (e) => {
      if (motionQuery.matches || graphicsLevelRef.current === 'lite') return;
      // Skip hero parallax calculations once scrolled past the hero track
      if (window.scrollY > window.innerHeight * 2.7) return;
      target.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      target.y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [applyMonographParallax]);

  useEffect(() => {
    const sectionIds = NAV_LINKS.map((item) => item.id);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: 0.02 }
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1024px)');
    const syncCompact = (e) => setIsCompactViewport(e.matches);
    setIsCompactViewport(mq.matches);
    mq.addEventListener('change', syncCompact);
    return () => mq.removeEventListener('change', syncCompact);
  }, []);

  useEffect(() => {
    let navRafId = null;
    const checkNavScroll = () => {
      navRafId = null;
      const scrolledNow = window.scrollY > 0;
      setIsScrolled((prev) => (prev !== scrolledNow ? scrolledNow : prev));
    };
    const handleNavScroll = () => {
      if (navRafId === null) {
        navRafId = window.requestAnimationFrame(checkNavScroll);
      }
    };
    checkNavScroll();
    window.addEventListener('scroll', handleNavScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleNavScroll);
      if (navRafId !== null) window.cancelAnimationFrame(navRafId);
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    const handleResize = () => {
      if (window.innerWidth > 1024) setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [mobileMenuOpen]);

  const handleSectionNavClick = useCallback(
    (e, sectionId, shouldCloseMobileMenu = false) => {
      setActiveSection(sectionId);
      if (shouldCloseMobileMenu) {
        setMobileMenuOpen(false);
      }

      // If voice briefing is active/playing, stop it & unlock page scroll immediately,
      // then smoothly navigate straight to the clicked section.
      if (isBriefingActive) {
        e.preventDefault();
        stopBriefing();

        window.requestAnimationFrame(() => {
          const prefersReduced = window.matchMedia(
            '(prefers-reduced-motion: reduce)'
          ).matches;
          const scrollBehavior = prefersReduced ? 'auto' : 'smooth';

          if (sectionId === 'hero') {
            window.scrollTo({ top: 0, behavior: scrollBehavior });
          } else {
            const targetEl = document.getElementById(sectionId);
            if (targetEl) {
              targetEl.scrollIntoView({
                behavior: scrollBehavior,
                block: 'start',
              });
            }
          }

          if (window.history && window.history.replaceState) {
            window.history.replaceState(null, '', `#${sectionId}`);
          }
        });
      }
    },
    [isBriefingActive, stopBriefing]
  );

  const currentSynth =
    EWASTE_SYNTHESIZER.find((item) => item.id === activeSynthId) || EWASTE_SYNTHESIZER[0];

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <CircuitBackground />
      <div className="film-grain-overlay" aria-hidden="true" />

      {/* ================= ULTRA-BARE MONOGRAPH TOP NAVIGATION BAR ================= */}
      <header className={`site-header ${isScrolled ? 'is-scrolled' : ''}`}>
        <div className="container header-inner">
          <a
            href="#hero"
            className="brand-link"
            aria-label="Silicon Pulse Home"
            onClick={(e) => handleSectionNavClick(e, 'hero')}
          >
            <img
              src={BRAND_EMBLEM_LOGO}
              alt="Silicon Pulse Emblem"
              className="navbar-emblem-img"
              width="60"
              height="30"
              fetchPriority="high"
            />
          </a>

          <nav className="desktop-nav" aria-label="Primary Navigation">
            {NAV_LINKS.map((link, index) => (
              <span key={link.id} className="desktop-nav-entry">
                <a
                  href={`#${link.id}`}
                  className={`nav-item ${activeSection === link.id ? 'active' : ''}`}
                  onClick={(e) => handleSectionNavClick(e, link.id)}
                >
                  {link.label}
                </a>
                {index < NAV_LINKS.length - 1 && (
                  <span className="nav-dot-sep" aria-hidden="true">
                    &middot;
                  </span>
                )}
              </span>
            ))}
          </nav>

          <div className="nav-actions">
            {regStatus.isOpen ? (
              <a
                href="#register"
                className="btn-nav-outline"
                onClick={(e) => handleSectionNavClick(e, 'register')}
              >
                <span>{regStatus.buttonLabel}</span>
                <ArrowRight size={14} aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                className="btn-nav-outline is-disabled"
                disabled
                aria-disabled="true"
              >
                <span>{regStatus.buttonLabel}</span>
              </button>
            )}

            <button
              type="button"
              className="mobile-menu-btn"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="mobile-drawer" aria-label="Mobile Navigation">
            {NAV_LINKS.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                className={`nav-item ${activeSection === link.id ? 'active' : ''}`}
                onClick={(e) => handleSectionNavClick(e, link.id, true)}
              >
                {link.label}
              </a>
            ))}
            {regStatus.isOpen ? (
              <a
                href="#register"
                className="btn-nav-outline mobile-drawer-cta"
                onClick={(e) => handleSectionNavClick(e, 'register', true)}
              >
                <span>{regStatus.buttonLabel}</span>
                <ArrowRight size={14} aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                className="btn-nav-outline mobile-drawer-cta is-disabled"
                disabled
                aria-disabled="true"
              >
                <span>{regStatus.buttonLabel}</span>
              </button>
            )}
          </nav>
        )}
      </header>

      <main id="main-content">
        {/* ================= UNIFIED HERO -> ABOUT CHARACTER CONTINUATION STAGE ================= */}
        <div className="hero-about-cinema">
          {/* Desktop Continuous Sticky Character Centerpiece (Hero Center -> About Right -> Timeline Left) */}
          <div ref={robotStageLayerRef} className="desktop-sticky-robot-layer">
            <div className="container desktop-sticky-robot-grid">
              <div ref={robotColRef} className="desktop-robot-column">
                <HeroAboutRobotRig
                  heroTrackRef={heroTrackRef}
                  aboutSectionRef={aboutSectionRef}
                  timelineSectionRef={timelineSectionRef}
                  timelineDockRef={timelineDockRef}
                  guidelinesSectionRef={guidelinesSectionRef}
                  robotStageLayerRef={robotStageLayerRef}
                  robotColRef={robotColRef}
                  getTitleMetrics={measureHeroCopyLayout}
                  backlightRef={heroBacklightRef}
                  onHeroProgress={handleHeroScrollProgress}
                  briefingPhase={briefingPhase}
                  subscribeVoiceFrame={subscribeVoiceFrame}
                  mode="desktop-shared"
                />
              </div>
            </div>
          </div>

          {/* ================= 00. LIVING MONOGRAPH HERO SECTION ================= */}
          <section
            id="hero"
            ref={heroTrackRef}
            className="hero-scroll-track overflow-x-clip"
            aria-labelledby="hero-heading"
          >
            <div ref={heroViewportRef} className="hero-monograph-viewport">
              {/* Upper Hero Header: Eyebrow + Big Centered "E-WASTE TO INNOVATION" Headline */}
              <div className="container hero-top-headline-block">
                <div ref={heroEyebrowRef} className="hero-eyebrow-caption">
                  RECYCLE &middot; CREATE &middot; INNOVATE{' '}
                  <span className="eyebrow-slash">//</span> IEEE IES BUILDATHON
                </div>

                <h1 id="hero-heading" ref={heroHeadingRef} className="hero-top-title">
                  <span ref={heroLeftTitleRef} className="hero-top-title-left">
                    E-WASTE TO
                  </span>{' '}
                  <span ref={heroRightTitleRef} className="hero-top-title-right">
                    INNOVATION
                  </span>
                </h1>
              </div>

              {/* Mobile / Tablet Centered Character Slot */}
              <div className="container mobile-hero-character-wrap overflow-visible">
                <div className="mobile-hero-robot-slot overflow-visible">
                  <HeroAboutRobotRig
                    heroTrackRef={heroTrackRef}
                    aboutSectionRef={aboutSectionRef}
                    briefingPhase={briefingPhase}
                    subscribeVoiceFrame={subscribeVoiceFrame}
                    mode="mobile-hero"
                  />
                </div>
              </div>

              {/* Left Side Editorial Pitch + Countdown Timer Box + Action Buttons */}
              <div className="container hero-monograph-stage">
                <div className="hero-left-stack">
                  {/* Mobile-Only On-Demand Caption HUD: Rendered ABOVE Countdown on mobile (< lg), only while voice is playing */}
                  {isCompactViewport &&
                    isBriefingPlaying &&
                    briefingSubtitle.visible &&
                    briefingSubtitle.caption && (
                      <div
                        className={`mobile-above-countdown-caption ${
                          briefingSubtitle.fading ? 'is-fading-out' : ''
                        }`}
                        role="status"
                        aria-live="polite"
                      >
                        <div className="mobile-subtitle-card-head">
                          <span className="hero-subtitle-tag" aria-hidden="true">
                            VOICE_TX // {briefingSubtitle.caption.index}
                          </span>
                        </div>
                        <WordHighlightedCaption
                          caption={briefingSubtitle.caption}
                          wordIndex={briefingSubtitle.wordIndex}
                        />
                      </div>
                    )}

                  {/* Tagline Block: Always visible on desktop (lg+); smoothly hidden on mobile (< lg) while voice plays */}
                  <div
                    className={`hero-tagline-block ${
                      isMobileSubtitleActive ? 'is-hidden-on-mobile-voice' : ''
                    }`}
                  >
                    <div className="hero-sys-caption">
                      SYS.02 &mdash; 70%+ RECLAIMED SILICON
                    </div>
                    <p className="hero-monograph-pitch">
                      Sri Lanka&rsquo;s premier electronic circuits design competition powered by
                      reclaimed e-waste.
                    </p>
                  </div>

                  {/* Countdown Timer Box (order: 1 on mobile, directly above buttons on desktop) */}
                  <CountdownTimer />

                  {/* Mobile-Only Voice Briefing Trigger + Single Inline Voice Level Chart: right under Countdown on mobile */}
                  <MobileBriefingTrigger
                    briefing={briefing}
                    isCompactViewport={isCompactViewport}
                  />

                  <div className="hero-monograph-actions">
                    {regStatus.isOpen ? (
                      <a
                        href="#register"
                        className="btn-amber-solid"
                        onClick={(e) => handleSectionNavClick(e, 'register')}
                      >
                        {regStatus.buttonLabel}
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="btn-amber-solid is-disabled"
                        disabled
                        aria-disabled="true"
                      >
                        {regStatus.buttonLabel}
                      </button>
                    )}
                    <a
                      href="#timeline"
                      className="link-quiet-editorial"
                      onClick={(e) => handleSectionNavClick(e, 'timeline')}
                    >
                      <span>VIEW TIMELINE</span>
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </a>
                  </div>
                </div>

                {/* Right Side Desktop Control Panel (lg+): Voice Button + Single Inline Voice Level Indicator + Separate Pose Sequence Bar */}
                <RobotBriefingControl
                  ref={briefingControlRef}
                  briefing={briefing}
                  onSeekPose={handleSeekHeroPose}
                  isCompactViewport={isCompactViewport}
                />
              </div>

              {/* Desktop / Web View (lg+) Bottom-Center Caption HUD Box (bottom-8 left-1/2 -translate-x-1/2, only while playing) */}
              {!isCompactViewport &&
                isBriefingPlaying &&
                briefingSubtitle.visible &&
                briefingSubtitle.caption && (
                  <div
                    className={`hero-desktop-bottom-caption ${
                      briefingSubtitle.fading ? 'is-fading-out' : ''
                    }`}
                    role="status"
                    aria-live="polite"
                  >
                    <div className="desktop-subtitle-head">
                      <span className="hero-subtitle-tag" aria-hidden="true">
                        VOICE_TX // {briefingSubtitle.caption.index}
                      </span>
                    </div>
                    <WordHighlightedCaption
                      caption={briefingSubtitle.caption}
                      wordIndex={briefingSubtitle.wordIndex}
                    />
                  </div>
                )}

              {/* Borderless Colophon Footer Anchor (Organizers + Mono Stamp) */}
              <div ref={heroColophonRef} className="container hero-colophon-anchor">
                <div className="colophon-organizers" aria-label="Event Organizers">
                  <span className="colophon-micro-label">PROUDLY ORGANIZED BY</span>
                  <div className="colophon-logos-row">
                    <img
                      src={ORG_SB_LOGO}
                      alt="SLTC IEEE Student Branch"
                      className="colophon-logo-sb"
                      width="136"
                      height="26"
                      decoding="async"
                    />
                    <img
                      src={ORG_IES_LOGO}
                      alt="IEEE Industrial Electronics Society Student Branch Chapter of SLTC"
                      className="colophon-logo-ies"
                      width="66"
                      height="33"
                      decoding="async"
                    />
                  </div>
                </div>

                <div className="colophon-stamp" aria-hidden="true">
                  COLOPHON // SYS.02
                </div>
              </div>
            </div>
          </section>

          <SectionDivider code="SEC.01" label="SYSTEM ARCHITECTURE" />

          {/* ================= 01. ABOUT SECTION (Continues Robot -> 5.png) ================= */}
          <section
            id="about"
            ref={aboutSectionRef}
            className="section-block section-alt overflow-x-clip"
            aria-labelledby="about-heading"
          >
            <div className="container about-continuation-grid">
              <div className="about-left-content">
                <div className="section-head">
                  <div className="section-eyebrow">
                    <Cpu size={16} />
                    <span>[01] // SYSTEM ARCHITECTURE &amp; MISSION</span>
                  </div>
                  <h2 id="about-heading" className="section-title">
                    Transforming Discarded Silicon Into <span>Next-Gen Circuits</span>
                  </h2>
                  <p className="section-lead">
                    <strong>Silicon Pulse</strong> is a flagship electronic circuits designing
                    competition organized by the{' '}
                    <strong>
                      IES (Industrial Electronics Society) Student Branch Chapter of IEEE Sri Lanka
                      Technology Campus
                    </strong>
                    . Guided by our tagline <em>&ldquo;E-waste to Innovation&rdquo;</em>,
                    competitors harvest obsolete hardware and engineer functional circuit prototypes
                    from reclaimed components.
                  </p>
                </div>

                <div className="pillars-grid">
                  {ABOUT_PILLARS.map((pillar) => {
                    const IconComponent = PILLAR_ICONS[pillar.icon] || Cpu;
                    return (
                      <article key={pillar.code} className="cyber-card">
                        <div className="card-top-meta">
                          <span className="icon-frame" aria-hidden="true">
                            <IconComponent size={21} />
                          </span>
                          <span className="mod-code">{pillar.code}</span>
                        </div>
                        <h3 className="card-heading">{pillar.title}</h3>
                        <p className="card-copy">{pillar.description}</p>
                      </article>
                    );
                  })}
                </div>

                {/* Interactive E-Waste Salvage Synthesizer */}
                <div className="synthesizer-shell">
                  <div className="synth-header">
                    <h3 className="synth-title">
                      <Wrench size={19} color="#ff6a00" />
                      Interactive E-Waste Salvage Matrix
                    </h3>
                    <span className="telemetry-chip">SELECT A SCRAP SOURCE</span>
                  </div>

                  <div className="synth-tabs" role="tablist" aria-label="E-waste donor sources">
                    {EWASTE_SYNTHESIZER.map((item) => {
                      const isActive = item.id === currentSynth.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          className={`synth-tab-btn ${isActive ? 'active' : ''}`}
                          onClick={() => setActiveSynthId(item.id)}
                        >
                          <div>{item.source}</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                            {item.salvageRate}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="synth-output-grid" role="tabpanel">
                    <div className="synth-pane">
                      <div className="pane-label">
                        <span>HARVESTED_COMPONENTS // DISCRETE &amp; IC</span>
                        <span>{currentSynth.salvageRate}</span>
                      </div>
                      <ul className="salvage-list">
                        {currentSynth.components.map((comp) => (
                          <li key={comp}>{comp}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="synth-pane">
                      <div className="pane-label">
                        <span>CIRCUIT SYNTHESIS OUTPUT</span>
                        <span>PROTOTYPE TARGET</span>
                      </div>
                      <div className="innovation-callout">
                        <div className="innovation-name">{currentSynth.innovationIdea}</div>
                        <div className="topology-tag">
                          Topology: {currentSynth.circuitTopology}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Desktop right-column dock spacer where sticky robot reveals upper body */}
              <div className="about-robot-dock-spacer" aria-hidden="true" />
            </div>
          </section>

          <SectionDivider code="SEC.02" label="EXECUTION TIMELINE" />

          {/* ================= 02. TIMELINE SECTION (Robot Glides Left Below Sections, PCB Timeline on Right) ================= */}
          <section
            id="timeline"
            ref={timelineSectionRef}
            className="section-block overflow-x-clip"
            aria-labelledby="timeline-heading"
          >
            <div className="container timeline-continuation-grid">
              {/* Desktop left-column dock spacer where sticky robot glides smoothly to the left */}
              <div
                ref={timelineDockRef}
                className="timeline-robot-dock-spacer"
                aria-hidden="true"
              />

              <div className="timeline-right-content">
                <div className="section-head">
                  <div className="section-eyebrow">
                    <Calendar size={16} />
                    <span>[02] // EXECUTION CLOCK &amp; MILESTONES</span>
                  </div>
                  <h2 id="timeline-heading" className="section-title">
                    Competition <span>Timeline</span>
                  </h2>
                  <p className="section-lead">
                    Follow the copper bus trace from squad registration and live IEEE IES circuit
                    workshops to the virtual qualification defense and 24-hour hardware finale at
                    Sri Lanka Technology Campus.
                  </p>
                </div>

                <EventTimeline />
              </div>
            </div>
          </section>
        </div>

        <SectionDivider code="SEC.03" label="SPECIFICATIONS &amp; RULEBOOK" />

        {/* ================= 03. GUIDELINES SECTION (PCB SPEC SHEET) ================= */}
        <section
          id="guidelines"
          ref={guidelinesSectionRef}
          className="section-block section-alt guidelines-monograph-section"
          aria-labelledby="guidelines-heading"
        >
          <div className="container">
            <CompetitionGuidelines />
          </div>
        </section>

        <SectionDivider code="SEC.04" label="SQUAD ENROLLMENT" />

        {/* ================= 04. REGISTRATION SECTION (MINIMAL BIG-TYPE + MODAL) ================= */}
        <section
          id="register"
          className="section-block register-monograph-section"
          aria-labelledby="register-heading"
        >
          <div className="container">
            <RegistrationSection />
          </div>
        </section>

        <SectionDivider code="SEC.05" label="ALLIANCE &amp; PARTNERSHIPS" />

        {/* ================= 05. SPONSORS & PARTNERSHIPS SECTION ================= */}
        <section
          id="sponsors"
          className="section-block section-alt sponsors-monograph-section"
          aria-labelledby="sponsors-heading"
        >
          <div className="container">
            <SponsorsSection />
          </div>
        </section>

        <SectionDivider code="SEC.06" label="SUPPORT &amp; QUERY LOG" />

        {/* ================= 06. FAQ SECTION (SUPPORT // QUERY LOG) ================= */}
        <section
          id="faq"
          className="section-block faq-monograph-section"
          aria-labelledby="faq-heading"
        >
          <div className="container">
            <FaqSection />
          </div>
        </section>

        <SectionDivider code="SEC.07" label="COMMITTEE DIRECTORY" />

        {/* ================= 05. CONTACT SECTION (4-COLUMN COMMITTEE DIRECTORY) ================= */}
        <section
          id="contact"
          className="section-block section-alt contact-monograph-section"
          aria-labelledby="contact-heading"
        >
          <div className="container">
            <ContactCommittee />
          </div>
        </section>
      </main>

      {/* ================= MINIMAL MONOGRAPH FOOTER + PRIVACY POLICY MODAL ================= */}
      <SiteFooter />
    </div>
  );
}
