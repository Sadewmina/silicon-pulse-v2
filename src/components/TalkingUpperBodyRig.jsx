import { forwardRef, useEffect, useRef } from 'react';

// Mouth grille bar X positions inside the 864x1152 native coordinate space
// (centered inside the dark trapezoidal respirator cavity x=415..449, y=286..305)
const MOUTH_BAR_SPECS = [
  { x: 418.2, maxH: 9.5, weight: 0.58 },
  { x: 422.8, maxH: 13.0, weight: 0.78 },
  { x: 427.4, maxH: 16.0, weight: 0.94 },
  { x: 432.0, maxH: 17.5, weight: 1.0 },
  { x: 436.6, maxH: 16.0, weight: 0.94 },
  { x: 441.2, maxH: 13.0, weight: 0.78 },
  { x: 445.8, maxH: 9.5, weight: 0.58 },
];

/**
 * Zoomed Hero Upper-Body Talking Robot Rig (`864x1152` / `aspect-ratio: 3 / 4`).
 * Keeps all glowing SVG/CSS overlays (eyes, cybernetic mouth/grille equalizer,
 * collar vocal LED, chest arc reactor core, torso energy vents, and mechanical
 * torso/head micro-motions) pixel-locked across every viewport from 375px mobile
 * through large desktop screens.
 */
const TalkingUpperBodyRig = forwardRef(function TalkingUpperBodyRig(
  { src, subscribeVoiceFrame, isSpeaking },
  layerRef
) {
  const motionWrapRef = useRef(null);
  const headSpriteNodRef = useRef(null);
  const headSvgGroupRef = useRef(null);
  const armorRimShiftRef = useRef(null);

  const leftEyeHaloRef = useRef(null);
  const rightEyeHaloRef = useRef(null);
  const leftEyeCoreRef = useRef(null);
  const rightEyeCoreRef = useRef(null);

  const mouthChamberRef = useRef(null);
  const mouthBarRefs = useRef([]);
  const collarLedRef = useRef(null);

  const reactorOuterRef = useRef(null);
  const reactorCoreRef = useRef(null);
  const torsoVentsRef = useRef(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let smoothEnergy = 0;
    let smoothMouth = 0;
    let smoothHigh = 0;
    let smoothChest = 0;
    let smoothNod = 0;

    const applyRestState = () => {
      if (motionWrapRef.current) {
        motionWrapRef.current.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
      }
      if (headSpriteNodRef.current) {
        headSpriteNodRef.current.style.transform = 'translate3d(0px, 0px, 0) rotate(0deg)';
      }
      if (headSvgGroupRef.current) {
        headSvgGroupRef.current.style.transform = 'translate3d(0px, 0px, 0) rotate(0deg)';
      }
      if (armorRimShiftRef.current) {
        armorRimShiftRef.current.style.transform = 'translate3d(0px, 0px, 0)';
        armorRimShiftRef.current.style.opacity = '0.24';
      }
      if (leftEyeHaloRef.current) leftEyeHaloRef.current.style.opacity = '0.32';
      if (rightEyeHaloRef.current) rightEyeHaloRef.current.style.opacity = '0.32';
      if (leftEyeCoreRef.current) {
        leftEyeCoreRef.current.style.opacity = '0.45';
        leftEyeCoreRef.current.setAttribute('ry', '5.0');
      }
      if (rightEyeCoreRef.current) {
        rightEyeCoreRef.current.style.opacity = '0.45';
        rightEyeCoreRef.current.setAttribute('ry', '5.0');
      }
      if (mouthChamberRef.current) mouthChamberRef.current.style.opacity = '0.08';
      for (let i = 0; i < MOUTH_BAR_SPECS.length; i += 1) {
        const bar = mouthBarRefs.current[i];
        if (bar) {
          bar.setAttribute('y', '294.6');
          bar.setAttribute('height', '1.8');
          bar.style.opacity = '0.22';
        }
      }
      if (collarLedRef.current) collarLedRef.current.style.opacity = '0.28';
      if (reactorOuterRef.current) {
        reactorOuterRef.current.style.opacity = '0.30';
        reactorOuterRef.current.setAttribute('r', '54');
      }
      if (reactorCoreRef.current) {
        reactorCoreRef.current.style.opacity = '0.36';
        reactorCoreRef.current.setAttribute('r', '20');
      }
      if (torsoVentsRef.current) torsoVentsRef.current.style.opacity = '0.18';
    };

    if (!isSpeaking || !subscribeVoiceFrame) {
      applyRestState();
      return undefined;
    }

    const unsubscribe = subscribeVoiceFrame((frame) => {
      if (!frame) {
        applyRestState();
        return;
      }

      const {
        levels = [],
        energy = 0,
        mouthOpen = 0,
        highBand = 0,
        chestBand = 0,
        time = 0,
      } = frame;

      smoothEnergy += (energy - smoothEnergy) * 0.34;
      smoothMouth += (mouthOpen - smoothMouth) * 0.42;
      smoothHigh += (highBand - smoothHigh) * 0.38;
      smoothChest += (chestBand - smoothChest) * 0.28;

      // Detect vocal emphasis peaks for natural mechanical head/mask nod
      const peakTarget = Math.max(0, smoothMouth - 0.24) * 1.35;
      smoothNod += (peakTarget - smoothNod) * 0.25;

      // 1. Subtle Mechanical Body / Parts Micro-Motion (GPU-accelerated)
      if (!prefersReduced) {
        const breathY = Math.sin(time * 2.15) * 3.1 - smoothEnergy * 1.9;
        const swayX = Math.cos(time * 1.25) * 1.5;
        const torsoTilt = Math.sin(time * 1.45) * 0.28;
        const torsoScale = 1 + smoothChest * 0.0075;

        if (motionWrapRef.current) {
          motionWrapRef.current.style.transform = `translate3d(${swayX.toFixed(
            2
          )}px, ${breathY.toFixed(2)}px, 0) rotate(${torsoTilt.toFixed(
            3
          )}deg) scale(${torsoScale.toFixed(4)})`;
        }

        // Articulated subtle head/mask nod synchronized with vocal syllable peaks
        const nodY = smoothNod * 2.35 + Math.sin(time * 3.2) * 0.55;
        const nodX = Math.sin(time * 1.9) * 0.7;
        const nodDeg = (smoothNod - 0.22) * 0.65 * Math.sin(time * 2.6 + 0.6);
        const headTransform = `translate3d(${nodX.toFixed(2)}px, ${nodY.toFixed(
          2
        )}px, 0) rotate(${nodDeg.toFixed(3)}deg)`;

        if (headSpriteNodRef.current) {
          headSpriteNodRef.current.style.transform = headTransform;
        }
        if (headSvgGroupRef.current) {
          headSvgGroupRef.current.style.transform = headTransform;
        }

        // Faint micro-shift on armor rim/energy glow layer
        if (armorRimShiftRef.current) {
          const rimX = -swayX * 0.85;
          const rimY = -breathY * 0.45 + smoothChest * 1.6;
          armorRimShiftRef.current.style.transform = `translate3d(${rimX.toFixed(
            2
          )}px, ${rimY.toFixed(2)}px, 0)`;
          armorRimShiftRef.current.style.opacity = (
            0.22 +
            smoothChest * 0.52
          ).toFixed(2);
        }
      }

      // 2. Animated Glowing Eyes (brighten, pulse, and slightly narrow/flicker with speech energy)
      const opticFlicker =
        0.92 + 0.08 * Math.sin(time * 31.0) * Math.cos(time * 17.0);
      const eyeHaloOpacity = Math.min(
        1,
        (0.36 + smoothEnergy * 0.68) * opticFlicker
      );
      const eyeCoreOpacity = Math.min(
        1,
        (0.52 + smoothEnergy * 0.54) * opticFlicker
      );
      // Slight expressive narrowing on sharp consonant bursts (highBand), widening on resonant vowels
      const eyeRy = Math.max(
        3.5,
        Math.min(6.4, 4.9 + smoothMouth * 1.35 - smoothHigh * 1.15)
      );

      if (leftEyeHaloRef.current) {
        leftEyeHaloRef.current.style.opacity = eyeHaloOpacity.toFixed(2);
      }
      if (rightEyeHaloRef.current) {
        rightEyeHaloRef.current.style.opacity = eyeHaloOpacity.toFixed(2);
      }
      if (leftEyeCoreRef.current) {
        leftEyeCoreRef.current.style.opacity = eyeCoreOpacity.toFixed(2);
        leftEyeCoreRef.current.setAttribute('ry', eyeRy.toFixed(2));
      }
      if (rightEyeCoreRef.current) {
        rightEyeCoreRef.current.style.opacity = eyeCoreOpacity.toFixed(2);
        rightEyeCoreRef.current.setAttribute('ry', eyeRy.toFixed(2));
      }

      // 3. Animated Cybernetic Mouth / Vocal Grille Equalizer (centered at 432, 295.5)
      const gate = smoothMouth < 0.09 ? smoothMouth * 0.45 : smoothMouth;
      if (mouthChamberRef.current) {
        mouthChamberRef.current.style.opacity = Math.min(
          0.96,
          0.08 + gate * 0.92
        ).toFixed(2);
      }

      for (let i = 0; i < MOUTH_BAR_SPECS.length; i += 1) {
        const barEl = mouthBarRefs.current[i];
        if (!barEl) continue;
        const spec = MOUTH_BAR_SPECS[i];
        const binSample = levels[Math.min(levels.length - 1, 1 + i * 2)] || gate;
        const barDrive = Math.min(
          1,
          Math.max(0, (gate * 0.62 + binSample * 0.48) * spec.weight)
        );
        const h = Math.max(1.8, 1.8 + (spec.maxH - 1.8) * barDrive);
        const y = 295.5 - h / 2;
        barEl.setAttribute('y', y.toFixed(2));
        barEl.setAttribute('height', h.toFixed(2));
        barEl.style.opacity = Math.min(1, 0.24 + barDrive * 0.82).toFixed(2);
      }

      if (collarLedRef.current) {
        collarLedRef.current.style.opacity = Math.min(
          1,
          0.26 + smoothMouth * 0.76
        ).toFixed(2);
      }

      // 4. Chest Arc Reactor Core & Torso Energy Vents
      if (reactorOuterRef.current) {
        const outerR = 52 + smoothChest * 16;
        reactorOuterRef.current.setAttribute('r', outerR.toFixed(1));
        reactorOuterRef.current.style.opacity = Math.min(
          0.98,
          0.28 + smoothChest * 0.7
        ).toFixed(2);
      }
      if (reactorCoreRef.current) {
        const coreR = 19.5 + smoothEnergy * 5.8;
        reactorCoreRef.current.setAttribute('r', coreR.toFixed(1));
        reactorCoreRef.current.style.opacity = Math.min(
          1,
          0.38 + smoothEnergy * 0.64
        ).toFixed(2);
      }
      if (torsoVentsRef.current) {
        torsoVentsRef.current.style.opacity = Math.min(
          0.92,
          0.16 + smoothChest * 0.68
        ).toFixed(2);
      }
    });

    return () => {
      unsubscribe();
      applyRestState();
    };
  }, [isSpeaking, subscribeVoiceFrame]);

  return (
    <div
      ref={layerRef}
      className="talking-hero-upper-layer transform-gpu pointer-events-none"
      style={{ opacity: 0, visibility: 'hidden' }}
      aria-hidden="true"
    >
      <div ref={motionWrapRef} className="talking-upper-motion-wrap transform-gpu">
        {/* Exact 3:4 (864x1152) aspect-ratio locked frame so overlays align 1:1 on all screen sizes */}
        <div className="talking-upper-aspect-frame">
          {/* Base Upper-Body Robot Artwork */}
          <img
            src={src}
            alt=""
            width="864"
            height="1152"
            decoding="async"
            className="talking-upper-base-img"
          />

          {/* Feathered Articulated Head/Hood Sub-Layer for Vocal-Peak Mechanical Micro-Nod */}
          <img
            ref={headSpriteNodRef}
            src={src}
            alt=""
            width="864"
            height="1152"
            decoding="async"
            className="talking-upper-head-nod-img transform-gpu"
          />

          {/* Pixel-Locked 864x1152 Reactive Bioluminescent & Cybernetic Vocal Overlay */}
          <svg
            viewBox="0 0 864 1152"
            className="talking-upper-overlay-svg"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              {/* Molten Eye Outer Halo */}
              <radialGradient id="spEyeHaloGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffd98a" stopOpacity="0.95" />
                <stop offset="38%" stopColor="#ff8c1a" stopOpacity="0.68" />
                <stop offset="72%" stopColor="#ff5500" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#ff4800" stopOpacity="0" />
              </radialGradient>

              {/* White-Hot Visor Optic Core */}
              <radialGradient id="spEyeCoreGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fff8e6" stopOpacity="1" />
                <stop offset="52%" stopColor="#ffb52e" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#ff6a00" stopOpacity="0" />
              </radialGradient>

              {/* Respirator Vocal Chamber Glow */}
              <radialGradient id="spMouthChamberGrad" cx="50%" cy="50%" r="55%">
                <stop offset="0%" stopColor="#ffbe44" stopOpacity="0.88" />
                <stop offset="55%" stopColor="#ff6a00" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#ff4500" stopOpacity="0" />
              </radialGradient>

              {/* Cybernetic Mouth Equalizer Bar Gradient */}
              <linearGradient id="spMouthBarGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ff7b14" stopOpacity="0.88" />
                <stop offset="50%" stopColor="#fff2cf" stopOpacity="1" />
                <stop offset="100%" stopColor="#ff6a00" stopOpacity="0.88" />
              </linearGradient>

              {/* Chest Arc Reactor Outer Plasma Halo */}
              <radialGradient id="spReactorOuterGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffd275" stopOpacity="0.85" />
                <stop offset="42%" stopColor="#ff8518" stopOpacity="0.52" />
                <stop offset="74%" stopColor="#ff5a00" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#ff4800" stopOpacity="0" />
              </radialGradient>

              {/* Chest Arc Reactor Inner Core */}
              <radialGradient id="spReactorCoreGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="48%" stopColor="#ffd072" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#ff7a00" stopOpacity="0" />
              </radialGradient>

              {/* Torso Rib Energy Vents Radial Surge */}
              <radialGradient id="spTorsoVentGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ff8e1e" stopOpacity="0.55" />
                <stop offset="55%" stopColor="#ff6200" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#ff4800" stopOpacity="0" />
              </radialGradient>

              {/* Exact Trapezoidal Lower-Mask Respirator Cavity Clip (x=414..450, y=285..305) */}
              <clipPath id="spRespiratorClip">
                <polygon points="417,285.5 447,285.5 450.5,295.5 445.5,305 418.5,305 413.5,295.5" />
              </clipPath>
            </defs>

            {/* Torso Armor & Arc Reactor Reactive Glow Group */}
            <g ref={armorRimShiftRef} className="talking-svg-armor-group">
              {/* Torso Diagonal Energy Vents Pulse (x=300..564, y=588..796) */}
              <ellipse
                ref={torsoVentsRef}
                cx="432"
                cy="694"
                rx="132"
                ry="104"
                fill="url(#spTorsoVentGrad)"
                style={{ mixBlendMode: 'screen', opacity: 0.18 }}
              />
            </g>

            {/* Chest Arc Reactor Core Pulse (exact pixel center 431.7, 490.2) */}
            <g style={{ mixBlendMode: 'screen' }}>
              <circle
                ref={reactorOuterRef}
                cx="431.7"
                cy="490.2"
                r="54"
                fill="url(#spReactorOuterGrad)"
                style={{ opacity: 0.3 }}
              />
              <circle
                ref={reactorCoreRef}
                cx="431.7"
                cy="490.2"
                r="20"
                fill="url(#spReactorCoreGrad)"
                style={{ opacity: 0.36 }}
              />
            </g>

            {/* Collar Throat Vocal Actuator LED (exact pixel center 433, 400.4) */}
            <rect
              ref={collarLedRef}
              x="417"
              y="395.5"
              width="32"
              height="10"
              rx="4.5"
              fill="url(#spEyeCoreGrad)"
              style={{ mixBlendMode: 'screen', opacity: 0.28 }}
            />

            {/* Articulated Head Group: Eyes + Cybernetic Respirator Mouth Grille (nods with head) */}
            <g
              ref={headSvgGroupRef}
              className="talking-svg-head-group"
              style={{
                transformOrigin: '432px 345px',
                mixBlendMode: 'screen',
              }}
            >
              {/* Left Glowing Eye (center 397, 234.5, slant +19.4 deg) */}
              <g transform="translate(397 234.5) rotate(19.4)">
                <ellipse
                  ref={leftEyeHaloRef}
                  cx="0"
                  cy="0"
                  rx="27"
                  ry="13"
                  fill="url(#spEyeHaloGrad)"
                  style={{ opacity: 0.32 }}
                />
                <ellipse
                  ref={leftEyeCoreRef}
                  cx="0"
                  cy="0"
                  rx="15.5"
                  ry="5.0"
                  fill="url(#spEyeCoreGrad)"
                  style={{ opacity: 0.45 }}
                />
              </g>

              {/* Right Glowing Eye (center 469, 234.5, slant -21.0 deg) */}
              <g transform="translate(469 234.5) rotate(-21.0)">
                <ellipse
                  ref={rightEyeHaloRef}
                  cx="0"
                  cy="0"
                  rx="27"
                  ry="13"
                  fill="url(#spEyeHaloGrad)"
                  style={{ opacity: 0.32 }}
                />
                <ellipse
                  ref={rightEyeCoreRef}
                  cx="0"
                  cy="0"
                  rx="15.5"
                  ry="5.0"
                  fill="url(#spEyeCoreGrad)"
                  style={{ opacity: 0.45 }}
                />
              </g>

              {/* Cybernetic Lower-Mask Mouth / Vocal Grille Equalizer (432, 295.5) */}
              <g clipPath="url(#spRespiratorClip)">
                <ellipse
                  ref={mouthChamberRef}
                  cx="432"
                  cy="295.5"
                  rx="21"
                  ry="12"
                  fill="url(#spMouthChamberGrad)"
                  style={{ opacity: 0.08 }}
                />

                {MOUTH_BAR_SPECS.map((spec, idx) => (
                  <rect
                    key={spec.x}
                    ref={(el) => {
                      mouthBarRefs.current[idx] = el;
                    }}
                    x={spec.x - 1.35}
                    y="294.6"
                    width="2.7"
                    height="1.8"
                    rx="1.2"
                    fill="url(#spMouthBarGrad)"
                    style={{ opacity: 0.22 }}
                  />
                ))}
              </g>
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
});

export default TalkingUpperBodyRig;
