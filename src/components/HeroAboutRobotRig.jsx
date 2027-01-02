import { useEffect, useRef, useState } from 'react';
import RobotWebGL3DCanvas from './RobotWebGL3DCanvas.jsx';
import TalkingUpperBodyRig from './TalkingUpperBodyRig.jsx';

export const SEQUENCE_FRAMES = [
  '/assets/Character/sequence/pose-1.png',
  '/assets/Character/sequence/pose-2.png',
  '/assets/Character/sequence/pose-3.png',
  '/assets/Character/sequence/pose-4.png',
  '/assets/Character/sequence/pose-5.png',
  '/assets/Character/sequence/pose-6.png',
];

export const UPPER_BODY_IMG = '/assets/Character/upper%20body%20part.png';

const ALL_PRELOAD_IMAGES = [...SEQUENCE_FRAMES, UPPER_BODY_IMG];

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (x) => {
  const t = clamp(x, 0, 1);
  return 1 - Math.pow(1 - t, 3);
};
// Smooth cubic-bezier(0.65, 0, 0.35, 1) easing for Stage 2 upper-body camera zoom
const easeInOutCubic = (x) => {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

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

/**
 * Living Monograph Character Centerpiece Rig (60fps):
 * - Hero scroll (0 -> 100%): smoothly animates pose-1.png -> pose-6.png and finishes
 *   on the full standing robot character (pose-6.png, never upper body inside Hero).
 * - Scrolling into About section: smoothly glides to the right column of #about while
 *   enlarging into upper body part.png with stomach bottom aligned flush to viewport bottom.
 * - Scrolling from About into Timeline section: smoothly glides the upper-body robot
 *   from the right side across to the left dock column while keeping stomach bottom flush
 *   to viewport bottom beside the right-side Event Timeline.
 * - Scrolling from Timeline into Guidelines section: smoothly fades out and hides the robot
 *   so it never enters or overlaps the Guidelines section.
 * - Mobile view: displays full character in mobile Hero; hidden in mobile About & Timeline.
 */
export default function HeroAboutRobotRig({
  heroTrackRef,
  aboutSectionRef,
  timelineSectionRef,
  timelineDockRef,
  guidelinesSectionRef,
  robotStageLayerRef,
  robotColRef,
  getTitleMetrics,
  backlightRef,
  onHeroProgress,
  briefingPhase = 'idle',
  subscribeVoiceFrame = null,
  mode = 'desktop-shared', // 'desktop-shared' | 'mobile-hero'
}) {
  const stageMoverRef = useRef(null);
  const spriteViewportRef = useRef(null);
  const frameRefs = useRef([]);
  const talkingHeroLayerRef = useRef(null);
  const upperBodyRef = useRef(null);
  const auraRef = useRef(null);
  const localBacklightRef = useRef(null);
  const webglActiveRef = useRef(false);
  const briefingPhaseRef = useRef(briefingPhase);
  const requestTickRef = useRef(null);
  const [webglActive, setWebglActive] = useState(false);

  const layoutMetricsRef = useRef({
    centerShiftX: 0,
    timelineShiftX: -620,
    initialScale: 1.42,
    heroEndScale: 0.9,
    vpHeight: 580,
    vpFullH: 720,
    hoodAnchorY: 48,
    stomachBaseSpan: 490,
    aboutScale: 1.28,
    timelineScale: 0.94,
    aboutDropY: 48,
  });

  useEffect(() => {
    ALL_PRELOAD_IMAGES.forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
  }, []);

  useEffect(() => {
    briefingPhaseRef.current = briefingPhase;
    if (requestTickRef.current) {
      requestTickRef.current();
    }
  }, [briefingPhase]);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = null;
    let lastFrameTime =
      typeof performance !== 'undefined' ? performance.now() : Date.now();

    const smoothed = {
      hero: 0,
      about: 0,
      timeline: 0,
      guidelines: 0,
      voiceStand: briefingPhaseRef.current !== 'idle' ? 1 : 0,
      voiceZoom:
        briefingPhaseRef.current === 'zooming' ||
        briefingPhaseRef.current === 'speaking'
          ? 1
          : 0,
      initialized: false,
    };

    const measureRobotLayout = () => {
      const titleMetrics = getTitleMetrics ? getTitleMetrics() : null;

      if (
        mode === 'desktop-shared' &&
        robotStageLayerRef?.current &&
        robotColRef?.current &&
        spriteViewportRef.current
      ) {
        const layerEl = robotStageLayerRef.current;
        const vpEl = spriteViewportRef.current;
        const layerW = layerEl.clientWidth;
        const vpH = Math.max(260, vpEl.offsetHeight);
        const vpW = Math.max(180, vpEl.offsetWidth);
        const vpPos = getOffsetRelativeTo(vpEl, layerEl);

        const vpCenterX = vpPos.left + vpW / 2;
        const renderedImgH = Math.min(vpH, vpW / 0.75);
        const renderedImgW = renderedImgH * 0.75;

        // Center horizontally under "E-WASTE TO INNOVATION" on wide screens, with balanced clearance
        // between the left Countdown stack and the right Voice Briefing & Pose Sequence dock on narrow laptops
        const minSafeCenterX = Math.min(layerW * 0.56, 446 + renderedImgW * 0.24);
        const maxSafeCenterX = Math.max(layerW * 0.5, layerW - 304 - renderedImgW * 0.2);
        const desiredHeroCenterX = clamp(
          Math.max(layerW / 2, minSafeCenterX),
          layerW * 0.48,
          maxSafeCenterX
        );
        const centerShiftX = desiredHeroCenterX - vpCenterX;

        // In Hero (about = 0), stageMover lifts by -48px so boots sit cleanly above the bottom colophon
        const heroLiftOffset = 48;
        const imgTop = vpPos.top + (vpH - renderedImgH) - heroLiftOffset;
        const bootsY = imgTop + 0.953 * renderedImgH;

        let targetHoodY = Math.max(52, layerEl.clientHeight * 0.14);
        if (titleMetrics && titleMetrics.titleBottom > 0) {
          const overlapPx = titleMetrics.titleHeight * 0.26;
          targetHoodY = Math.max(
            titleMetrics.eyebrowBottom + 18,
            titleMetrics.titleBottom - overlapPx
          );
        }

        const crouchedBaseSpan = Math.max(120, 0.548 * renderedImgH);
        const rawScale = (bootsY - targetHoodY) / crouchedBaseSpan;

        // Ensure full standing pose-6 at end of Hero sits cleanly below "E-WASTE TO INNOVATION"
        const standingClearTop =
          titleMetrics && titleMetrics.titleBottom > 0 ? titleMetrics.titleBottom + 14 : 132;
        const standingBaseSpan = Math.max(180, 0.89 * renderedImgH);
        const heroEndScale = clamp((bootsY - standingClearTop) / standingBaseSpan, 0.78, 0.98);

        // In upper body part.png, hood top is 6.08% and stomach bottom is 76.22% (span = 70.14% of image height).
        // Compute enlarged About scale (1.22x-1.36x) and exact Y offset so stomach bottom aligns flush to viewport bottom (vpH).
        const hoodAnchorY = (vpH - renderedImgH) + 0.0608 * renderedImgH;
        const stomachBaseSpan = Math.max(140, 0.7014 * renderedImgH);
        const aboutScale = clamp((vpH - 64) / stomachBaseSpan, 1.22, 1.36);
        const aboutDropY = vpH - (hoodAnchorY + stomachBaseSpan * aboutScale);

        // Compute left-side dock X shift & fitted scale for the #timeline section so the robot glides
        // cleanly to the left column without overlapping the alternating timeline boxes on the right
        let leftTargetCenterX = layerW * 0.2;
        let leftColMaxW = layerW * 0.31;
        if (timelineDockRef?.current) {
          const dockRect = timelineDockRef.current.getBoundingClientRect();
          const layerRect = layerEl.getBoundingClientRect();
          if (dockRect.width > 40) {
            leftColMaxW = dockRect.width;
            leftTargetCenterX = dockRect.left - layerRect.left + leftColMaxW * 0.45;
          }
        }
        const timelineShiftX = leftTargetCenterX - vpCenterX;
        const maxSafeLeftScale = (leftColMaxW * 0.98) / Math.max(140, 0.85 * renderedImgW);
        const timelineScale = clamp(Math.min(aboutScale * 0.85, maxSafeLeftScale), 0.78, 1.12);

        layoutMetricsRef.current = {
          centerShiftX,
          timelineShiftX,
          initialScale: clamp(rawScale, 1.18, 1.74),
          heroEndScale,
          vpHeight: renderedImgH,
          vpFullH: vpH,
          hoodAnchorY,
          stomachBaseSpan,
          aboutScale,
          timelineScale,
          aboutDropY,
        };
      } else if (mode === 'mobile-hero' && spriteViewportRef.current) {
        layoutMetricsRef.current = {
          centerShiftX: 0,
          initialScale: 1.72,
          vpHeight: Math.max(240, spriteViewportRef.current.offsetHeight),
        };
      }
    };

    const readTargets = () => {
      const navH =
        parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue('--nav-height')
        ) || 84;

      let targetHero = 0;
      const heroEl = heroTrackRef?.current;
      if (heroEl) {
        const rect = heroEl.getBoundingClientRect();
        const viewportH = window.innerHeight - navH;
        const scrollable = Math.max(1, heroEl.offsetHeight - viewportH);
        const scrolled = navH - rect.top;
        targetHero = clamp(scrolled / scrollable, 0, 1);
      }

      let targetAbout = 0;
      const aboutEl = aboutSectionRef?.current;
      if (aboutEl) {
        const aRect = aboutEl.getBoundingClientRect();
        const vh = window.innerHeight;
        // Begins transitioning smoothly as About enters lower viewport and locks in as About settles
        targetAbout = clamp((vh * 0.9 - aRect.top) / (vh * 0.6), 0, 1);
      }

      let targetTimeline = 0;
      const timelineEl = timelineSectionRef?.current;
      if (timelineEl) {
        const tRect = timelineEl.getBoundingClientRect();
        const vh = window.innerHeight;
        // Smoothly glides robot from Right (#about) -> Left (#timeline) as Timeline enters viewport
        targetTimeline = clamp((vh * 0.86 - tRect.top) / (vh * 0.62), 0, 1);
      }

      let targetGuidelines = 0;
      const guidelinesEl = guidelinesSectionRef?.current;
      if (guidelinesEl) {
        const gRect = guidelinesEl.getBoundingClientRect();
        const vh = window.innerHeight;
        // Smoothly dissolves and hides the robot right before #guidelines enters the viewport
        targetGuidelines = clamp((vh * 1.14 - gRect.top) / (vh * 0.24), 0, 1);
      }

      return { targetHero, targetAbout, targetTimeline, targetGuidelines };
    };

    const applyVisuals = (
      hProg,
      aProg,
      tProg,
      gProg = 0,
      vStandRaw = 0,
      vZoomRaw = 0
    ) => {
      const effectiveAbout = mode === 'mobile-hero' ? 0 : aProg;
      const effectiveTimeline = mode === 'mobile-hero' ? 0 : tProg;
      const effectiveGuidelines = mode === 'mobile-hero' ? 0 : gProg;

      const standEased = easeOutCubic(vStandRaw);
      const zoomEased = easeInOutCubic(vZoomRaw);

      // Stage 1: Searching Pose -> Standing Pose (0.86) in center of Hero section
      const effectiveHero = Math.max(hProg, standEased * 0.86);

      if (onHeroProgress) {
        onHeroProgress(effectiveHero, effectiveAbout);
      }

      const nowMs = typeof performance !== 'undefined' ? performance.now() : 0;
      const isSpeakingNow = briefingPhaseRef.current === 'speaking';
      const activeAuraBoost =
        !prefersReducedMotion && isSpeakingNow
          ? (0.18 + 0.08 * Math.sin(nowMs * 0.0052)) * zoomEased
          : 0.14 * zoomEased;

      // Hero sequence (0..1) drives pose-1..pose-6 and finishes cleanly on full standing pose-6
      const seqEnd = 0.86;
      const seqT =
        mode === 'mobile-hero' ? standEased : clamp(effectiveHero / seqEnd, 0, 1);
      const floatIdx = seqT * 5;
      const baseIdx = Math.min(5, Math.floor(floatIdx));
      const nextIdx = Math.min(5, baseIdx + 1);
      const localFrac = floatIdx - baseIdx;
      const crossBlend = smoothstep(0.18, 0.82, localFrac);

      // About transition factor (0 in Hero -> 1 in About), Timeline glide (0 -> 1), & Guidelines exit fade
      const aboutDockT = smoothstep(0.0, 0.82, effectiveAbout);
      const timelineDockT = smoothstep(0.0, 0.86, effectiveTimeline);
      const guidelinesExitT = smoothstep(0.0, 0.96, effectiveGuidelines);
      const exitOpacity = 1 - guidelinesExitT;
      const upperMorphT = smoothstep(0.06, 0.9, effectiveAbout);

      const isMobileHero = mode === 'mobile-hero';
      // Keep zoomed Hero talking upper-body rig active only inside Hero (fades out cleanly if scrolling into #about)
      const heroZoomGate = isMobileHero
        ? 1
        : 1 - smoothstep(0.04, 0.5, upperMorphT);
      const activeZoom = zoomEased * heroZoomGate;

      if (stageMoverRef.current) {
        if (mode === 'desktop-shared') {
          const { centerShiftX, timelineShiftX, initialScale, heroEndScale } =
            layoutMetricsRef.current;
          // Hero: centerShiftX -> About: 0 (Right side) -> Timeline: timelineShiftX (Left side)
          // Subtle leftward drift (-18px) while smoothly fading out before #guidelines
          const tx =
            (1 - aboutDockT) * centerShiftX +
            aboutDockT * timelineDockT * timelineShiftX -
            18 * guidelinesExitT;

          // In Hero (aboutDockT = 0), lift -48px above bottom colophon;
          // In About & Timeline (aboutDockT = 1), drop cleanly to 0px so stomach rests flush at viewport bottom
          const ty = -48 * (1 - aboutDockT);

          const standT = smoothstep(0.0, 0.78, effectiveHero);
          const initialHeightRatio = 0.548 * initialScale;
          const finalHeightRatio = 0.89 * heroEndScale;
          const desiredHeightRatio =
            initialHeightRatio + (finalHeightRatio - initialHeightRatio) * standT;
          const currentPoseRatio = 0.548 + 0.342 * Math.pow(seqT, 0.62);
          const settleT = smoothstep(0.7, 0.86, effectiveHero);
          const computedScale = desiredHeightRatio / currentPoseRatio;
          const heroStageScale =
            effectiveHero >= 0.86
              ? heroEndScale
              : computedScale * (1 - settleT) + heroEndScale * settleT;

          const baseStageScale = heroStageScale * (1 - aboutDockT) + 1 * aboutDockT;
          const stageScale = baseStageScale * (1 - 0.03 * guidelinesExitT);

          stageMoverRef.current.style.opacity = exitOpacity.toFixed(3);
          stageMoverRef.current.style.visibility = exitOpacity <= 0.004 ? 'hidden' : 'visible';
          stageMoverRef.current.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(
            2
          )}px, 0) scale(${stageScale.toFixed(4)})`;
        } else if (mode === 'mobile-hero') {
          // Stage 1 on Mobile: smoothly transition centered mobile Hero robot from crouched searching pose
          // (scale 1.72) to full standing pose (scale 1.1) before Stage 2 zooms into upper-body-part.png
          const mStandT = smoothstep(0.0, 1.0, seqT);
          const mInitialRatio = 0.548 * 1.72;
          const mStandingRatio = 0.89 * 1.1;
          const mDesiredRatio =
            mInitialRatio + (mStandingRatio - mInitialRatio) * mStandT;
          const mCurrentPoseRatio = 0.548 + 0.342 * Math.pow(seqT, 0.62);
          const mSettleT = smoothstep(0.82, 1.0, seqT);
          const mRawScale = mDesiredRatio / mCurrentPoseRatio;
          const mScale = mRawScale * (1 - mSettleT) + 1.1 * mSettleT;
          const mTy = 18 + (8 - 18) * mStandT;

          stageMoverRef.current.style.opacity = '1';
          stageMoverRef.current.style.visibility = 'visible';
          stageMoverRef.current.style.transform = `translate3d(0, ${mTy.toFixed(
            2
          )}px, 0) scale(${mScale.toFixed(4)})`;
        } else {
          stageMoverRef.current.style.opacity = '1';
          stageMoverRef.current.style.visibility = 'visible';
          stageMoverRef.current.style.transform = 'none';
        }
      }

      // Stage 2: 1:1 Anatomically Registered Zoom & Crossfade (Standing Pose-6 <-> Upper Body Part)
      // At activeZoom = 0, uStartScale = 0.647 matches pose-6 eye-to-reactor span 1:1;
      // At activeZoom = 1, zooms cleanly into centered Hero upper-body close-up.
      const uStartScale = 0.647;
      const uEndScale = isMobileHero ? 1.16 : 1.24;
      const uStartY = -4;
      const uEndY = isMobileHero ? 10 : 32;
      const heroZoomUpperScale =
        uStartScale + (uEndScale - uStartScale) * activeZoom;
      const heroZoomUpperY = uStartY + (uEndY - uStartY) * activeZoom;
      const heroZoomFadeOutPose6 = 1 - smoothstep(0.08, 0.84, activeZoom);
      const heroZoomUpperOpacity = smoothstep(0.05, 0.8, activeZoom);

      if (talkingHeroLayerRef.current) {
        if (heroZoomUpperOpacity <= 0.004) {
          talkingHeroLayerRef.current.style.opacity = '0';
          talkingHeroLayerRef.current.style.visibility = 'hidden';
        } else {
          talkingHeroLayerRef.current.style.visibility = 'visible';
          talkingHeroLayerRef.current.style.opacity =
            heroZoomUpperOpacity.toFixed(3);
          talkingHeroLayerRef.current.style.transform = `translate3d(0, ${heroZoomUpperY.toFixed(
            2
          )}px, 0) scale(${heroZoomUpperScale.toFixed(4)})`;
        }
      }

      const { vpFullH, hoodAnchorY, stomachBaseSpan, aboutScale, timelineScale } =
        layoutMetricsRef.current;
      // Continuously lock stomach bottom (76.22%) to exact viewport bottom across both About and Timeline
      const targetUpperScale = aboutScale + (timelineScale - aboutScale) * timelineDockT;
      const targetUpperDropY = vpFullH - (hoodAnchorY + stomachBaseSpan * targetUpperScale);
      const ubScale = 0.655 + (targetUpperScale - 0.655) * upperMorphT;
      const ubY = upperMorphT * targetUpperDropY;

      for (let i = 0; i < 6; i++) {
        const el = frameRefs.current[i];
        if (!el) continue;

        let opacity = 0;
        let scale = 1;
        let frameY = 0;

        if (isMobileHero || upperMorphT <= 0.001) {
          // Pure Hero sequence (both Desktop & Mobile) interpolating pose-1 -> pose-6 smoothly
          if (i === baseIdx && i === nextIdx) {
            opacity = 1;
          } else if (i === baseIdx) {
            opacity = clamp((1 - crossBlend) * 1.45, 0, 1);
          } else if (i === nextIdx) {
            opacity = clamp(crossBlend * 1.25, 0, 1);
          }

          // During Stage 2 (Standing Pose -> Upper Body Zoom), dolly-zoom pose-6 in sync with
          // upper-body-part.png while crossfading cleanly to 0 opacity
          if (activeZoom > 0.001) {
            opacity *= heroZoomFadeOutPose6;
            if (i === 5) {
              scale = heroZoomUpperScale / uStartScale;
              frameY = heroZoomUpperY;
            }
          }
        } else if (i === 5) {
          // Keep pose-6 hood & chest reactor locked 1:1 with upper body part.png as it enlarges and drops stomach to viewport bottom
          opacity = 1 - smoothstep(0.18, 0.88, upperMorphT);
          scale = ubScale * 1.527;
          frameY = ubY;
        }

        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(0, ${frameY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      }

      // Upper Body WebGL 3D Rig: strictly 0 opacity in Hero; activates smoothly across About & Timeline
      // and pauses cleanly once hidden entering #guidelines
      const shouldRunWebgl = !isMobileHero && upperMorphT > 0.001 && exitOpacity > 0.004;
      if (webglActiveRef.current !== shouldRunWebgl) {
        webglActiveRef.current = shouldRunWebgl;
        setWebglActive(shouldRunWebgl);
      }

      if (upperBodyRef.current) {
        if (!shouldRunWebgl) {
          upperBodyRef.current.style.opacity = '0';
        } else {
          const ubOpacity = smoothstep(0.06, 0.86, upperMorphT);

          upperBodyRef.current.style.opacity = ubOpacity.toFixed(3);
          upperBodyRef.current.style.transform = `translate3d(0, ${ubY.toFixed(
            2
          )}px, 0) scale(${ubScale.toFixed(4)})`;
        }
      }

      // Soft warm amber radial backlight behind the figure
      if (auraRef.current) {
        const auraPower =
          0.42 + effectiveHero * 0.3 + effectiveAbout * 0.18 + activeAuraBoost;
        auraRef.current.style.opacity = clamp(auraPower, 0.38, 0.96).toFixed(2);
        auraRef.current.style.transform = `scale(${(
          0.92 +
          effectiveHero * 0.18 +
          activeZoom * 0.1
        ).toFixed(3)})`;
      }
    };

    const tick = () => {
      const now =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      const dt = Math.min(0.064, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      const { targetHero, targetAbout, targetTimeline, targetGuidelines } = readTargets();
      const phase = briefingPhaseRef.current;
      const wantStand = phase !== 'idle';
      const wantZoom = phase === 'zooming' || phase === 'speaking';

      if (!smoothed.initialized || prefersReducedMotion) {
        smoothed.hero = targetHero;
        smoothed.about = targetAbout;
        smoothed.timeline = targetTimeline;
        smoothed.guidelines = targetGuidelines;
        smoothed.voiceStand = wantStand ? 1 : 0;
        smoothed.voiceZoom = wantZoom ? 1 : 0;
        smoothed.initialized = true;
      } else {
        smoothed.hero += (targetHero - smoothed.hero) * 0.14;
        smoothed.about += (targetAbout - smoothed.about) * 0.14;
        smoothed.timeline += (targetTimeline - smoothed.timeline) * 0.14;
        smoothed.guidelines += (targetGuidelines - smoothed.guidelines) * 0.14;

        if (wantStand) {
          // Stage 1: crisp fast playback Searching Pose -> Standing Pose (~0.48s)
          smoothed.voiceStand = Math.min(1, smoothed.voiceStand + dt / 0.48);
          // Stage 2: smooth cubic-bezier Standing Pose -> Upper Body Zoom (~0.70s)
          if (wantZoom || smoothed.voiceStand >= 0.96) {
            smoothed.voiceZoom = Math.min(1, smoothed.voiceZoom + dt / 0.7);
          }
        } else {
          // Reverse Stage 2 first: Zoom out from Upper Body -> Standing Pose (~0.64s)
          smoothed.voiceZoom = Math.max(0, smoothed.voiceZoom - dt / 0.64);
          // Reverse Stage 1 next: Standing Pose -> Searching Pose (~0.55s)
          if (smoothed.voiceZoom <= 0.12) {
            smoothed.voiceStand = Math.max(0, smoothed.voiceStand - dt / 0.55);
          }
        }
      }

      const targetStandVal = wantStand ? 1 : 0;
      const targetZoomVal = wantZoom ? 1 : 0;

      applyVisuals(
        smoothed.hero,
        smoothed.about,
        smoothed.timeline,
        smoothed.guidelines,
        smoothed.voiceStand,
        smoothed.voiceZoom
      );

      const stillMoving =
        Math.abs(targetHero - smoothed.hero) > 0.0006 ||
        Math.abs(targetAbout - smoothed.about) > 0.0006 ||
        Math.abs(targetTimeline - smoothed.timeline) > 0.0006 ||
        Math.abs(targetGuidelines - smoothed.guidelines) > 0.0006 ||
        Math.abs(targetStandVal - smoothed.voiceStand) > 0.0006 ||
        Math.abs(targetZoomVal - smoothed.voiceZoom) > 0.0006 ||
        (phase === 'speaking' && !prefersReducedMotion);

      if (stillMoving) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const requestTick = () => {
      if (rafId === null) {
        lastFrameTime =
          typeof performance !== 'undefined' ? performance.now() : Date.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };
    requestTickRef.current = requestTick;

    const handleResize = () => {
      measureRobotLayout();
      requestTick();
    };

    measureRobotLayout();
    tick();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        measureRobotLayout();
        requestTick();
      });
    }

    window.addEventListener('scroll', requestTick, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      requestTickRef.current = null;
      window.removeEventListener('scroll', requestTick);
      window.removeEventListener('resize', handleResize);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [
    heroTrackRef,
    aboutSectionRef,
    timelineSectionRef,
    timelineDockRef,
    guidelinesSectionRef,
    robotStageLayerRef,
    robotColRef,
    getTitleMetrics,
    onHeroProgress,
    mode,
  ]);

  const setBacklightNode = (node) => {
    localBacklightRef.current = node;
    if (backlightRef) {
      backlightRef.current = node;
    }
  };

  return (
    <div className={`robot-cinema-stage mode-${mode}`}>
      <div ref={stageMoverRef} className="robot-stage-mover">
        <div ref={spriteViewportRef} className="robot-sprite-viewport">
          <div
            ref={setBacklightNode}
            className="robot-ember-backglow rounded-full transform-gpu pointer-events-none"
            aria-hidden="true"
          />
          <div
            ref={auraRef}
            className="robot-core-aura rounded-full transform-gpu pointer-events-none"
            aria-hidden="true"
          />

          {SEQUENCE_FRAMES.map((src, idx) => (
            <img
              key={src}
              ref={(el) => {
                frameRefs.current[idx] = el;
              }}
              src={src}
              alt={
                idx === 0
                  ? 'Silicon Pulse armored robot centerpiece in crouched e-waste searching pose'
                  : ''
              }
              aria-hidden={idx === 0 ? undefined : 'true'}
              width="450"
              height="600"
              fetchPriority={idx === 0 ? 'high' : 'auto'}
              decoding="sync"
              className="robot-layer-img layer-sequence"
              style={{ opacity: idx === 0 ? 1 : 0 }}
            />
          ))}

          {/* Hero Stage 2/3 Zoomed Talking Upper-Body Rig (Eyes, Vocal Mouth Grille, Chest Core & Micro-Motion) */}
          <TalkingUpperBodyRig
            ref={talkingHeroLayerRef}
            src={UPPER_BODY_IMG}
            subscribeVoiceFrame={subscribeVoiceFrame}
            isSpeaking={briefingPhase === 'speaking'}
          />

          {mode === 'desktop-shared' && (
            <div
              ref={upperBodyRef}
              className="robot-layer-img layer-upper"
              style={{ opacity: 0 }}
            >
              <RobotWebGL3DCanvas src={UPPER_BODY_IMG} active={webglActive} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
