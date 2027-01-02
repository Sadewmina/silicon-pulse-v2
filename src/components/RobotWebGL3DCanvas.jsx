import { useEffect, useRef, useState } from 'react';

// 26% overscan margin (13% on each side) so bold 3D head/shoulder rotation never clips canvas edges,
// while at gaze=(0,0) every UV maps to the exact same screen pixel (keeping stomach bottom 0px flush).
const OVERSCAN = 1.26;
const MESH_COLS = 88;
const MESH_ROWS = 112;

const VERTEX_SHADER_SRC = `
  attribute vec2 a_uv;
  attribute vec3 a_relief;    // x = sculptural + pixel Z depth, y = normal.x, z = normal.y

  uniform vec2 u_gaze;        // Cursor gaze in [-1, 1] (x+: cursor right, y+: cursor down)
  uniform float u_overscan;   // 1.26 overscan scale
  uniform float u_time;       // Elapsed seconds for subtle idle servo life
  uniform float u_pass;       // 0.0 = 3D counter-parallax back shadow/rim pass, 1.0 = main 3D armor mesh

  varying vec2 v_uv;
  varying vec3 v_normal;
  varying float v_headMask;
  varying float v_faceMask;

  float radialMask(vec2 uv, vec2 center, vec2 radii, float softness) {
    vec2 d = (uv - center) / radii;
    float r = length(d);
    return 1.0 - smoothstep(1.0 - softness, 1.0, r);
  }

  vec3 rotateY3D(vec3 p, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
  }

  vec3 rotateX3D(vec3 p, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
  }

  vec3 rotateZ3D(vec3 p, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z);
  }

  void main() {
    v_uv = a_uv;

    // Centered model space [-1..1] (X+ right, Y+ up)
    vec2 basePos = vec2((a_uv.x - 0.5) * 2.0, (0.5 - a_uv.y) * 2.0);

    // Ground lock at stomach bottom (v = 0.7622) so waist stays 0.00px flush with viewport bottom
    float bottomGroundLock = smoothstep(0.65, 0.760, a_uv.y);

    // Pass 0: 3D Counter-Parallax Back Rim/Shadow Plane (kept ultra-subtle so body stays steady)
    if (u_pass < 0.5) {
      v_normal = vec3(0.0, 0.0, 1.0);
      v_headMask = 0.0;
      v_faceMask = 0.0;
      vec2 backShift = vec2(-u_gaze.x * 0.012, u_gaze.y * 0.009) * (1.0 - bottomGroundLock);
      vec2 backPos = basePos * vec2(1.012, 1.006) + backShift;
      backPos.y = mix(backPos.y, basePos.y, bottomGroundLock);
      gl_Position = vec4(backPos / u_overscan, 0.0, 1.0);
      return;
    }

    float zRelief = a_relief.x;
    vec3 baseNormal = normalize(vec3(a_relief.y, a_relief.z, 0.64));

    // Articulated skeletal weights:
    // 1. Head & hood ball-joint weight
    float headCore = radialMask(a_uv, vec2(0.500, 0.182), vec2(0.205, 0.165), 0.45);
    float aboveCollar = (1.0 - smoothstep(0.23, 0.345, a_uv.y)) * radialMask(a_uv, vec2(0.50, 0.19), vec2(0.27, 0.22), 0.48);
    float headW = clamp(max(headCore, aboveCollar), 0.0, 1.0);

    // 2. Inner armored face mask & visor (rotates & parallaxes subtly inside the hood)
    float faceW = radialMask(a_uv, vec2(0.5015, 0.204), vec2(0.114, 0.094), 0.46);

    v_headMask = headW;
    v_faceMask = faceW;

    float idleServo = sin(u_time * 1.35) * 0.003;

    // Small, refined head & visor movement toward cursor while keeping torso/body steady
    float headYaw = u_gaze.x * (0.14 + faceW * 0.055);
    float headPitch = u_gaze.y * (0.095 + faceW * 0.038) + idleServo * 0.25;
    float headRoll = -u_gaze.x * 0.018;

    float torsoAtten = 1.0 - bottomGroundLock * 0.92;
    float torsoYaw = u_gaze.x * 0.018 * (1.0 - bottomGroundLock * 0.65);
    float torsoPitch = (u_gaze.y * 0.012 + idleServo * 0.5) * torsoAtten;
    float torsoRoll = 0.0;

    vec3 pos = vec3(basePos, zRelief);

    // 1. Upper-torso 3D rotation around spine pivot (0.0, -0.36, -0.08)
    vec3 spinePivot = vec3(0.0, -0.36, -0.08);
    vec3 torsoLocal = pos - spinePivot;
    torsoLocal = rotateY3D(torsoLocal, torsoYaw);
    torsoLocal = rotateX3D(torsoLocal, torsoPitch);
    torsoLocal = rotateZ3D(torsoLocal, torsoRoll);
    vec3 torsoWorld = torsoLocal + spinePivot;

    // 2. Articulated Head & Hood 3D rotation around neck ball-joint (0.0, 0.40, -0.06)
    vec3 neckPivot = vec3(0.0, 0.40, -0.06);
    vec3 carriedNeck = neckPivot - spinePivot;
    carriedNeck = rotateY3D(carriedNeck, torsoYaw);
    carriedNeck = rotateX3D(carriedNeck, torsoPitch);
    carriedNeck = rotateZ3D(carriedNeck, torsoRoll);
    carriedNeck += spinePivot;

    vec3 headLocal = pos - neckPivot;
    headLocal = rotateY3D(headLocal, headYaw);
    headLocal = rotateX3D(headLocal, headPitch);
    headLocal = rotateZ3D(headLocal, headRoll);
    vec3 headWorld = headLocal + carriedNeck;

    vec3 final3D = mix(torsoWorld, headWorld, headW);

    // Subtle inner-hood parallax so face mask & glowing eyes gently track cursor inside the hood
    final3D.x += u_gaze.x * (headW * 0.010 + faceW * 0.015);
    final3D.y += -u_gaze.y * (headW * 0.007 + faceW * 0.010);

    // Lock stomach bottom Y strictly at viewport bottom
    final3D.y = mix(final3D.y, basePos.y, bottomGroundLock);

    // Strong 3D perspective camera projection (camDist = 1.92 gives unmistakable 3D foreshortening)
    float camDist = 1.92;
    float perspective = camDist / max(0.75, camDist - final3D.z);
    vec2 projected = final3D.xy * perspective;

    // Enforce 0.00px stomach bottom seal after perspective divide
    projected.y = mix(projected.y, basePos.y, bottomGroundLock);

    // Rotate surface normal for real-time 3D directional lighting
    float nYaw = mix(torsoYaw, headYaw, headW);
    float nPitch = mix(torsoPitch, headPitch, headW);
    v_normal = normalize(rotateX3D(rotateY3D(baseNormal, nYaw), nPitch));

    gl_Position = vec4(projected / u_overscan, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_SRC = `
  precision mediump float;

  uniform sampler2D u_tex;
  uniform vec2 u_gaze;
  uniform float u_time;
  uniform float u_pass;

  varying vec2 v_uv;
  varying vec3 v_normal;
  varying float v_headMask;
  varying float v_faceMask;

  void main() {
    // Pass 0: 3D Counter-Parallax Volumetric Shadow & Molten Back-Rim Halo
    if (u_pass < 0.5) {
      vec4 sil = texture2D(u_tex, clamp(v_uv, 0.002, 0.998));
      if (sil.a < 0.02) {
        discard;
      }
      float gazeMag = clamp(length(u_gaze), 0.0, 1.3);
      vec3 backHalo = mix(vec3(0.02, 0.015, 0.01), vec3(0.96, 0.38, 0.04), 0.30 + 0.25 * gazeMag);
      gl_FragColor = vec4(backHalo, sil.a * (0.30 + 0.20 * gazeMag));
      return;
    }

    // Recessed 3D parallax inside chest reactor core (0.4996, 0.4151)
    vec2 coreDelta = (v_uv - vec2(0.4996, 0.4151)) / vec2(0.066, 0.052);
    float inCore = 1.0 - smoothstep(0.35, 1.0, length(coreDelta));

    // Visor eye lens tracking shift (shifts glowing iris pixels toward cursor)
    vec2 leftEyeDist = (v_uv - vec2(0.4557, 0.2033)) / vec2(0.048, 0.030);
    vec2 rightEyeDist = (v_uv - vec2(0.5425, 0.2036)) / vec2(0.048, 0.030);
    float inEyes = clamp(
      (1.0 - smoothstep(0.28, 1.0, length(leftEyeDist))) +
      (1.0 - smoothstep(0.28, 1.0, length(rightEyeDist))),
      0.0,
      1.0
    );

    vec2 sampleUV = v_uv;
    // Recessed reactor core shifts slightly opposite, while eye lenses track WITH cursor
    sampleUV += vec2(u_gaze.x * 0.0075, u_gaze.y * 0.0065) * inCore;
    sampleUV -= vec2(u_gaze.x * 0.0115, u_gaze.y * 0.0080) * inEyes;

    vec4 texColor = texture2D(u_tex, clamp(sampleUV, 0.001, 0.999));
    if (texColor.a < 0.004) {
      discard;
    }

    vec3 rgb = texColor.rgb;

    // Fine per-pixel armor bevel normal from high-res color luminance gradient
    float px = 0.0022;
    vec3 cR = texture2D(u_tex, clamp(sampleUV + vec2(px, 0.0), 0.001, 0.999)).rgb;
    vec3 cL = texture2D(u_tex, clamp(sampleUV - vec2(px, 0.0), 0.001, 0.999)).rgb;
    vec3 cD = texture2D(u_tex, clamp(sampleUV + vec2(0.0, px), 0.001, 0.999)).rgb;
    vec3 cU = texture2D(u_tex, clamp(sampleUV - vec2(0.0, px), 0.001, 0.999)).rgb;
    float lumR = dot(cR, vec3(0.333));
    float lumL = dot(cL, vec3(0.333));
    float lumD = dot(cD, vec3(0.333));
    float lumU = dot(cU, vec3(0.333));

    vec3 detailNormal = normalize(v_normal + vec3((lumL - lumR) * 1.4, (lumD - lumU) * 1.4, 0.0));

    // Detect glowing molten-orange emissive pixels (eyes, reactor, rib vents)
    float orangeEmissive = clamp((rgb.r - rgb.b) * 1.7 - 0.16, 0.0, 1.0) * step(0.38, rgb.r);
    float armorMask = (1.0 - orangeEmissive * 0.88) * texColor.a;

    // Dynamic 3D Cursor Point-Light + Rim-Light + Opposite-Side 3D Self-Shadowing
    vec3 lightDir = normalize(vec3(u_gaze.x * 1.18, -u_gaze.y * 1.08, 0.60));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 halfVec = normalize(lightDir + viewDir);

    float ndotl = dot(detailNormal, lightDir);
    float diffuseLit = max(0.0, ndotl);
    float selfShadow = clamp(-ndotl, 0.0, 1.0);
    float spec = pow(max(0.0001, dot(detailNormal, halfVec)), 17.0);
    float fresnel = pow(max(0.0001, 1.0 - max(0.0, dot(v_normal, viewDir))), 2.3);

    float gazeMag = clamp(length(u_gaze), 0.0, 1.35);

    // Darken the far side turning away from cursor for strong 3D volume & contrast
    rgb *= 1.0 - selfShadow * 0.25 * armorMask * gazeMag;

    // Sweep metallic warm amber-orange specular sheen across armor plates facing cursor
    vec3 specTint = vec3(1.0, 0.62, 0.24);
    vec3 rimTint = vec3(1.0, 0.44, 0.06);
    rgb += specTint * (spec * 0.32 + diffuseLit * 0.09) * armorMask * (0.35 + gazeMag * 0.78);
    rgb += rimTint * fresnel * 0.17 * armorMask * (0.30 + gazeMag * 0.82);

    // Living Cybernetic Optic Pupils inside both visor eyes that track & lock onto cursor!
    vec2 pupilShift = vec2(u_gaze.x * 0.014, u_gaze.y * 0.0085);
    vec2 leftPupilCenter = vec2(0.4557, 0.2033) + pupilShift;
    vec2 rightPupilCenter = vec2(0.5425, 0.2036) + pupilShift;

    float dLeftPupil = length((v_uv - leftPupilCenter) / vec2(0.0145, 0.0098));
    float dRightPupil = length((v_uv - rightPupilCenter) / vec2(0.0145, 0.0098));
    float pupilHotspot =
      (1.0 - smoothstep(0.0, 1.0, dLeftPupil)) +
      (1.0 - smoothstep(0.0, 1.0, dRightPupil));

    // Constrain optic pupils strictly inside the glowing visor slits
    float visorGate = clamp(orangeEmissive * 1.45, 0.0, 1.0) * inEyes;
    float pulse = 0.95 + 0.05 * sin(u_time * 3.4);
    rgb += vec3(1.0, 0.93, 0.75) * pupilHotspot * visorGate * 0.82 * pulse;
    rgb += vec3(1.0, 0.50, 0.10) * orangeEmissive * (inEyes * 0.26 + inCore * 0.15) * (0.5 + 0.5 * gazeMag);

    gl_FragColor = vec4(clamp(rgb, 0.0, 1.0), texColor.a);
  }
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('WebGL shader compile error:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('WebGL program link error:', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

const smoothstepJS = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

const radialMaskJS = (u, v, cu, cv, ru, rv, softness) => {
  const du = (u - cu) / ru;
  const dv = (v - cv) / rv;
  const r = Math.hypot(du, dv);
  return 1 - smoothstepJS(1 - softness, 1, r);
};

function evalAnatomicalZ(u, v, pixelHeightMap, dw, dh) {
  let texD = 0;
  if (pixelHeightMap) {
    const px = Math.min(dw - 1, Math.max(0, Math.round(u * (dw - 1))));
    const py = Math.min(dh - 1, Math.max(0, Math.round(v * (dh - 1))));
    texD = pixelHeightMap[py * dw + px];
  }

  const hoodDome = radialMaskJS(u, v, 0.5, 0.18, 0.165, 0.142, 0.58) * 0.24;
  const facePlate = radialMaskJS(u, v, 0.5015, 0.205, 0.102, 0.084, 0.54) * 0.27;
  const visorBrow = radialMaskJS(u, v, 0.5015, 0.194, 0.098, 0.042, 0.55) * 0.08;
  const chestArmor = radialMaskJS(u, v, 0.5, 0.44, 0.255, 0.265, 0.65) * 0.25;
  const reactorBezel = radialMaskJS(u, v, 0.4996, 0.4151, 0.086, 0.068, 0.48) * 0.11;
  const leftPauldron = radialMaskJS(u, v, 0.245, 0.375, 0.145, 0.125, 0.6) * 0.22;
  const rightPauldron = radialMaskJS(u, v, 0.755, 0.375, 0.145, 0.125, 0.6) * 0.22;
  const leftForearm = radialMaskJS(u, v, 0.17, 0.64, 0.105, 0.23, 0.68) * 0.15;
  const rightForearm = radialMaskJS(u, v, 0.83, 0.64, 0.105, 0.23, 0.68) * 0.15;

  return (
    texD * 0.18 +
    hoodDome +
    facePlate +
    visorBrow +
    chestArmor +
    reactorBezel +
    leftPauldron +
    rightPauldron +
    leftForearm +
    rightForearm
  );
}

/**
 * Extracts a blurred 128x170 luminance height field once on image load and bakes
 * [zRelief, normalX, normalY] directly into the WebGL vertex buffer (zero vertex-texture
 * fetch needed -> 100% universal WebGL 1.0 compatibility across all Windows/Mac/Mobile GPUs).
 */
function computeReliefAttributeBuffer(img, cols = MESH_COLS, rows = MESH_ROWS) {
  const dw = 128;
  const dh = 170;
  let pixelHeightMap = null;

  try {
    const rawC = document.createElement('canvas');
    rawC.width = dw;
    rawC.height = dh;
    const rCtx = rawC.getContext('2d');
    if (rCtx) {
      rCtx.drawImage(img, 0, 0, dw, dh);
      const blurC = document.createElement('canvas');
      blurC.width = dw;
      blurC.height = dh;
      const bCtx = blurC.getContext('2d');
      const targetCtx = bCtx || rCtx;
      if (bCtx) {
        bCtx.filter = 'blur(3.5px)';
        bCtx.drawImage(rawC, 0, 0);
      }
      const rgba = targetCtx.getImageData(0, 0, dw, dh).data;
      pixelHeightMap = new Float32Array(dw * dh);
      for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
        const lum = (rgba[i] * 0.35 + rgba[i + 1] * 0.45 + rgba[i + 2] * 0.2) / 255;
        const alpha = rgba[i + 3] / 255;
        pixelHeightMap[p] = (0.18 + lum * 0.82) * alpha;
      }
    }
  } catch {
    pixelHeightMap = null;
  }

  const vertCount = (cols + 1) * (rows + 1);
  const reliefArray = new Float32Array(vertCount * 3);
  const eps = 0.008;
  let ptr = 0;

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const z = evalAnatomicalZ(u, v, pixelHeightMap, dw, dh);
      const zR = evalAnatomicalZ(Math.min(1, u + eps), v, pixelHeightMap, dw, dh);
      const zU = evalAnatomicalZ(u, Math.max(0, v - eps), pixelHeightMap, dw, dh);
      reliefArray[ptr++] = z;
      reliefArray[ptr++] = (z - zR) * 9.5;
      reliefArray[ptr++] = (z - zU) * 9.5;
    }
  }

  return reliefArray;
}

function buildBaseGrid(cols = MESH_COLS, rows = MESH_ROWS) {
  const uvs = [];
  const indices = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    for (let c = 0; c <= cols; c++) {
      uvs.push(c / cols, v);
    }
  }

  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tl = r * stride + c;
      const tr = tl + 1;
      const bl = (r + 1) * stride + c;
      const br = bl + 1;
      indices.push(tl, bl, tr, tr, bl, br);
    }
  }

  return {
    uvArray: new Float32Array(uvs),
    indexArray: new Uint16Array(indices),
    defaultReliefArray: new Float32Array(((cols + 1) * (rows + 1)) * 3),
  };
}

const clampNum = (v, min, max) => Math.min(max, Math.max(min, v));

export default function RobotWebGL3DCanvas({ src, active = false }) {
  const stageRef = useRef(null);
  const tiltCardRef = useRef(null);
  const canvasRef = useRef(null);
  const eyeGazeGroupRef = useRef(null);
  const headHighlightGroupRef = useRef(null);
  const corePulseGroupRef = useRef(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  const [webglReady, setWebglReady] = useState(false);

  // Smooth 60fps GPU-accelerated CSS 3D perspective(1000px) tilt + eye/head cursor gaze tracking
  // across About & Timeline sections (with idle floating/breathing 3D fallback on touch devices)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

    const mouse = {
      clientX: window.innerWidth * 0.5,
      clientY: window.innerHeight * 0.45,
      hasMoved: false,
    };

    const current = {
      rotX: 0,
      rotY: 0,
      shiftX: 0,
      shiftY: 0,
      eyeX: 0,
      eyeY: 0,
      headX: 0,
      headY: 0,
    };

    let rafId = null;
    const t0 = performance.now();

    const resetTransforms = () => {
      if (tiltCardRef.current) {
        tiltCardRef.current.style.transform =
          'perspective(1000px) translate3d(0px, 0px, 0px) rotateX(0deg) rotateY(0deg)';
      }
      if (eyeGazeGroupRef.current) {
        eyeGazeGroupRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
      }
      if (headHighlightGroupRef.current) {
        headHighlightGroupRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
      }
      if (corePulseGroupRef.current) {
        corePulseGroupRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
      }
    };

    const tick3DGaze = (now) => {
      if (motionQuery.matches) {
        resetTransforms();
        rafId = window.requestAnimationFrame(tick3DGaze);
        return;
      }

      if (activeRef.current && stageRef.current) {
        const elapsed = (now - t0) * 0.001;
        const canHoverTrack = hoverQuery.matches && mouse.hasMoved;

        let targetRotX = 0;
        let targetRotY = 0;
        let targetShiftX = 0;
        let targetShiftY = 0;
        let targetEyeX = 0;
        let targetEyeY = 0;
        let targetHeadX = 0;
        let targetHeadY = 0;

        if (canHoverTrack) {
          const rect = stageRef.current.getBoundingClientRect();
          if (rect.width > 30 && rect.height > 30) {
            const centerX = rect.left + rect.width * 0.5;
            // Anchor vertical gaze/tilt reference around upper chest & visor center
            const centerY = rect.top + rect.height * 0.36;

            const normX = clampNum(
              (mouse.clientX - centerX) / Math.max(240, window.innerWidth * 0.42),
              -1,
              1
            );
            const normY = clampNum(
              (mouse.clientY - centerY) / Math.max(200, window.innerHeight * 0.42),
              -1,
              1
            );

            // Keep body steady (micro ±1deg presence only) while focusing gaze movement on head & eyes
            targetRotY = clampNum(normX * 1.1, -1.1, 1.1);
            targetRotX = clampNum(-normY * 0.8, -0.8, 0.8);
            targetShiftX = 0;
            targetShiftY = 0;

            // Small, precise eye & head gaze shift so only the head & eyes subtly watch the cursor
            targetEyeX = clampNum(normX * 2.8, -2.8, 2.8);
            targetEyeY = clampNum(normY * 2.0, -2.0, 2.0);
            targetHeadX = clampNum(normX * 1.8, -1.8, 1.8);
            targetHeadY = clampNum(normY * 1.3, -1.3, 1.3);
          }
        } else {
          // Touch / mobile / pre-hover fallback: calm, minimal head & eye idle life (steady body)
          targetRotY = Math.sin(elapsed * 0.75) * 0.6;
          targetRotX = Math.cos(elapsed * 0.6) * 0.45;
          targetShiftX = 0;
          targetShiftY = 0;
          targetEyeX = Math.sin(elapsed * 0.75 + 0.25) * 1.4;
          targetEyeY = Math.cos(elapsed * 0.6) * 0.9;
          targetHeadX = Math.sin(elapsed * 0.75) * 1.0;
          targetHeadY = Math.cos(elapsed * 0.6) * 0.7;
        }

        // Smooth weighty mechanical lerp
        const lerp = 0.09;
        current.rotX += (targetRotX - current.rotX) * lerp;
        current.rotY += (targetRotY - current.rotY) * lerp;
        current.shiftX += (targetShiftX - current.shiftX) * lerp;
        current.shiftY += (targetShiftY - current.shiftY) * lerp;
        current.eyeX += (targetEyeX - current.eyeX) * 0.12;
        current.eyeY += (targetEyeY - current.eyeY) * 0.12;
        current.headX += (targetHeadX - current.headX) * 0.1;
        current.headY += (targetHeadY - current.headY) * 0.1;

        if (tiltCardRef.current) {
          tiltCardRef.current.style.transform = `perspective(1000px) translate3d(0px, 0px, 0px) rotateX(${current.rotX.toFixed(
            3
          )}deg) rotateY(${current.rotY.toFixed(3)}deg)`;
        }

        if (eyeGazeGroupRef.current) {
          eyeGazeGroupRef.current.style.transform = `translate3d(${current.eyeX.toFixed(
            2
          )}px, ${current.eyeY.toFixed(2)}px, 0)`;
        }

        if (headHighlightGroupRef.current) {
          headHighlightGroupRef.current.style.transform = `translate3d(${current.headX.toFixed(
            2
          )}px, ${current.headY.toFixed(2)}px, 0)`;
        }

        if (corePulseGroupRef.current) {
          corePulseGroupRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
        }
      }

      rafId = window.requestAnimationFrame(tick3DGaze);
    };

    const handleMouseMove = (e) => {
      mouse.clientX = e.clientX;
      mouse.clientY = e.clientY;
      mouse.hasMoved = true;
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    rafId = window.requestAnimationFrame(tick3DGaze);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const gl =
      canvas.getContext('webgl', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: false,
      }) ||
      canvas.getContext('experimental-webgl', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: false,
      });

    if (!gl) {
      setWebglReady(false);
      return undefined;
    }

    const program = createProgram(gl, VERTEX_SHADER_SRC, FRAGMENT_SHADER_SRC);
    if (!program) {
      setWebglReady(false);
      return undefined;
    }

    const { uvArray, indexArray, defaultReliefArray } = buildBaseGrid(MESH_COLS, MESH_ROWS);

    const uvBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, uvArray, gl.STATIC_DRAW);

    const reliefBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, reliefBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, defaultReliefArray, gl.STATIC_DRAW);

    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indexArray, gl.STATIC_DRAW);

    const aUvLoc = gl.getAttribLocation(program, 'a_uv');
    const aReliefLoc = gl.getAttribLocation(program, 'a_relief');
    const uGazeLoc = gl.getUniformLocation(program, 'u_gaze');
    const uOverscanLoc = gl.getUniformLocation(program, 'u_overscan');
    const uTimeLoc = gl.getUniformLocation(program, 'u_time');
    const uPassLoc = gl.getUniformLocation(program, 'u_pass');
    const uTexLoc = gl.getUniformLocation(program, 'u_tex');

    const colorTexture = gl.createTexture();
    let textureLoaded = false;
    let disposed = false;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      if (disposed) return;

      gl.bindTexture(gl.TEXTURE_2D, colorTexture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

      const bakedRelief = computeReliefAttributeBuffer(img, MESH_COLS, MESH_ROWS);
      gl.bindBuffer(gl.ARRAY_BUFFER, reliefBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, bakedRelief, gl.STATIC_DRAW);

      textureLoaded = true;
      setWebglReady(true);
    };
    img.src = src;

    const pointer = {
      clientX: window.innerWidth * 0.45,
      clientY: window.innerHeight * 0.45,
      hasInteracted: false,
      gazeX: 0,
      gazeY: 0,
    };

    const syncCanvasResolution = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const dispW = Math.max(360, Math.round((canvas.clientWidth || 600) * dpr));
      const dispH = Math.max(480, Math.round((canvas.clientHeight || 800) * dpr));
      if (canvas.width !== dispW || canvas.height !== dispH) {
        canvas.width = dispW;
        canvas.height = dispH;
      }
    };

    let rafId = null;
    const startTime = performance.now();

    const renderLoop = (now) => {
      if (disposed) return;

      if (textureLoaded && activeRef.current) {
        syncCanvasResolution();

        let targetGazeX = 0;
        let targetGazeY = 0;

        const rect = canvas.getBoundingClientRect();
        if (rect.width > 40 && rect.height > 40) {
          const padX = rect.width * ((1 - 1 / OVERSCAN) * 0.5);
          const padY = rect.height * ((1 - 1 / OVERSCAN) * 0.5);
          const innerW = rect.width / OVERSCAN;
          const innerH = rect.height / OVERSCAN;

          // Robot's live visor eye center on screen (automatically follows Right dock in About & Left dock in Timeline)
          const headScreenX = rect.left + padX + innerW * 0.5015;
          const headScreenY = rect.top + padY + innerH * 0.2035;

          const elapsedSec = (now - startTime) * 0.001;
          const idleScreenX =
            headScreenX + Math.sin(elapsedSec * 0.75) * window.innerWidth * 0.05;
          const idleScreenY =
            headScreenY + Math.cos(elapsedSec * 0.6) * window.innerHeight * 0.04;

          const refX = pointer.hasInteracted ? pointer.clientX : idleScreenX;
          const refY = pointer.hasInteracted ? pointer.clientY : idleScreenY;

          const normDx = (refX - headScreenX) / Math.max(260, window.innerWidth * 0.42);
          const normDy = (refY - headScreenY) / Math.max(220, window.innerHeight * 0.4);

          targetGazeX = Math.tanh(normDx * 1.15);
          targetGazeY = Math.tanh(normDy * 1.15);
        }

        pointer.gazeX += (targetGazeX - pointer.gazeX) * 0.14;
        pointer.gazeY += (targetGazeY - pointer.gazeY) * 0.14;

        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        gl.useProgram(program);

        gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
        gl.enableVertexAttribArray(aUvLoc);
        gl.vertexAttribPointer(aUvLoc, 2, gl.FLOAT, false, 0, 0);

        if (aReliefLoc >= 0) {
          gl.bindBuffer(gl.ARRAY_BUFFER, reliefBuffer);
          gl.enableVertexAttribArray(aReliefLoc);
          gl.vertexAttribPointer(aReliefLoc, 3, gl.FLOAT, false, 0, 0);
        }

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, colorTexture);
        gl.uniform1i(uTexLoc, 0);

        const elapsed = motionQuery.matches ? 0 : (now - startTime) * 0.001;
        gl.uniform2f(uGazeLoc, pointer.gazeX, pointer.gazeY);
        gl.uniform1f(uOverscanLoc, OVERSCAN);
        gl.uniform1f(uTimeLoc, elapsed);

        // Pass 0: 3D counter-parallax volumetric shadow & molten rim silhouette behind robot
        gl.uniform1f(uPassLoc, 0.0);
        gl.drawElements(gl.TRIANGLES, indexArray.length, gl.UNSIGNED_SHORT, 0);

        // Pass 1: Main 3D articulated perspective robot mesh with cursor-looking visor & armor lighting
        gl.uniform1f(uPassLoc, 1.0);
        gl.drawElements(gl.TRIANGLES, indexArray.length, gl.UNSIGNED_SHORT, 0);
      }

      rafId = window.requestAnimationFrame(renderLoop);
    };

    const updateCursor = (e) => {
      if (typeof e.clientX === 'number' && typeof e.clientY === 'number') {
        pointer.clientX = e.clientX;
        pointer.clientY = e.clientY;
        pointer.hasInteracted = true;
      }
    };

    window.addEventListener('pointermove', updateCursor, { passive: true });
    window.addEventListener('mousemove', updateCursor, { passive: true });
    window.addEventListener('wheel', updateCursor, { passive: true });

    rafId = window.requestAnimationFrame(renderLoop);

    return () => {
      disposed = true;
      window.removeEventListener('pointermove', updateCursor);
      window.removeEventListener('mousemove', updateCursor);
      window.removeEventListener('wheel', updateCursor);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      gl.deleteTexture(colorTexture);
      gl.deleteBuffer(uvBuffer);
      gl.deleteBuffer(reliefBuffer);
      gl.deleteBuffer(indexBuffer);
      gl.deleteProgram(program);
    };
  }, [src]);

  return (
    <div ref={stageRef} className="robot-webgl-stage transform-gpu">
      <div ref={tiltCardRef} className="robot-3d-tilt-card transform-gpu">
        <canvas
          ref={canvasRef}
          className="robot-webgl-canvas"
          style={{ opacity: webglReady ? 1 : 0 }}
          aria-hidden="true"
        />

        <img
          src={src}
          alt="Silicon Pulse robot mascot upper body close-up with glowing orange chest reactor"
          width="864"
          height="1152"
          decoding="async"
          className="robot-webgl-fallback-img"
          style={{ opacity: webglReady ? 0 : 1 }}
        />

        {/* Cursor Gaze Tracking Eye & Head/Reactor Highlight Overlay (±4px to ±8px clamped) */}
        <svg
          viewBox="0 0 864 1152"
          className="robot-gaze-overlay-svg"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="aboutGazeEyeHalo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffdf9a" stopOpacity="0.95" />
              <stop offset="42%" stopColor="#ff8e1c" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#ff5500" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="aboutGazePupil" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="55%" stopColor="#ffc24b" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#ff6a00" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="aboutHeadRimGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffaa38" stopOpacity="0.28" />
              <stop offset="55%" stopColor="#ff6a00" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#ff4800" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="aboutCoreGazeGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff3d1" stopOpacity="0.65" />
              <stop offset="48%" stopColor="#ff9422" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#ff5500" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle Head/Hood Directional Specular Highlight Layer */}
          <g
            ref={headHighlightGroupRef}
            className="robot-gaze-head-highlight transform-gpu"
            style={{ mixBlendMode: 'screen' }}
          >
            <ellipse
              cx="433"
              cy="222"
              rx="116"
              ry="94"
              fill="url(#aboutHeadRimGlow)"
            />
          </g>

          {/* Subtle Chest Arc Reactor Parallax Glow */}
          <g
            ref={corePulseGroupRef}
            className="robot-gaze-core-highlight transform-gpu"
            style={{ mixBlendMode: 'screen' }}
          >
            <circle
              cx="431.7"
              cy="490.2"
              r="46"
              fill="url(#aboutCoreGazeGlow)"
            />
          </g>

          {/* Cursor-Watching Glowing Eyes & Tracking Optic Irises */}
          <g
            ref={eyeGazeGroupRef}
            className="robot-gaze-eyes-layer transform-gpu"
            style={{ mixBlendMode: 'screen' }}
          >
            {/* Left Visor Eye (397, 234.5, +19.4 deg) */}
            <g transform="translate(397 234.5) rotate(19.4)">
              <ellipse cx="0" cy="0" rx="22" ry="10.5" fill="url(#aboutGazeEyeHalo)" />
              <ellipse cx="0" cy="0" rx="11.5" ry="4.4" fill="url(#aboutGazePupil)" />
            </g>

            {/* Right Visor Eye (469, 234.5, -21.0 deg) */}
            <g transform="translate(469 234.5) rotate(-21.0)">
              <ellipse cx="0" cy="0" rx="22" ry="10.5" fill="url(#aboutGazeEyeHalo)" />
              <ellipse cx="0" cy="0" rx="11.5" ry="4.4" fill="url(#aboutGazePupil)" />
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
}
