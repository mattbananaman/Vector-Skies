'use strict';

// Hardware depth-tested WebGL renderer with procedural surface textures and soft alpha shadows.
const renderDepth = (() => {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, depth: true, antialias: true, preserveDrawingBuffer: true });
  if (!gl) return () => false;

  const shader = (type, source) => {
    const result = gl.createShader(type);
    gl.shaderSource(result, source);
    gl.compileShader(result);
    return gl.getShaderParameter(result, gl.COMPILE_STATUS) ? result : null;
  };

  const vertex = shader(gl.VERTEX_SHADER, `
    attribute vec3 pos;
    attribute vec4 rgba;
    attribute vec2 uv;
    attribute float mat;
    varying vec4 vColor;
    varying vec2 vUv;
    varying float vMat;
    void main() {
      vColor = rgba;
      vUv = uv;
      vMat = mat;
      gl_Position = vec4(pos.xy, pos.z * 1.0004 - 44.0088, pos.z);
    }
  `);

  const fragment = shader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec4 vColor;
    varying vec2 vUv;
    varying float vMat;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    void main() {
      vec3 col = vColor.rgb;
      float alpha = vColor.a;

      if (vMat < 0.5) {
        // 0: Smooth realistic military aerospace satin-matte finish (no blocky pixel noise)
        vec2 p = vUv * vec2(0.085, 0.085);
        vec2 cell = fract(p);
        float panelId = hash(floor(p));
        // Subtle weathered low-vis paint mottling across fuselage & wings
        float weather = noise(vUv * vec2(0.09, 0.09)) * 0.075 + noise(vUv * vec2(0.24, 0.24)) * 0.035;
        col *= 0.94 + panelId * 0.055 + weather - 0.045;
        // Soft curved-skin satin sheen
        float sheen = sin(cell.x * 3.14159) * sin(cell.y * 3.14159) * 0.032;
        col += vec3(sheen);
        // Fine hairline panel seams (subtle, never blocky)
        float seamX = 1.0 - smoothstep(0.0, 0.026, min(cell.x, 1.0 - cell.x));
        float seamY = 1.0 - smoothstep(0.0, 0.026, min(cell.y, 1.0 - cell.y));
        float seam = max(seamX, seamY);
        col *= (1.0 - seam * 0.11);
        // Subtle rear exhaust heat tint near nozzles
        float aftZone = smoothstep(-20.0, -42.0, vUv.y);
        float streak = noise(vec2(vUv.x * 0.25, vUv.y * 0.06));
        float soot = aftZone * smoothstep(0.42, 0.82, streak) * 0.34;
        col = mix(col, col * vec3(0.45, 0.44, 0.43), soot);
      } else if (vMat < 1.5) {
        // 1: Sleek glossy tinted bubble canopy glass with smooth sky-reflection highlight & slim frame bow
        float diag = fract(vUv.x * 0.05 + vUv.y * 0.065);
        float refl = smoothstep(0.32, 0.48, diag) * (1.0 - smoothstep(0.48, 0.64, diag));
        float glints = pow(refl, 2.2) * 0.55;
        float frame = 1.0 - smoothstep(0.0, 0.042, abs(fract(vUv.y * 0.065) - 0.5));
        vec3 glassCol = col * 0.72 + vec3(0.46, 0.60, 0.72) * refl * 0.48 + vec3(0.92, 0.97, 1.0) * glints;
        col = mix(glassCol, vec3(0.11, 0.13, 0.15), frame * 0.88);
        alpha = clamp(0.46 + refl * 0.26 + glints * 0.22 + frame * 0.48, 0.42, 0.94);
      } else if (vMat < 2.5) {
        // 2: Smooth organic multi-scale terrain texture (no pixel speckles)
        float n1 = noise(vUv * 0.015);
        float n2 = noise(vUv * 0.062);
        float n3 = noise(vUv * 0.18);
        col *= 0.89 + n1 * 0.14 + n2 * 0.07 + (n3 - 0.5) * 0.04;
      } else if (vMat < 3.5) {
        // 3: Smooth weathered concrete / tarmac
        float coarse = noise(vUv * 0.07);
        float fine = noise(vUv * 0.28);
        col *= 0.92 + coarse * 0.11 + (fine - 0.5) * 0.05;
      } else if (vMat < 4.5) {
        // 4: Architectural building walls with crisp windows
        vec2 wGrid = fract(vUv * vec2(0.14, 0.18));
        float isWindow = step(0.18, wGrid.x) * step(wGrid.x, 0.82) * step(0.24, wGrid.y) * step(wGrid.y, 0.78);
        float winSeed = hash(floor(vUv * vec2(0.14, 0.18)));
        vec3 winCol = mix(vec3(0.14, 0.19, 0.24), vec3(0.42, 0.50, 0.56), step(0.76, winSeed));
        float masonry = (noise(vUv * 0.32) - 0.5) * 0.06;
        col = mix(col + vec3(masonry), winCol, isWindow * 0.72);
      } else if (vMat < 5.5) {
        // 5: Smooth satin metal / hangar siding
        float rib = sin(vUv.x * 0.95) * 0.045;
        float wear = (noise(vUv * 0.12) - 0.5) * 0.05;
        col *= 1.0 + rib + wear;
      } else if (vMat < 6.5) {
        // 6: Smooth layered foliage & bark
        float leaf = noise(vUv * 0.22);
        float soft = noise(vUv * 0.55);
        col *= 0.86 + leaf * 0.22 + (soft - 0.5) * 0.06;
      } else if (vMat < 7.5) {
        // 7: Smooth flowing water ripples & specular glint
        float wave = sin(vUv.y * 0.18 + noise(vUv * 0.045) * 3.6) * 0.065;
        float glint = pow(max(0.0, noise(vUv * 0.14)), 3.5) * 0.24;
        col += vec3(wave + glint);
      } else if (vMat < 8.5) {
        // 8: Scorched rubble & glowing embers
        float crack = noise(vUv * 0.28);
        float ember = step(0.955, hash(floor(vUv * 0.45)));
        col *= 0.68 + crack * 0.45;
        col = mix(col, vec3(0.95, 0.36, 0.10), ember * 0.85);
      } else {
        // 9: Soft feathered cast shadow
        vec2 c = vUv - vec2(0.5, 0.5);
        float edge = 1.0 - smoothstep(0.28, 0.52, length(c));
        alpha *= (0.45 + edge * 0.55);
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), clamp(alpha, 0.0, 1.0));
    }
  `);

  if (!vertex || !fragment) return () => false;
  const program = gl.createProgram();
  gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => false;

  const aPos = gl.getAttribLocation(program, 'pos');
  const aRgba = gl.getAttribLocation(program, 'rgba');
  const aUv = gl.getAttribLocation(program, 'uv');
  const aMat = gl.getAttribLocation(program, 'mat');
  const buffer = gl.createBuffer();
  const palette = new Map();
  let opaqueBuf = new Float32Array(65536);
  let transBuf = new Float32Array(16384);

  function ensureCap(buf, needed) {
    if (needed <= buf.length) return buf;
    let size = buf.length;
    while (size < needed) size *= 2;
    const next = new Float32Array(size);
    next.set(buf);
    return next;
  }

  function channels(tint) {
    if (!palette.has(tint)) {
      const rgb = tint.startsWith('#')
        ? [1, 3, 5].map(i => parseInt(tint.slice(i, i + 2), 16))
        : tint.match(/\d+/g).slice(0, 3).map(Number);
      palette.set(tint, rgb.map(channel => channel / 255));
    }
    return palette.get(tint);
  }

  return (faces, target) => {
    if (gl.isContextLost() || !target.canvas) return false;
    if (!faces.length) return true;
    const { width, height } = target.canvas;
    let left = width, right = 0, top = height, bottom = 0;
    for (const { points } of faces) for (const p of points) {
      left = Math.min(left, p.x); right = Math.max(right, p.x);
      top = Math.min(top, p.y); bottom = Math.max(bottom, p.y);
    }
    left = Math.max(0, Math.floor(left - 4)); right = Math.min(width, Math.ceil(right + 4));
    top = Math.max(0, Math.floor(top - 4)); bottom = Math.min(height, Math.ceil(bottom + 4));
    const w = right - left, h = bottom - top;
    if (w <= 0 || h <= 0) return true;

    let oLen = 0, tLen = 0;
    for (const face of faces) {
      const rgb = channels(face.color);
      const isShadow = Boolean(face.shadow);
      const mat = isShadow ? 9 : (face.mat ?? 2);
      const isCanopy = !isShadow && mat === 1;
      const shade = face.shade ?? 1;
      const fog = isShadow ? 0 : 1 - (face.alpha ?? 1);
      const alpha = isShadow ? (face.alpha ?? 0.42) : isCanopy ? 0.44 : 1;
      const r = isShadow ? rgb[0] : rgb[0] * shade * (1 - fog) + 0.65 * fog;
      const g = isShadow ? rgb[1] : rgb[1] * shade * (1 - fog) + 0.71 * fog;
      const b = isShadow ? rgb[2] : rgb[2] * shade * (1 - fog) + 0.71 * fog;
      const isTrans = isShadow || isCanopy;
      const pts = face.points;
      const tris = pts.length - 2;
      if (tris <= 0) continue;
      const floatsNeeded = tris * 30;
      if (isTrans) transBuf = ensureCap(transBuf, tLen + floatsNeeded);
      else opaqueBuf = ensureCap(opaqueBuf, oLen + floatsNeeded);
      const dest = isTrans ? transBuf : opaqueBuf;
      let offset = isTrans ? tLen : oLen;
      const bias = face.bias ?? 0;
      const writeVertex = (p, idx) => {
        const depth = Math.max(22.02, p.depth - bias);
        dest[offset++] = ((p.x - left) / w * 2 - 1) * depth;
        dest[offset++] = (1 - (p.y - top) / h * 2) * depth;
        dest[offset++] = depth;
        dest[offset++] = r;
        dest[offset++] = g;
        dest[offset++] = b;
        dest[offset++] = alpha;
        dest[offset++] = p.u ?? (idx === 1 || idx === 2 ? 1 : 0);
        dest[offset++] = p.v ?? (idx >= 2 ? 1 : 0);
        dest[offset++] = mat;
      };
      for (let i = 1; i < pts.length - 1; i++) {
        writeVertex(pts[0], 0); writeVertex(pts[i], i); writeVertex(pts[i + 1], i + 1);
      }
      if (isTrans) tLen = offset; else oLen = offset;
    }

    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const bindLayout = () => {
      gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 40, 0);
      gl.enableVertexAttribArray(aRgba); gl.vertexAttribPointer(aRgba, 4, gl.FLOAT, false, 40, 12);
      gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 40, 28);
      gl.enableVertexAttribArray(aMat); gl.vertexAttribPointer(aMat, 1, gl.FLOAT, false, 40, 36);
    };

    if (oLen) {
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.bufferData(gl.ARRAY_BUFFER, opaqueBuf.subarray(0, oLen), gl.DYNAMIC_DRAW);
      bindLayout();
      gl.drawArrays(gl.TRIANGLES, 0, oLen / 10);
    }

    if (tLen) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bufferData(gl.ARRAY_BUFFER, transBuf.subarray(0, tLen), gl.DYNAMIC_DRAW);
      bindLayout();
      gl.drawArrays(gl.TRIANGLES, 0, tLen / 10);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    target.drawImage(canvas, left, top);
    return true;
  };
})();
