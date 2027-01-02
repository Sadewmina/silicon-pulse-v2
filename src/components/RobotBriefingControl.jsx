import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Lock, Square, Volume2 } from 'lucide-react';

const BRIEFING_AUDIO_SRC = '/audio/robot-intro.mp3';

// Reference duration (in seconds) of /audio/robot-intro.mp3 used for proportional
// fallback scaling if the audio file is ever replaced with a different-length recording.
const REFERENCE_AUDIO_DURATION = 29.2;

// Multi-stage pre-speech cinematic transition durations (ms):
// Stage 1: Searching Pose -> Standing Pose (fast, crisp sequence playback)
// Stage 2: Standing Pose -> Upper-Body Zoom & Crossfade (0.72s cubic-bezier)
// Stage 3: Audio & Captions start immediately once Stage 2 locks in.
export const STAGE_1_STAND_MS = 500;
export const STAGE_2_ZOOM_MS = 720;

/**
 * Editable timestamped captions synced to `/audio/robot-intro.mp3`.
 * Strictly hidden on page load and during Stage 1/2 pre-speech transition —
 * only displayed once Stage 3 starts playing the voice audio.
 */
export const INTRO_CAPTIONS = [
  {
    id: 'cap-01',
    index: '01',
    start: 0.0,
    end: 5.85,
    text: 'System online. Initializing… Silicon Pulse… Version 2.0.',
  },
  {
    id: 'cap-02',
    index: '02',
    start: 5.85,
    end: 12.95,
    text: 'Organized by the IEEE Industrial Electronics Society Student Branch Chapter of Sri Lanka Technology Campus.',
  },
  {
    id: 'cap-03',
    index: '03',
    start: 12.95,
    end: 18.85,
    text: 'Welcome to the next evolution of circuit building, hardware innovation and embedded systems.',
  },
  {
    id: 'cap-04',
    index: '04',
    start: 18.85,
    end: 25.8,
    text: 'Here, circuits come alive. Ideas become machines. And builders shape what comes next.',
  },
  {
    id: 'cap-05',
    index: '05',
    start: 25.8,
    end: 29.6,
    text: 'The pulse is active. Are you ready to build?',
  },
];

// Precompute word tokens & natural spoken timing weights per caption so word-by-word
// monospace highlighting tracks spoken cadence smoothly
const PREPARED_CAPTIONS = INTRO_CAPTIONS.map((cap) => {
  const words = cap.text.split(/\s+/).filter(Boolean);
  const weights = words.map((w) => {
    let weight = Math.max(1.6, w.replace(/[^\w]/g, '').length * 0.45 + 1.1);
    if (/[.?!…]$/.test(w)) weight += 2.2;
    else if (/[,;:]$/.test(w)) weight += 1.1;
    return weight;
  });
  const totalWeight = weights.reduce((acc, v) => acc + v, 0) || 1;
  let cumulative = 0;
  const thresholds = weights.map((w) => {
    const startRatio = cumulative / totalWeight;
    cumulative += w;
    const endRatio = cumulative / totalWeight;
    return { startRatio, endRatio };
  });
  return {
    ...cap,
    words,
    thresholds,
  };
});

function resolveCaptionAndWord(currentTime, duration) {
  const hasValidDuration = Number.isFinite(duration) && duration > 1;
  const scale =
    hasValidDuration && Math.abs(duration - REFERENCE_AUDIO_DURATION) > 2.2
      ? duration / REFERENCE_AUDIO_DURATION
      : 1;

  for (let i = 0; i < PREPARED_CAPTIONS.length; i += 1) {
    const cap = PREPARED_CAPTIONS[i];
    const start = cap.start * scale;
    const isLast = i === PREPARED_CAPTIONS.length - 1;
    const rawEnd = cap.end * scale;
    const end = isLast
      ? Math.max(rawEnd, hasValidDuration ? duration + 0.35 : rawEnd)
      : rawEnd;

    if (currentTime >= start && currentTime < end) {
      const speakSpan = Math.max(0.4, end - start - 0.24);
      const localRatio = Math.min(1, Math.max(0, (currentTime - start) / speakSpan));

      let wordIdx = cap.words.length - 1;
      for (let w = 0; w < cap.thresholds.length; w += 1) {
        if (localRatio <= cap.thresholds[w].endRatio) {
          wordIdx = w;
          break;
        }
      }
      return { caption: cap, wordIndex: wordIdx };
    }
  }

  const fallback = PREPARED_CAPTIONS[PREPARED_CAPTIONS.length - 1];
  return { caption: fallback, wordIndex: fallback.words.length - 1 };
}

/**
 * Shared single-instance multi-stage robot briefing controller:
 * - Stage 1 ('standing'): Searching Pose -> Standing Pose
 * - Stage 2 ('zooming'): Standing Pose -> Zoomed Upper-Body View
 * - Stage 3 ('speaking'): Starts /audio/robot-intro.mp3, live AnalyserNode voice telemetry,
 *   talking facial/core animations, and word-highlighted captions
 * - Stop / End ('idle'): Smoothly zooms out from upper-body -> standing pose -> searching pose.
 */
function unlockDocumentScrollImmediate() {
  if (typeof document === 'undefined') return;
  document.body.style.overflow = '';
  document.body.style.touchAction = '';
  document.documentElement.style.overflow = '';
  document.body.classList.remove('is-briefing-scroll-locked');
}

export function useRobotBriefing() {
  // 'idle' | 'standing' | 'zooming' | 'speaking'
  const [briefingPhase, setBriefingPhase] = useState('idle');
  const [scrollLockFlash, setScrollLockFlash] = useState(false);
  const [subtitle, setSubtitle] = useState({
    visible: false,
    fading: false,
    caption: null,
    wordIndex: 0,
  });

  const phaseRef = useRef('idle');
  const runTokenRef = useRef(0);
  const lockFlashTimerRef = useRef(null);

  const audioRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const freqDataRef = useRef(null);
  const sourceConnectedRef = useRef(false);

  const rafRef = useRef(null);
  const stageZoomTimerRef = useRef(null);
  const stageSpeakTimerRef = useRef(null);
  const endFadeTimerRef = useRef(null);
  const endHideTimerRef = useRef(null);
  const lastStateKeyRef = useRef('');

  // Zero-re-render 60fps subscribers:
  // 1) levelCallbacksRef -> single inline VoiceLevelChart next to Play/Stop button
  // 2) voiceFrameCallbacksRef -> TalkingUpperBodyRig eyes, mouth grille, arc reactor & micro-motions
  const levelCallbacksRef = useRef(new Set());
  const voiceFrameCallbacksRef = useRef(new Set());

  const subscribeLevels = useCallback((fn) => {
    levelCallbacksRef.current.add(fn);
    return () => levelCallbacksRef.current.delete(fn);
  }, []);

  const subscribeVoiceFrame = useCallback((fn) => {
    voiceFrameCallbacksRef.current.add(fn);
    return () => voiceFrameCallbacksRef.current.delete(fn);
  }, []);

  const broadcastLevels = useCallback((levelsArray) => {
    levelCallbacksRef.current.forEach((fn) => fn(levelsArray));
  }, []);

  const broadcastVoiceFrame = useCallback((frame) => {
    voiceFrameCallbacksRef.current.forEach((fn) => fn(frame));
  }, []);

  const updatePhase = useCallback((nextPhase) => {
    phaseRef.current = nextPhase;
    setBriefingPhase(nextPhase);
  }, []);

  const clearAllTimers = useCallback(() => {
    if (stageZoomTimerRef.current !== null) {
      window.clearTimeout(stageZoomTimerRef.current);
      stageZoomTimerRef.current = null;
    }
    if (stageSpeakTimerRef.current !== null) {
      window.clearTimeout(stageSpeakTimerRef.current);
      stageSpeakTimerRef.current = null;
    }
    if (endFadeTimerRef.current !== null) {
      window.clearTimeout(endFadeTimerRef.current);
      endFadeTimerRef.current = null;
    }
    if (endHideTimerRef.current !== null) {
      window.clearTimeout(endHideTimerRef.current);
      endHideTimerRef.current = null;
    }
    if (lockFlashTimerRef.current !== null) {
      window.clearTimeout(lockFlashTimerRef.current);
      lockFlashTimerRef.current = null;
    }
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const ensureWebAudioAnalyser = useCallback((audioEl) => {
    if (sourceConnectedRef.current || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = audioCtxRef.current || new AudioCtx();
      audioCtxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.68;

      const source = ctx.createMediaElementSource(audioEl);
      source.connect(analyser);
      analyser.connect(ctx.destination);

      analyserRef.current = analyser;
      freqDataRef.current = new Uint8Array(analyser.frequencyBinCount);
      sourceConnectedRef.current = true;
    } catch {
      // Fallback gracefully to synthetic speech envelope if Web Audio graph is restricted
    }
  }, []);

  const stopBriefing = useCallback(() => {
    runTokenRef.current += 1;
    clearAllTimers();
    stopLoop();

    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.muted = false;
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore pre-metadata seek error
      }
    }

    // Synchronously release page scroll lock so navbar hash navigation can scroll immediately
    unlockDocumentScrollImmediate();
    setScrollLockFlash(false);

    broadcastLevels(null);
    broadcastVoiceFrame(null);
    lastStateKeyRef.current = '';
    updatePhase('idle');
    setSubtitle({
      visible: false,
      fading: false,
      caption: null,
      wordIndex: 0,
    });
  }, [
    broadcastLevels,
    broadcastVoiceFrame,
    clearAllTimers,
    stopLoop,
    updatePhase,
  ]);

  const tickAudioTelemetry = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || audio.paused || audio.ended || phaseRef.current !== 'speaking') {
      rafRef.current = null;
      return;
    }

    const curTime = audio.currentTime || 0;

    // Sample real-time speech spectrum levels across 16 vocal formant bars
    const levels = new Array(16);
    let sumEnergy = 0;
    let sumMouth = 0;
    let sumHigh = 0;
    let sumChest = 0;

    if (analyserRef.current && freqDataRef.current) {
      analyserRef.current.getByteFrequencyData(freqDataRef.current);
      const bins = freqDataRef.current;
      let maxBin = 0;

      for (let i = 0; i < 16; i += 1) {
        // Map 16 bars across speech fundamental + formant bins (bins 1..26 of 64)
        const binIdx = Math.min(bins.length - 1, 1 + Math.round(i * 1.55));
        const rawNorm = (bins[binIdx] || 0) / 255;
        if (rawNorm > maxBin) maxBin = rawNorm;

        const shaped = Math.min(1, Math.pow(rawNorm, 0.86) * 1.18);
        levels[i] = Math.max(0.14, shaped);

        sumEnergy += shaped;
        if (i >= 1 && i <= 8) sumMouth += shaped;
        if (i >= 9) sumHigh += shaped;
        if (i <= 4) sumChest += shaped;
      }

      // Fallback envelope only if browser muted analyser output while audio is playing
      if (maxBin < 0.008 && curTime > 0.05) {
        sumEnergy = 0;
        sumMouth = 0;
        sumHigh = 0;
        sumChest = 0;
        for (let i = 0; i < 16; i += 1) {
          const synth =
            0.2 +
            0.52 *
              Math.abs(Math.sin(curTime * 9.2 + i * 0.58)) *
              Math.abs(Math.cos(curTime * 3.5 - i * 0.27));
          levels[i] = synth;
          sumEnergy += synth;
          if (i >= 1 && i <= 8) sumMouth += synth;
          if (i >= 9) sumHigh += synth;
          if (i <= 4) sumChest += synth;
        }
      }
    } else {
      for (let i = 0; i < 16; i += 1) {
        const synth =
          0.2 +
          0.54 *
            Math.abs(Math.sin(curTime * 9.0 + i * 0.6)) *
            Math.abs(Math.cos(curTime * 3.3 - i * 0.28));
        levels[i] = synth;
        sumEnergy += synth;
        if (i >= 1 && i <= 8) sumMouth += synth;
        if (i >= 9) sumHigh += synth;
        if (i <= 4) sumChest += synth;
      }
    }

    const energy = Math.min(1, sumEnergy / 16);
    const mouthOpen = Math.min(1, sumMouth / 8);
    const highBand = Math.min(1, sumHigh / 7);
    const chestBand = Math.min(1, sumChest / 5);

    broadcastLevels(levels);
    broadcastVoiceFrame({
      levels,
      energy,
      mouthOpen,
      highBand,
      chestBand,
      time: curTime,
    });

    const { caption, wordIndex } = resolveCaptionAndWord(curTime, audio.duration);
    const stateKey = `${caption.id}:${wordIndex}`;
    if (stateKey !== lastStateKeyRef.current) {
      lastStateKeyRef.current = stateKey;
      setSubtitle({
        visible: true,
        fading: false,
        caption,
        wordIndex,
      });
    }

    rafRef.current = window.requestAnimationFrame(tickAudioTelemetry);
  }, [broadcastLevels, broadcastVoiceFrame]);

  const toggleBriefing = useCallback(() => {
    // If currently in Stage 1, Stage 2, or Stage 3, clicking stops & reverses cleanly
    if (phaseRef.current !== 'idle') {
      stopBriefing();
      return;
    }

    clearAllTimers();
    stopLoop();
    const token = runTokenRef.current + 1;
    runTokenRef.current = token;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Immediately smooth-scroll window to the very top / Hero section if scrolled down
    const initialScrollY =
      typeof window !== 'undefined' ? window.scrollY || window.pageYOffset || 0 : 0;
    if (typeof window !== 'undefined' && initialScrollY > 0) {
      window.scrollTo({
        top: 0,
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
    }
    // Add a brief settle offset if scrolling up from lower on the page so top=0 is reached cleanly
    const scrollTopOffsetMs =
      !prefersReduced && initialScrollY > 24
        ? Math.min(280, Math.round(initialScrollY * 0.25))
        : 0;

    if (!audioRef.current) {
      const audio = new Audio(BRIEFING_AUDIO_SRC);
      audio.preload = 'auto';
      audioRef.current = audio;

      audio.addEventListener('ended', () => {
        if (phaseRef.current !== 'speaking') return;
        stopLoop();
        broadcastLevels(null);
        broadcastVoiceFrame(null);
        lastStateKeyRef.current = '';

        // Immediately trigger reverse animation (Upper Body Zoom -> Standing Pose -> Searching Pose)
        // and hide live captions once voice finishes
        updatePhase('idle');
        setSubtitle((prev) =>
          prev.visible ? { ...prev, fading: true } : prev
        );

        endHideTimerRef.current = window.setTimeout(() => {
          if (audioRef.current) {
            try {
              audioRef.current.currentTime = 0;
            } catch {
              // Ignore seek errors
            }
          }
          setSubtitle({
            visible: false,
            fading: false,
            caption: null,
            wordIndex: 0,
          });
        }, 420);
      });
    }

    const audio = audioRef.current;
    ensureWebAudioAnalyser(audio);
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }

    // Unlock HTMLAudioElement synchronously inside the user's click gesture (muted)
    // while keeping it paused at 0.00s until Stage 1 + Stage 2 complete!
    try {
      audio.muted = true;
      audio.currentTime = 0;
      const unlockPromise = audio.play();
      if (unlockPromise && typeof unlockPromise.then === 'function') {
        unlockPromise
          .then(() => {
            if (runTokenRef.current === token && phaseRef.current !== 'speaking') {
              audio.pause();
              audio.currentTime = 0;
              audio.muted = false;
            }
          })
          .catch(() => {
            audio.muted = false;
          });
      }
    } catch {
      audio.muted = false;
    }

    const standDelay =
      (prefersReduced ? 60 : STAGE_1_STAND_MS) + scrollTopOffsetMs;
    const zoomDelay =
      (prefersReduced ? 120 : STAGE_1_STAND_MS + STAGE_2_ZOOM_MS) +
      scrollTopOffsetMs;

    // Hide captions strictly during Stage 1 & Stage 2 pre-speech cinematic transition
    setSubtitle({
      visible: false,
      fading: false,
      caption: null,
      wordIndex: 0,
    });

    // Stage 1: Searching Pose -> Standing Pose
    updatePhase('standing');

    // Stage 2: Standing Pose -> Zoomed Upper-Body View
    stageZoomTimerRef.current = window.setTimeout(() => {
      if (runTokenRef.current !== token) return;
      updatePhase('zooming');
    }, standDelay);

    // Stage 3: Locked into Zoomed Upper-Body View -> Start Audio & Reveal Captions
    stageSpeakTimerRef.current = window.setTimeout(async () => {
      if (runTokenRef.current !== token) return;

      const firstCap = PREPARED_CAPTIONS[0];
      lastStateKeyRef.current = `${firstCap.id}:0`;
      updatePhase('speaking');
      setSubtitle({
        visible: true,
        fading: false,
        caption: firstCap,
        wordIndex: 0,
      });

      try {
        audio.muted = false;
        audio.currentTime = 0;
        if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
          await audioCtxRef.current.resume().catch(() => {});
        }
        await audio.play();
        if (runTokenRef.current === token && phaseRef.current === 'speaking') {
          rafRef.current = window.requestAnimationFrame(tickAudioTelemetry);
        }
      } catch (err) {
        console.error('Unable to start robot voice briefing:', err);
        stopBriefing();
      }
    }, zoomDelay);
  }, [
    broadcastLevels,
    broadcastVoiceFrame,
    clearAllTimers,
    ensureWebAudioAnalyser,
    stopBriefing,
    stopLoop,
    tickAudioTelemetry,
    updatePhase,
  ]);

  useEffect(() => {
    return () => {
      clearAllTimers();
      stopLoop();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [clearAllTimers, stopLoop]);

  // isActive is true across Stage 1, Stage 2, and Stage 3 (so user can click Stop anytime);
  // isPlaying is true strictly during Stage 3 when the voice audio is actively speaking.
  const isActive = briefingPhase !== 'idle';
  const isPlaying = briefingPhase === 'speaking';

  // Single unified scroll-lock lifecycle while voice briefing is active (intro transition + playback)
  // with guaranteed restoration on Stop, audio completion, or component unmount.
  useEffect(() => {
    if (!isActive || typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined;
    }

    const htmlEl = document.documentElement;
    const bodyEl = document.body;
    let settleRafId = null;
    let settleFallbackTimer = null;
    let overflowLocked = false;

    const applyOverflowLock = () => {
      if (overflowLocked) return;
      overflowLocked = true;
      if ((window.scrollY || window.pageYOffset || 0) > 0) {
        window.scrollTo(0, 0);
      }
      bodyEl.style.overflow = 'hidden';
      bodyEl.style.touchAction = 'none';
      htmlEl.style.overflow = 'hidden';
      bodyEl.classList.add('is-briefing-scroll-locked');
    };

    // Wait until smooth scrollTo({ top: 0 }) reaches top so overflow:hidden never aborts it mid-scroll,
    // while immediately blocking all user wheel/touchmove/keyboard scroll inputs from frame 0.
    const checkReachedTop = () => {
      const y = window.scrollY || window.pageYOffset || 0;
      if (y <= 2) {
        applyOverflowLock();
      } else {
        settleRafId = window.requestAnimationFrame(checkReachedTop);
      }
    };

    if ((window.scrollY || window.pageYOffset || 0) <= 2) {
      applyOverflowLock();
    } else {
      settleRafId = window.requestAnimationFrame(checkReachedTop);
      settleFallbackTimer = window.setTimeout(applyOverflowLock, 460);
    }

    const triggerLockAlertFlash = () => {
      setScrollLockFlash(true);
      if (lockFlashTimerRef.current !== null) {
        window.clearTimeout(lockFlashTimerRef.current);
      }
      lockFlashTimerRef.current = window.setTimeout(() => {
        setScrollLockFlash(false);
        lockFlashTimerRef.current = null;
      }, 650);
    };

    const preventScrollEvent = (e) => {
      if (e.cancelable) {
        e.preventDefault();
      }
      triggerLockAlertFlash();
    };

    const SCROLL_KEYS = new Set([
      'ArrowUp',
      'ArrowDown',
      'PageUp',
      'PageDown',
      'Home',
      'End',
      ' ',
      'Spacebar',
    ]);

    const preventScrollKeys = (e) => {
      if (!SCROLL_KEYS.has(e.key)) return;
      const tag = e.target?.tagName;
      // Allow Space/Enter activation on interactive buttons (e.g., STOP BRIEFING or navbar links)
      if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
        return;
      }
      e.preventDefault();
      triggerLockAlertFlash();
    };

    window.addEventListener('wheel', preventScrollEvent, { passive: false });
    window.addEventListener('touchmove', preventScrollEvent, { passive: false });
    window.addEventListener('keydown', preventScrollKeys, { passive: false });

    return () => {
      if (settleRafId !== null) {
        window.cancelAnimationFrame(settleRafId);
      }
      if (settleFallbackTimer !== null) {
        window.clearTimeout(settleFallbackTimer);
      }
      window.removeEventListener('wheel', preventScrollEvent);
      window.removeEventListener('touchmove', preventScrollEvent);
      window.removeEventListener('keydown', preventScrollKeys);
      setScrollLockFlash(false);
      unlockDocumentScrollImmediate();
    };
  }, [isActive]);

  return useMemo(
    () => ({
      briefingPhase,
      isActive,
      isPlaying,
      scrollLockFlash,
      subtitle,
      toggleBriefing,
      stopBriefing,
      subscribeLevels,
      subscribeVoiceFrame,
    }),
    [
      briefingPhase,
      isActive,
      isPlaying,
      scrollLockFlash,
      stopBriefing,
      subscribeLevels,
      subscribeVoiceFrame,
      subtitle,
      toggleBriefing,
    ]
  );
}

/**
 * Real-Time Multi-Bar Voice Level Chart driven directly via DOM refs at 60fps
 * from the Web Audio API AnalyserNode. Rendered in ONE single location only:
 * right next to the active Play/Stop Voice button.
 */
export function VoiceLevelChart({
  subscribeLevels,
  isPlaying,
  barCount = 11,
  className = '',
}) {
  const barRefs = useRef([]);

  useEffect(() => {
    const resetBars = () => {
      for (let i = 0; i < barCount; i += 1) {
        const el = barRefs.current[i];
        if (el) {
          el.style.transform = 'scaleY(0.18)';
          el.style.opacity = '0.38';
        }
      }
    };

    if (!isPlaying || !subscribeLevels) {
      resetBars();
      return undefined;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      for (let i = 0; i < barCount; i += 1) {
        const el = barRefs.current[i];
        if (el) {
          const staticH = 0.35 + ((i * 3) % 5) * 0.12;
          el.style.transform = `scaleY(${staticH.toFixed(2)})`;
          el.style.opacity = '0.85';
        }
      }
      return undefined;
    }

    const unsubscribe = subscribeLevels((levels) => {
      if (!levels) {
        resetBars();
        return;
      }
      for (let i = 0; i < barCount; i += 1) {
        const el = barRefs.current[i];
        if (!el) continue;
        const sampleIdx = Math.min(
          levels.length - 1,
          Math.floor((i / barCount) * levels.length)
        );
        const val = Math.min(1, Math.max(0.16, levels[sampleIdx] || 0.18));
        el.style.transform = `scaleY(${val.toFixed(3)})`;
        el.style.opacity = (0.45 + val * 0.55).toFixed(2);
      }
    });

    return () => {
      unsubscribe();
      resetBars();
    };
  }, [barCount, isPlaying, subscribeLevels]);

  return (
    <div
      className={`voice-level-chart ${isPlaying ? 'is-live' : ''} ${className}`}
      aria-hidden="true"
    >
      {Array.from({ length: barCount }).map((_, idx) => (
        <span
          key={idx}
          ref={(el) => {
            barRefs.current[idx] = el;
          }}
          className="voice-level-bar"
        />
      ))}
    </div>
  );
}

/**
 * Techie Monospace Word-Highlighted Subtitle Renderer.
 */
export function WordHighlightedCaption({ caption, wordIndex }) {
  if (!caption) return null;
  const words = caption.words || caption.text.split(/\s+/);

  return (
    <p key={caption.id} className="hero-subtitle-mono-text">
      {words.map((word, idx) => {
        let stateClass = 'is-upcoming';
        if (idx < wordIndex) stateClass = 'is-spoken';
        else if (idx === wordIndex) stateClass = 'is-current-word';

        return (
          <span key={`${caption.id}-w-${idx}`} className={`subtitle-word ${stateClass}`}>
            {word}
            {idx < words.length - 1 ? ' ' : ''}
          </span>
        );
      })}
    </p>
  );
}

/**
 * Techie Telemetry Notice shown while Voice Briefing locks page scrolling.
 */
function BriefingScrollLockNotice({ isVisible, isFlashing }) {
  if (!isVisible) return null;

  return (
    <div
      className={`briefing-scroll-lock-hud ${isFlashing ? 'is-alert-flash' : ''}`}
      role="status"
      aria-live="polite"
    >
      <span className="scroll-lock-led" aria-hidden="true" />
      <Lock size={11} className="scroll-lock-icon" aria-hidden="true" />
      <span className="scroll-lock-text">
        <span className="scroll-lock-code">SYS.LOCK //</span> SCROLL IS LOCKED WHILE
        PLAYING VOICE
      </span>
    </div>
  );
}

/**
 * Mobile-Only Voice Briefing Trigger placed immediately beneath the Countdown Timer (`< lg`).
 * Renders the Play/Stop Voice button with the single inline VoiceLevelChart right next to it
 * and zero audio progress bar.
 */
export function MobileBriefingTrigger({ briefing, isCompactViewport = false }) {
  const {
    isActive,
    isPlaying,
    scrollLockFlash,
    toggleBriefing,
    subscribeLevels,
  } = briefing;

  if (!isCompactViewport) return null;

  return (
    <div className={`mobile-briefing-trigger-shell ${isActive ? 'is-playing' : ''}`}>
      <div className="briefing-inline-control-row">
        <button
          type="button"
          className={`briefing-play-btn mobile-briefing-btn ${
            isActive ? 'is-active' : ''
          }`}
          aria-pressed={isActive}
          onClick={toggleBriefing}
        >
          <span className="briefing-btn-icon" aria-hidden="true">
            {isActive ? <Square size={13} fill="currentColor" /> : <Volume2 size={15} />}
          </span>

          <span className="briefing-btn-label">
            {isActive ? 'STOP BRIEFING' : 'PLAY BRIEFING'}
          </span>
        </button>

        <VoiceLevelChart
          subscribeLevels={subscribeLevels}
          isPlaying={isPlaying}
          barCount={11}
          className="is-inline-adjacent"
        />
      </div>

      <BriefingScrollLockNotice
        isVisible={isActive}
        isFlashing={scrollLockFlash}
      />
    </div>
  );
}

/**
 * Desktop Right-Side Hero Robot Voice Briefing Button, Single Inline Voice Level Indicator,
 * and Separate Robot Pose Sequence Bar (`lg+`).
 */
const RobotBriefingControl = forwardRef(function RobotBriefingControl(
  { briefing, onSeekPose, isCompactViewport = false },
  ref
) {
  const {
    isActive,
    isPlaying,
    scrollLockFlash,
    toggleBriefing,
    subscribeLevels,
  } = briefing;

  // Direct DOM refs for 60fps zero-re-render Pose Sequence bar updates
  const poseFillRef = useRef(null);
  const posePctRef = useRef(null);
  const poseFrameTagRef = useRef(null);
  const poseStartLabelRef = useRef(null);
  const poseEndLabelRef = useRef(null);
  const poseNodeRefs = useRef([]);

  const updatePoseVisuals = useCallback((rawSeqT) => {
    const seqT = Math.min(1, Math.max(0, Number(rawSeqT) || 0));
    const pct = Math.round(seqT * 100);
    const frameNum = Math.min(6, Math.max(1, Math.round(seqT * 5) + 1));

    if (poseFillRef.current) {
      poseFillRef.current.style.transform = `scaleX(${seqT.toFixed(4)})`;
    }
    if (posePctRef.current) {
      posePctRef.current.textContent = `${String(pct).padStart(2, '0')}%`;
    }
    if (poseFrameTagRef.current) {
      poseFrameTagRef.current.textContent = `POSE 0${frameNum} / 06`;
    }
    if (poseStartLabelRef.current) {
      poseStartLabelRef.current.classList.toggle('is-current', seqT < 0.5);
    }
    if (poseEndLabelRef.current) {
      poseEndLabelRef.current.classList.toggle('is-current', seqT >= 0.5);
    }

    for (let i = 0; i < 6; i += 1) {
      const node = poseNodeRefs.current[i];
      if (!node) continue;
      const threshold = i / 5;
      node.classList.toggle('is-reached', seqT + 0.01 >= threshold);
      node.classList.toggle('is-active-frame', i + 1 === frameNum);
    }
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      setPoseProgress(seqT) {
        updatePoseVisuals(seqT);
      },
    }),
    [updatePoseVisuals]
  );

  useEffect(() => {
    updatePoseVisuals(0);
  }, [updatePoseVisuals]);

  const handleTrackClick = (e) => {
    if (!onSeekPose) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onSeekPose(ratio);
  };

  return (
    <aside
      className="hero-right-control-dock"
      aria-label="Robot Voice Briefing and Pose Sequence Telemetry"
    >
      {/* 1. Robot Voice Briefing Button + Single Adjacent Live Voice Level Indicator (No Audio Progress Bar) */}
      <div className={`briefing-voice-module ${isActive ? 'is-playing' : ''}`}>
        <div className="briefing-module-eyebrow">
          <span className="briefing-status-led" aria-hidden="true" />
          <span>VOICE BRIEFING // AUDIO.02</span>
        </div>

        <div className="briefing-inline-control-row">
          <button
            type="button"
            className={`briefing-play-btn ${isActive ? 'is-active' : ''}`}
            aria-pressed={isActive}
            onClick={toggleBriefing}
          >
            <span className="briefing-btn-icon" aria-hidden="true">
              {isActive ? <Square size={13} fill="currentColor" /> : <Volume2 size={15} />}
            </span>

            <span className="briefing-btn-label">
              {isActive ? 'STOP BRIEFING' : 'PLAY BRIEFING'}
            </span>
          </button>

          {!isCompactViewport && (
            <VoiceLevelChart
              subscribeLevels={subscribeLevels}
              isPlaying={isPlaying}
              barCount={11}
              className="is-inline-adjacent"
            />
          )}
        </div>

        {!isCompactViewport && (
          <BriefingScrollLockNotice
            isVisible={isActive}
            isFlashing={scrollLockFlash}
          />
        )}
      </div>

      {/* 2. Separate Robot Pose Sequence Animation Bar (0% Searching -> 100% Standing) */}
      <div className="pose-sequence-module">
        <div className="pose-seq-header">
          <span ref={poseFrameTagRef} className="pose-seq-frame-tag">
            POSE 01 / 06
          </span>
          <span ref={posePctRef} className="pose-seq-pct">
            00%
          </span>
        </div>

        <div
          className={`pose-seq-track-hit ${onSeekPose ? 'is-interactive' : ''}`}
          onClick={handleTrackClick}
          role="presentation"
        >
          <div className="pose-seq-rail">
            <div ref={poseFillRef} className="pose-seq-fill" />
          </div>

          <div className="pose-seq-nodes" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <span
                key={idx}
                ref={(el) => {
                  poseNodeRefs.current[idx] = el;
                }}
                className={`pose-seq-node ${idx === 0 ? 'is-reached is-active-frame' : ''}`}
              />
            ))}
          </div>
        </div>

        <div className="pose-seq-endpoints">
          <button
            type="button"
            ref={poseStartLabelRef}
            className="pose-seq-end-btn is-current"
            onClick={() => onSeekPose && onSeekPose(0)}
          >
            SEARCHING POSE
          </button>
          <button
            type="button"
            ref={poseEndLabelRef}
            className="pose-seq-end-btn"
            onClick={() => onSeekPose && onSeekPose(1)}
          >
            STANDING POSE
          </button>
        </div>
      </div>
    </aside>
  );
});

export default RobotBriefingControl;
