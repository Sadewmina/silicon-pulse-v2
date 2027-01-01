import { useEffect, useRef } from 'react';

/**
 * Lightweight Deep-Obsidian PCB Trace & Micro-Via Ambient Canvas:
 * - Orthogonal (0/90 deg) and 45-degree chamfered copper traces + drilled micro-vias
 *   at subtle 6-9% base opacity so typography and centerpiece remain dominant.
 * - Slow molten-amber signal packets travel along select traces and briefly illuminate
 *   vias/nodes as they pass, masked softly into the obsidian edges via a radial vignette.
 * - GPU-friendly pointer-reactive ambient glow brightens nearby traces/vias within a wide
 *   soft amber radius without layout thrashing.
 * - Automatically reduces trace density on mobile viewports and pauses all pulse/pointer
 *   animations when prefers-reduced-motion: reduce is active.
 */
export default function CircuitBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = motionQuery.matches;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let animationFrameId = null;
    let width = 0;
    let height = 0;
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

    const buildPCBBoard = () => {
      traces = [];
      vias = [];
      pulses = [];

      const isCompact = width <= 860;
      const pitch = isCompact ? 68 : 56;
      const cols = Math.max(6, Math.ceil(width / pitch));
      const rows = Math.max(6, Math.ceil(height / pitch));
      // Lower trace density on mobile for clean legibility and minimal fill cost
      const targetTraces = isCompact
        ? Math.min(12, Math.max(7, Math.floor((width * height) / 72000)))
        : Math.min(26, Math.max(14, Math.floor((width * height) / 54000)));

      // Deterministic-feeling clean orthogonal + 45-degree chamfered PCB routing
      for (let i = 0; i < targetTraces; i++) {
        let gx = 1 + Math.floor(Math.random() * Math.max(2, cols - 2));
        let gy = 1 + Math.floor(Math.random() * Math.max(2, rows - 2));
        const pts = [{ x: gx * pitch, y: gy * pitch }];

        const segCount = isCompact ? 3 + (i % 2) : 3 + Math.floor(Math.random() * 4);
        let dirX = Math.random() > 0.5 ? 1 : -1;
        let dirY = Math.random() > 0.5 ? 1 : -1;

        for (let s = 0; s < segCount; s++) {
          const step = 1 + Math.floor(Math.random() * 2);
          if (s % 3 === 0) {
            // Horizontal orthogonal run
            gx = Math.max(1, Math.min(cols - 1, gx + dirX * step * 2));
          } else if (s % 3 === 1) {
            // True 45-degree PCB chamfered diagonal run (equal dx and dy)
            const diag = step;
            const nextGx = Math.max(1, Math.min(cols - 1, gx + dirX * diag));
            const actualStep = Math.abs(nextGx - gx) || 1;
            gx = nextGx;
            gy = Math.max(1, Math.min(rows - 1, gy + dirY * actualStep));
          } else {
            // Vertical orthogonal run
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

        // Precompute segment lengths and bounding box for fast O(1) culling & pulse interpolation
        let totalLen = 0;
        let minX = pts[0].x;
        let maxX = pts[0].x;
        let minY = pts[0].y;
        let maxY = pts[0].y;
        const segLengths = [];

        for (let k = 0; k < pts.length - 1; k++) {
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
          // Place micro-vias at trace terminals and select 45-degree chamfer joints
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

        // Select ~45% of traces to carry slow, serene molten-amber current packets
        if (!prefersReducedMotion && traceIndex % 2 === 0) {
          pulses.push({
            traceIndex,
            dist: Math.random() * totalLen,
            speed: 0.42 + Math.random() * 0.48, // Slow, museum-grade ambient cadence
            isWarmGold: traceIndex % 4 === 0,
          });
        }
      }
    };

    const samplePointAtDistance = (trace, targetDist) => {
      let acc = 0;
      for (let i = 0; i < trace.segLengths.length; i++) {
        const segLen = trace.segLengths[i];
        if (targetDist <= acc + segLen || i === trace.segLengths.length - 1) {
          const t = segLen > 0 ? Math.max(0, Math.min(1, (targetDist - acc) / segLen)) : 0;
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

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);

      // Smooth pointer interpolation
      if (!prefersReducedMotion && pointer.active) {
        pointer.x += (pointer.targetX - pointer.x) * 0.08;
        pointer.y += (pointer.targetY - pointer.y) * 0.08;
        pointer.strength += (1 - pointer.strength) * 0.06;
      } else {
        pointer.strength += (0 - pointer.strength) * 0.05;
      }

      const ptrRadius = 290;
      const hasPointerGlow = pointer.strength > 0.015;

      // 1. Base PCB copper traces (strictly 6.5-8.5% opacity)
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 146, 52, 0.072)';

      ctx.beginPath();
      for (let i = 0; i < traces.length; i++) {
        const pts = traces[i].pts;
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let k = 1; k < pts.length; k++) {
          ctx.lineTo(pts[k].x, pts[k].y);
        }
      }
      ctx.stroke();

      // 2. Subtle pointer-reactive trace brightening within soft amber radius
      if (hasPointerGlow) {
        const glowGrad = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          0,
          pointer.x,
          pointer.y,
          ptrRadius
        );
        const alphaPeak = (0.16 * pointer.strength).toFixed(3);
        const alphaMid = (0.07 * pointer.strength).toFixed(3);
        glowGrad.addColorStop(0, `rgba(255, 174, 66, ${alphaPeak})`);
        glowGrad.addColorStop(0.5, `rgba(255, 112, 16, ${alphaMid})`);
        glowGrad.addColorStop(1, 'rgba(255, 106, 0, 0)');

        ctx.strokeStyle = glowGrad;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < traces.length; i++) {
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
          for (let k = 1; k < pts.length; k++) {
            ctx.lineTo(pts[k].x, pts[k].y);
          }
        }
        ctx.stroke();
      }

      // Decay via illumination flares
      for (let v = 0; v < vias.length; v++) {
        if (vias[v].flare > 0.005) {
          vias[v].flare *= 0.93;
        } else {
          vias[v].flare = 0;
        }
      }

      // 3. Advance slow molten-amber signal packets & trigger micro-via flares on pass
      if (!prefersReducedMotion) {
        for (let i = 0; i < pulses.length; i++) {
          const p = pulses[i];
          const tr = traces[p.traceIndex];
          if (!tr) continue;

          p.dist += p.speed;
          if (p.dist > tr.totalLen) {
            p.dist -= tr.totalLen;
          }

          const head = samplePointAtDistance(tr, p.dist);
          const tail = samplePointAtDistance(tr, Math.max(0, p.dist - 36));

          // Trigger soft via illumination when packet passes within 18px of a trace via
          for (let vi = 0; vi < tr.viaIndices.length; vi++) {
            const via = vias[tr.viaIndices[vi]];
            const d = Math.hypot(head.x - via.x, head.y - via.y);
            if (d < 18) {
              via.flare = Math.max(via.flare, 1 - d / 18);
            }
          }

          // Trailing current filament
          const tailGrad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
          tailGrad.addColorStop(0, 'rgba(255, 106, 0, 0)');
          tailGrad.addColorStop(
            1,
            p.isWarmGold ? 'rgba(255, 188, 66, 0.34)' : 'rgba(255, 114, 18, 0.32)'
          );
          ctx.strokeStyle = tailGrad;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(tail.x, tail.y);
          ctx.lineTo(head.x, head.y);
          ctx.stroke();

          // Soft packet halo
          const halo = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 11);
          halo.addColorStop(
            0,
            p.isWarmGold ? 'rgba(255, 198, 92, 0.48)' : 'rgba(255, 118, 20, 0.45)'
          );
          halo.addColorStop(0.45, 'rgba(255, 106, 0, 0.14)');
          halo.addColorStop(1, 'rgba(8, 8, 8, 0)');

          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(head.x, head.y, 11, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = 'rgba(255, 238, 212, 0.72)';
          ctx.beginPath();
          ctx.arc(head.x, head.y, 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Render PCB micro-vias (annular copper ring + obsidian drill hole + transient flare)
      for (let i = 0; i < vias.length; i++) {
        const via = vias[i];
        let ptrBoost = 0;
        if (hasPointerGlow) {
          const pd = Math.hypot(via.x - pointer.x, via.y - pointer.y);
          if (pd < ptrRadius) {
            ptrBoost = (1 - pd / ptrRadius) * 0.24 * pointer.strength;
          }
        }

        const totalGlow = Math.min(0.75, via.flare * 0.55 + ptrBoost);
        const outerR = via.isTerminal ? 3.1 : 2.3;

        if (totalGlow > 0.04) {
          const vHalo = ctx.createRadialGradient(via.x, via.y, 0, via.x, via.y, 9);
          vHalo.addColorStop(0, `rgba(255, 178, 62, ${(totalGlow * 0.65).toFixed(3)})`);
          vHalo.addColorStop(1, 'rgba(8, 8, 8, 0)');
          ctx.fillStyle = vHalo;
          ctx.beginPath();
          ctx.arc(via.x, via.y, 9, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#080808';
        ctx.strokeStyle = `rgba(255, 158, 64, ${(0.09 + totalGlow * 0.52).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(via.x, via.y, outerR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Micro-via inner drill core
        ctx.fillStyle =
          totalGlow > 0.12
            ? `rgba(255, 206, 128, ${(totalGlow * 0.7).toFixed(3)})`
            : 'rgba(18, 18, 18, 0.9)';
        ctx.beginPath();
        ctx.arc(via.x, via.y, 0.95, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReducedMotion) {
        animationFrameId = window.requestAnimationFrame(drawFrame);
      } else {
        animationFrameId = null;
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = document.documentElement.clientWidth || window.innerWidth;
      height = document.documentElement.clientHeight || window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildPCBBoard();
      drawFrame();
    };

    const handlePointerMove = (e) => {
      if (prefersReducedMotion) return;
      if (!pointer.active) {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
      }
      pointer.targetX = e.clientX;
      pointer.targetY = e.clientY;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handleMotionChange = (e) => {
      prefersReducedMotion = e.matches;
      if (prefersReducedMotion && animationFrameId !== null) {
        window.cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
      buildPCBBoard();
      drawFrame();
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
  }, []);

  return <canvas ref={canvasRef} className="circuit-canvas" aria-hidden="true" />;
}
