import { useEffect, useRef } from 'react';
import { useGraphicsLevel } from '../context/GraphicsContext.jsx';

/**
 * Pre-builds tiny 28x28 offscreen radial glow sprites once so the main loop
 * blits via `drawImage` with zero per-frame CanvasGradient allocations.
 */
function createGlowSprite(innerColor, midColor, radius = 14) {
  const size = radius * 2;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gCtx = c.getContext('2d');
  if (!gCtx) return c;

  const grad = gCtx.createRadialGradient(radius, radius, 0, radius, radius, radius);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.45, midColor);
  grad.addColorStop(1, 'rgba(8, 8, 8, 0)');
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, size, size);
  return c;
}

/**
 * GPU-Friendly Deep-Obsidian PCB Trace & Micro-Via Ambient Canvas:
 * - Static copper traces & base micro-vias are pre-baked onto an offscreen canvas once on resize.
 * - Signal packets & via flares use pre-rendered glow sprites (zero GC allocations per frame).
 * - Scales cleanly across Graphics Levels (`high` | `balanced` | `lite`) and `prefers-reduced-motion`.
 */
export default function CircuitBackground() {
  const canvasRef = useRef(null);
  const { graphicsLevel } = useGraphicsLevel();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = motionQuery.matches;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    const goldPacketSprite = createGlowSprite(
      'rgba(255, 202, 102, 0.56)',
      'rgba(255, 118, 20, 0.16)',
      12
    );
    const orangePacketSprite = createGlowSprite(
      'rgba(255, 128, 26, 0.52)',
      'rgba(255, 106, 0, 0.15)',
      12
    );
    const viaFlareSprite = createGlowSprite(
      'rgba(255, 184, 72, 0.72)',
      'rgba(255, 116, 20, 0.2)',
      10
    );

    const staticBoardCanvas = document.createElement('canvas');
    const staticCtx = staticBoardCanvas.getContext('2d');

    let animationFrameId = null;
    let pointerMoveScheduled = false;
    let pendingPtrX = -9999;
    let pendingPtrY = -9999;
    let lastDrawTime = 0;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let traces = [];
    let vias = [];
    let pulses = [];

    const pointer = {
      targetX: -9999,
      targetY: -9999,
      x: -9999,
      y: -9999,
      active: false,
      strength: 0,
    };

    const isLite = graphicsLevel === 'lite';
    const isBalanced = graphicsLevel === 'balanced';

    const bakeStaticBoard = () => {
      if (!staticCtx) return;
      staticBoardCanvas.width = Math.max(1, Math.round(width * dpr));
      staticBoardCanvas.height = Math.max(1, Math.round(height * dpr));
      staticCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      staticCtx.clearRect(0, 0, width, height);

      // 1. Base PCB copper traces
      staticCtx.lineCap = 'round';
      staticCtx.lineJoin = 'round';
      staticCtx.lineWidth = 1;
      staticCtx.strokeStyle = 'rgba(255, 146, 52, 0.072)';

      staticCtx.beginPath();
      for (let i = 0; i < traces.length; i += 1) {
        const pts = traces[i].pts;
        staticCtx.moveTo(pts[0].x, pts[0].y);
        for (let k = 1; k < pts.length; k += 1) {
          staticCtx.lineTo(pts[k].x, pts[k].y);
        }
      }
      staticCtx.stroke();

      // 2. Base unlit PCB micro-vias
      for (let i = 0; i < vias.length; i += 1) {
        const via = vias[i];
        const outerR = via.isTerminal ? 3.1 : 2.3;
        staticCtx.fillStyle = '#080808';
        staticCtx.strokeStyle = 'rgba(255, 158, 64, 0.095)';
        staticCtx.lineWidth = 1;
        staticCtx.beginPath();
        staticCtx.arc(via.x, via.y, outerR, 0, Math.PI * 2);
        staticCtx.fill();
        staticCtx.stroke();

        staticCtx.fillStyle = 'rgba(18, 18, 18, 0.9)';
        staticCtx.beginPath();
        staticCtx.arc(via.x, via.y, 0.95, 0, Math.PI * 2);
        staticCtx.fill();
      }
    };

    const buildPCBBoard = () => {
      traces = [];
      vias = [];
      pulses = [];

      const isCompact = width <= 860;
      const pitch = isCompact ? 72 : 58;
      const cols = Math.max(6, Math.ceil(width / pitch));
      const rows = Math.max(6, Math.ceil(height / pitch));

      const baseCount = isCompact
        ? Math.min(11, Math.max(6, Math.floor((width * height) / 76000)))
        : Math.min(22, Math.max(12, Math.floor((width * height) / 58000)));
      const targetTraces = isLite
        ? Math.max(6, Math.round(baseCount * 0.7))
        : isBalanced
          ? Math.max(8, Math.round(baseCount * 0.82))
          : baseCount;

      for (let i = 0; i < targetTraces; i += 1) {
        let gx = 1 + Math.floor(Math.random() * Math.max(2, cols - 2));
        let gy = 1 + Math.floor(Math.random() * Math.max(2, rows - 2));
        const pts = [{ x: gx * pitch, y: gy * pitch }];

        const segCount = isCompact ? 3 + (i % 2) : 3 + Math.floor(Math.random() * 3);
        let dirX = Math.random() > 0.5 ? 1 : -1;
        let dirY = Math.random() > 0.5 ? 1 : -1;

        for (let s = 0; s < segCount; s += 1) {
          const step = 1 + Math.floor(Math.random() * 2);
          if (s % 3 === 0) {
            gx = Math.max(1, Math.min(cols - 1, gx + dirX * step * 2));
          } else if (s % 3 === 1) {
            const nextGx = Math.max(1, Math.min(cols - 1, gx + dirX * step));
            const actualStep = Math.abs(nextGx - gx) || 1;
            gx = nextGx;
            gy = Math.max(1, Math.min(rows - 1, gy + dirY * actualStep));
          } else {
            gy = Math.max(1, Math.min(rows - 1, gy + dirY * step * 2));
            if (Math.random() > 0.65) dirX *= -1;
          }

          const px = gx * pitch;
          const py = gy * pitch;
          const prev = pts[pts.length - 1];
          if (px !== prev.x || py !== prev.y) {
            pts.push({ x: px, y: py });
          }
        }

        if (pts.length < 2) continue;

        let totalLen = 0;
        let minX = pts[0].x;
        let maxX = pts[0].x;
        let minY = pts[0].y;
        let maxY = pts[0].y;
        const segLengths = [];

        for (let k = 0; k < pts.length - 1; k += 1) {
          const dx = pts[k + 1].x - pts[k].x;
          const dy = pts[k + 1].y - pts[k].y;
          const len = Math.hypot(dx, dy);
          segLengths.push(len);
          totalLen += len;
          if (pts[k + 1].x < minX) minX = pts[k + 1].x;
          if (pts[k + 1].x > maxX) maxX = pts[k + 1].x;
          if (pts[k + 1].y < minY) minY = pts[k + 1].y;
          if (pts[k + 1].y > maxY) maxY = pts[k + 1].y;
        }

        if (totalLen < 40) continue;

        const traceViaIndices = [];
        pts.forEach((pt, idx) => {
          if (idx === 0 || idx === pts.length - 1 || idx % 2 === 1) {
            const viaIdx = vias.length;
            vias.push({
              x: pt.x,
              y: pt.y,
              isTerminal: idx === 0 || idx === pts.length - 1,
              flare: 0,
            });
            traceViaIndices.push(viaIdx);
          }
        });

        const traceIndex = traces.length;
        traces.push({
          pts,
          segLengths,
          totalLen,
          minX,
          maxX,
          minY,
          maxY,
          viaIndices: traceViaIndices,
        });

        const pulseModulo = isBalanced ? 3 : 2;
        if (!prefersReducedMotion && !isLite && traceIndex % pulseModulo === 0) {
          pulses.push({
            traceIndex,
            dist: Math.random() * totalLen,
            speed: (0.44 + Math.random() * 0.42) * (isBalanced ? 1.45 : 1),
            isWarmGold: traceIndex % 4 === 0,
          });
        }
      }

      bakeStaticBoard();
    };

    const samplePointAtDistance = (trace, targetDist) => {
      let acc = 0;
      for (let i = 0; i < trace.segLengths.length; i += 1) {
        const segLen = trace.segLengths[i];
        if (targetDist <= acc + segLen || i === trace.segLengths.length - 1) {
          const t =
            segLen > 0 ? Math.max(0, Math.min(1, (targetDist - acc) / segLen)) : 0;
          const p1 = trace.pts[i];
          const p2 = trace.pts[i + 1];
          return {
            x: p1.x + (p2.x - p1.x) * t,
            y: p1.y + (p2.y - p1.y) * t,
          };
        }
        acc += segLen;
      }
      return trace.pts[0];
    };

    const drawFrame = (now = 0) => {
      const shouldAnimate = !prefersReducedMotion && !isLite;

      // Throttle Balanced mode to ~30fps to cut ambient canvas cost in half
      if (shouldAnimate && isBalanced && now - lastDrawTime < 31) {
        animationFrameId = window.requestAnimationFrame(drawFrame);
        return;
      }
      lastDrawTime = now;

      ctx.clearRect(0, 0, width, height);
      if (staticBoardCanvas.width > 0 && staticBoardCanvas.height > 0) {
        ctx.drawImage(staticBoardCanvas, 0, 0, width, height);
      }

      if (!shouldAnimate) {
        animationFrameId = null;
        return;
      }

      if (!isBalanced && pointer.active) {
        pointer.x += (pointer.targetX - pointer.x) * 0.1;
        pointer.y += (pointer.targetY - pointer.y) * 0.1;
        pointer.strength += (1 - pointer.strength) * 0.08;
      } else {
        pointer.strength += (0 - pointer.strength) * 0.06;
      }

      const ptrRadius = 260;
      const hasPointerGlow = !isBalanced && pointer.strength > 0.02;

      if (hasPointerGlow) {
        ctx.save();
        ctx.globalAlpha = 0.12 * pointer.strength;
        ctx.strokeStyle = 'rgba(255, 174, 66, 0.9)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        for (let i = 0; i < traces.length; i += 1) {
          const tr = traces[i];
          if (
            tr.maxX < pointer.x - ptrRadius ||
            tr.minX > pointer.x + ptrRadius ||
            tr.maxY < pointer.y - ptrRadius ||
            tr.minY > pointer.y + ptrRadius
          ) {
            continue;
          }
          const pts = tr.pts;
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let k = 1; k < pts.length; k += 1) {
            ctx.lineTo(pts[k].x, pts[k].y);
          }
        }
        ctx.stroke();
        ctx.restore();
      }

      // Decay active via flares
      for (let v = 0; v < vias.length; v += 1) {
        if (vias[v].flare > 0.01) {
          vias[v].flare *= isBalanced ? 0.88 : 0.93;
        } else {
          vias[v].flare = 0;
        }
      }

      // Advance signal packets using pre-baked sprites (zero gradient allocations!)
      for (let i = 0; i < pulses.length; i += 1) {
        const p = pulses[i];
        const tr = traces[p.traceIndex];
        if (!tr) continue;

        p.dist += p.speed;
        if (p.dist > tr.totalLen) {
          p.dist -= tr.totalLen;
        }

        const head = samplePointAtDistance(tr, p.dist);
        const tail = samplePointAtDistance(tr, Math.max(0, p.dist - 30));

        for (let vi = 0; vi < tr.viaIndices.length; vi += 1) {
          const via = vias[tr.viaIndices[vi]];
          const d = Math.hypot(head.x - via.x, head.y - via.y);
          if (d < 18) {
            via.flare = Math.max(via.flare, 1 - d / 18);
          }
        }

        ctx.strokeStyle = p.isWarmGold
          ? 'rgba(255, 188, 66, 0.28)'
          : 'rgba(255, 114, 18, 0.26)';
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(head.x, head.y);
        ctx.stroke();

        const sprite = p.isWarmGold ? goldPacketSprite : orangePacketSprite;
        ctx.drawImage(sprite, head.x - 12, head.y - 12, 24, 24);

        ctx.fillStyle = 'rgba(255, 238, 212, 0.75)';
        ctx.beginPath();
        ctx.arc(head.x, head.y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw only currently illuminated vias using pre-baked flare sprite
      for (let i = 0; i < vias.length; i += 1) {
        const via = vias[i];
        let ptrBoost = 0;
        if (hasPointerGlow) {
          const pd = Math.hypot(via.x - pointer.x, via.y - pointer.y);
          if (pd < ptrRadius) {
            ptrBoost = (1 - pd / ptrRadius) * 0.22 * pointer.strength;
          }
        }
        const totalGlow = Math.min(0.85, via.flare * 0.65 + ptrBoost);
        if (totalGlow > 0.04) {
          ctx.save();
          ctx.globalAlpha = totalGlow;
          ctx.drawImage(viaFlareSprite, via.x - 10, via.y - 10, 20, 20);
          ctx.restore();
        }
      }

      animationFrameId = window.requestAnimationFrame(drawFrame);
    };

    const resize = () => {
      const maxDpr = isLite ? 1 : isBalanced ? 1.25 : 1.75;
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      width = document.documentElement.clientWidth || window.innerWidth;
      height = document.documentElement.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildPCBBoard();
      if (animationFrameId !== null) {
        window.cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
      drawFrame(performance.now());
    };

    const flushPointer = () => {
      pointerMoveScheduled = false;
      if (!pointer.active) {
        pointer.x = pendingPtrX;
        pointer.y = pendingPtrY;
      }
      pointer.targetX = pendingPtrX;
      pointer.targetY = pendingPtrY;
      pointer.active = true;
    };

    const handlePointerMove = (e) => {
      if (prefersReducedMotion || isLite || isBalanced) return;
      pendingPtrX = e.clientX;
      pendingPtrY = e.clientY;
      if (!pointerMoveScheduled) {
        pointerMoveScheduled = true;
        window.requestAnimationFrame(flushPointer);
      }
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handleMotionChange = (e) => {
      prefersReducedMotion = e.matches;
      if (animationFrameId !== null) {
        window.cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
      buildPCBBoard();
      drawFrame(performance.now());
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave, { passive: true });
    if (motionQuery.addEventListener) {
      motionQuery.addEventListener('change', handleMotionChange);
    }

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
      if (motionQuery.removeEventListener) {
        motionQuery.removeEventListener('change', handleMotionChange);
      }
      if (animationFrameId !== null) {
        window.cancelAnimationFrame(animationFrameId);
      }
    };
  }, [graphicsLevel]);

  return <canvas ref={canvasRef} className="circuit-canvas" aria-hidden="true" />;
}
