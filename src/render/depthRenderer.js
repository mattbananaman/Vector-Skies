'use strict';

// Single Responsibility: Hardware depth-tested WebGL renderer with smooth aerospace weathering shaders.
(function (root) {
  const VS = (root.VectorSkies = root.VectorSkies || {});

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
      attribute float ao;
      varying vec4 vColor;
      varying vec2 vUv;
      varying float vMat;
      varying float vAo;
      varying float vDepth;
      void main() {
        vColor = rgba;
        vUv = uv;
        vMat = mat;
        vAo = ao;
        vDepth = pos.z;
        gl_Position = vec4(pos.xy, pos.z * 1.0004 - 44.0088, pos.z);
      }
    `);

    const fragment = shader(gl.FRAGMENT_SHADER, `
      precision mediump float;
      uniform float uTime;
      uniform float uGrime;
      uniform vec2 uFinish;
      varying vec4 vColor;
      varying vec2 vUv;
      varying float vMat;
      varying float vAo;
      varying float vDepth;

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

      // Ridged multi-octave hydraulic erosion noise for carved mountain gullies & rock strata
      float erosionFbm(vec2 p) {
        float sum = 0.0, amp = 0.55, freq = 1.0;
        for (int i = 0; i < 4; i++) {
          float n = noise(p * freq);
          float ridge = 1.0 - abs(n * 2.0 - 1.0);
          sum += ridge * ridge * amp;
          p = mat2(0.8, 0.6, -0.6, 0.8) * p;
          freq *= 2.08;
          amp *= 0.48;
        }
        return sum;
      }

      void main() {
        vec3 col = vColor.rgb;
        float alpha = vColor.a;

        if (vMat < 0.5) {
          // 0: PBR Aerospace painted metal/composite finish (Fresnel + GGX-like specular + seams, rivets, weathering)
          vec2 p = vUv * vec2(0.088, 0.088);
          vec2 cell = fract(p);
          float panelId = hash(floor(p));
          float nBroad = noise(vUv * vec2(0.055, 0.055));
          float nMid = noise(vUv * vec2(0.14, 0.14));
          float nFine = noise(vUv * vec2(0.32, 0.32));
          float roughness = clamp(0.36 + nMid * 0.28 + nFine * 0.14, 0.22, 0.88);
          col *= 0.92 + panelId * 0.065 + nBroad * 0.07 + nMid * 0.04 - 0.055;
          float specWave = sin(vUv.x * 0.045 + vUv.y * 0.032 + nBroad * 1.4) * 0.5 + 0.5;
          float pbrSpec = pow(specWave, mix(18.0, 5.0, roughness)) * (1.0 - roughness) * 0.22;
          float fresnel = pow(clamp(1.0 - vAo * 0.65, 0.0, 1.0), 2.4) * (1.0 - roughness * 0.55) * 0.18;
          col += vec3(0.96, 0.94, 0.88) * pbrSpec + vec3(0.58, 0.74, 0.92) * fresnel;
          float sheen = sin(cell.x * 3.14159) * sin(cell.y * 3.14159) * 0.032;
          col += vec3(sheen);
          float distX = min(cell.x, 1.0 - cell.x);
          float distY = min(cell.y, 1.0 - cell.y);
          float seam = max(1.0 - smoothstep(0.0, 0.028, distX), 1.0 - smoothstep(0.0, 0.028, distY));
          float seamHalo = max(1.0 - smoothstep(0.0, 0.095, distX), 1.0 - smoothstep(0.0, 0.095, distY));
          float rivetLine = max(
            (1.0 - smoothstep(0.025, 0.055, abs(distX - 0.05))) * smoothstep(0.55, 0.9, sin(cell.y * 44.0) * 0.5 + 0.5),
            (1.0 - smoothstep(0.025, 0.055, abs(distY - 0.05))) * smoothstep(0.55, 0.9, sin(cell.x * 44.0) * 0.5 + 0.5)
          );
          col *= (1.0 - seam * 0.17 - seamHalo * 0.065 - rivetLine * 0.055);
          float airflowStreak = noise(vec2(vUv.x * 0.34, vUv.y * 0.045));
          float grimeBand = smoothstep(0.52, 0.86, airflowStreak) * (0.45 + 0.55 * nFine);
          float seamDirt = max(1.0 - smoothstep(0.0, 0.12, distX), 1.0 - smoothstep(0.0, 0.12, distY)) * (0.35 + 0.65 * nMid);
          vec3 grimeTint = vec3(0.24, 0.22, 0.19);
          col = mix(col, col * grimeTint + grimeTint * 0.14, clamp(grimeBand * 0.16 + seamDirt * 0.14, 0.0, 0.28));
          float dustMask = smoothstep(0.54, 0.88, noise(vUv * vec2(0.075, 0.095) + vec2(4.2, 1.7))) * (0.5 + 0.5 * nFine);
          col = mix(col, mix(col, vec3(0.62, 0.58, 0.50), 0.38), dustMask * 0.17);
          if (uGrime > 0.0) {
            float soot = smoothstep(0.32, 0.78, airflowStreak * 0.65 + nMid * 0.35);
            float buildup = clamp(soot * 0.80 + seamDirt * 0.42 + grimeBand * 0.38, 0.0, 0.92);
            col = mix(col, vec3(0.095, 0.082, 0.068), buildup * uGrime);
            col = mix(col, vec3(0.40, 0.30, 0.19), dustMask * uGrime * 0.65);
          }
          float chipNoise = noise(vUv * vec2(0.42, 0.42));
          float leadingWear = smoothstep(14.0, 34.0, vUv.y) * smoothstep(0.68, 0.88, chipNoise) * 0.20;
          col = mix(col, vec3(0.80, 0.83, 0.86), leadingWear);
          float aftZone = smoothstep(-16.0, -42.0, vUv.y);
          float streak = noise(vec2(vUv.x * 0.28, vUv.y * 0.055));
          float soot = aftZone * smoothstep(0.36, 0.80, streak) * 0.44;
          col = mix(col, col * vec3(0.34, 0.33, 0.32), soot);
          if (uFinish.x > 0.0) {
            float dirt = clamp(0.12 + dustMask * 0.72 + seamDirt * 0.32 + grimeBand * 0.42, 0.0, 0.9);
            col = mix(col, vec3(0.54, 0.40, 0.26) * (0.66 + nFine * 0.58), dirt * uFinish.x);
          }
          if (uFinish.y > 0.0) {
            float wet = uFinish.y;
            col += wet * vec3(0.70, 0.87, 1.0) * (0.045 + 0.28 * pow(specWave, 12.0));
            // Beads use aircraft coordinates so they stay attached as the plane rolls.
            vec2 grid = vUv * vec2(0.43, 0.35);
            vec2 id = floor(grid);
            vec2 drop = fract(grid) - 0.3 - 0.4 * vec2(hash(id), hash(id + 4.0));
            float radius = 0.065 + 0.10 * hash(id + 7.0);
            vec2 q = drop / radius;
            float bead = (1.0 - smoothstep(0.74, 1.0, length(q))) * smoothstep(0.0, 0.18, wet - hash(id + 12.0));
            float gleam = 1.0 - smoothstep(0.08, 0.55, length(q - vec2(-0.28, 0.32)));
            col = mix(col, col * 0.60 + vec3(0.18, 0.28, 0.35) + gleam * 0.68, bead);
          }
        } else if (vMat < 1.5) {
          // 1: PBR Polycarbonate Canopy Glass with Fresnel sky reflection & crisp sun specular
          float diag = fract(vUv.x * 0.05 + vUv.y * 0.065);
          float refl = smoothstep(0.30, 0.48, diag) * (1.0 - smoothstep(0.48, 0.66, diag));
          float glints = pow(refl, 2.8) * 0.68;
          float fres = 0.08 + 0.52 * pow(1.0 - clamp(vAo, 0.0, 1.0), 2.0);
          float frame = 1.0 - smoothstep(0.0, 0.042, abs(fract(vUv.y * 0.065) - 0.5));
          vec3 skyRefl = mix(vec3(0.54, 0.72, 0.88), vec3(0.95, 0.92, 0.82), refl);
          vec3 glassCol = col * 0.64 + skyRefl * (refl * 0.44 + fres * 0.42) + vec3(1.0, 0.99, 0.95) * glints;
          col = mix(glassCol, vec3(0.11, 0.13, 0.15), frame * 0.88);
          alpha = clamp(0.44 + refl * 0.26 + glints * 0.24 + fres * 0.18 + frame * 0.48, 0.40, 0.95);
        } else if (vMat < 2.5) {
          // 2: Terrain with hydraulic erosion ridges, carved gullies & rocky strata noise
          float ero = erosionFbm(vUv * 0.0038);
          float gullies = smoothstep(0.22, 0.72, ero);
          float strata = sin(vUv.y * 0.022 + ero * 4.5) * 0.035;
          float n2 = noise(vUv * 0.045);
          float n3 = noise(vUv * 0.16);
          vec3 gullyTint = mix(vec3(0.84, 0.83, 0.80), vec3(1.08, 1.06, 1.02), gullies);
          col = col * gullyTint * (0.91 + n2 * 0.11 + (n3 - 0.5) * 0.05 + strata);
        } else if (vMat < 3.5) {
          float coarse = noise(vUv * 0.07);
          float fine = noise(vUv * 0.28);
          col *= 0.92 + coarse * 0.11 + (fine - 0.5) * 0.05;
        } else if (vMat < 4.5) {
          // 4: PBR Urban curtain-wall glass & concrete facades with reflective windows
          vec2 wGrid = fract(vUv * vec2(0.14, 0.18));
          float isWindow = step(0.18, wGrid.x) * step(wGrid.x, 0.82) * step(0.24, wGrid.y) * step(wGrid.y, 0.78);
          float winRecess = (1.0 - smoothstep(0.0, 0.09, abs(wGrid.x - 0.18))) + (1.0 - smoothstep(0.0, 0.09, abs(wGrid.y - 0.78)));
          float winSeed = hash(floor(vUv * vec2(0.14, 0.18)));
          float skyGleam = smoothstep(0.25, 0.85, wGrid.y) * 0.22;
          vec3 winCol = mix(vec3(0.15, 0.22, 0.30), vec3(0.56, 0.68, 0.78), step(0.72, winSeed)) + vec3(0.22, 0.28, 0.34) * skyGleam;
          float masonry = (noise(vUv * 0.32) - 0.5) * 0.06;
          col = mix(col + vec3(masonry), winCol, isWindow * 0.78) * (1.0 - clamp(winRecess, 0.0, 1.0) * 0.12);
        } else if (vMat < 5.5) {
          // 5: PBR Brushed bare metal / titanium nozzles & steel hangars (anisotropic specular + roughness wear)
          float rib = sin(vUv.x * 0.95) * 0.045;
          float wear = (noise(vUv * 0.14) - 0.5) * 0.07;
          float oil = smoothstep(0.62, 0.90, noise(vUv * 0.26)) * 0.12;
          float metalSpec = pow(sin(vUv.x * 0.11 + vUv.y * 0.07) * 0.5 + 0.5, 10.0) * (1.0 - oil * 3.0) * 0.26;
          col = col * (1.0 + rib + wear - oil) + vec3(0.86, 0.90, 0.95) * metalSpec;
        } else if (vMat < 6.5) {
          float leaf = noise(vUv * 0.22);
          float soft = noise(vUv * 0.55);
          col *= 0.86 + leaf * 0.22 + (soft - 0.5) * 0.06;
        } else if (vMat < 7.5) {
          // 7: Animated Multi-Directional Wave Shader (flowing Gerstner ripples, Fresnel sky reflection, sun glints & foam)
          vec2 flow = vUv * 0.028 + vec2(0.0, -uTime * 1.15);
          float w1 = sin(flow.y * 5.2 + sin(flow.x * 2.4 + uTime * 0.9) * 1.8);
          float w2 = sin((flow.x * 3.6 - flow.y * 4.1) + uTime * 1.65);
          float w3 = noise(flow * 2.2 + vec2(uTime * 0.35, -uTime * 0.75));
          float w4 = noise(flow * 5.8 - vec2(uTime * 0.55, uTime * 0.45));
          float ripple = (w1 * 0.38 + w2 * 0.28 + (w3 - 0.5) * 0.85 + (w4 - 0.5) * 0.45);
          float slope = abs(w1 - w2) * 0.5 + w4 * 0.5;
          float fres = clamp(0.18 + smoothstep(160.0, 2600.0, vDepth) * 0.48, 0.16, 0.68);
          vec3 deepWater = col * (0.86 + ripple * 0.11);
          vec3 skyWater = mix(vec3(0.42, 0.66, 0.84), vec3(0.74, 0.86, 0.94), clamp(w3, 0.0, 1.0));
          col = mix(deepWater, skyWater, fres);
          float glint = pow(clamp(ripple * 0.5 + 0.52, 0.0, 1.0), 11.0) * smoothstep(0.45, 0.88, w4) * 0.58;
          float foam = smoothstep(0.74, 0.94, slope) * 0.22;
          col += vec3(1.0, 0.97, 0.88) * glint + vec3(0.86, 0.93, 0.98) * foam;
        } else if (vMat < 8.5) {
          float crack = noise(vUv * 0.28);
          float ember = step(0.955, hash(floor(vUv * 0.45)));
          col *= 0.68 + crack * 0.45;
          col = mix(col, vec3(0.95, 0.36, 0.10), ember * 0.85);
        } else if (vMat > 9.5) {
          float across = abs(vUv.x) + 0.12 * (noise(vUv * 4.0) - 0.5);
          float ridge = smoothstep(0.48, 0.78, across);
          col = mix(col * (0.62 + 0.46 * noise(vUv * 8.0)), vec3(0.71, 0.54, 0.35), ridge);
          alpha *= 0.78 * (1.0 - smoothstep(0.76, 1.0, across));
        } else {
          vec2 c = vUv - vec2(0.5, 0.5);
          float edge = 1.0 - smoothstep(0.28, 0.52, length(c));
          alpha *= (0.45 + edge * 0.55);
        }

        // Hardware-interpolated per-vertex Ambient Occlusion (crevices, underside & ground-contact shadows)
        if (vMat < 6.5 || (vMat > 7.5 && vMat < 8.5)) {
          float occ = clamp(vAo, 0.36, 1.0);
          vec3 aoTint = mix(vec3(0.76, 0.81, 0.90), vec3(1.02, 1.01, 1.00), occ);
          col *= mix(0.56, 1.04, occ) * aoTint;
        }

        // Physical Aerial-Perspective Rayleigh Atmospheric Scattering on distant terrain, towers & water
        if (vMat > 1.5 && vMat < 8.5) {
          float rayleigh = 1.0 - exp(-max(0.0, vDepth - 1100.0) * 0.000135);
          vec3 scatterCol = vec3(0.64, 0.77, 0.90);
          col = mix(col, scatterCol, clamp(rayleigh * 0.62, 0.0, 0.68));
        }

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), clamp(alpha, 0.0, 1.0));
      }
    `);

    if (!vertex || !fragment) return () => false;
    const program = gl.createProgram();
    gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => false;

    const uTime = gl.getUniformLocation(program, 'uTime');
    const uGrime = gl.getUniformLocation(program, 'uGrime');
    const uFinish = gl.getUniformLocation(program, 'uFinish');
    const aPos = gl.getAttribLocation(program, 'pos');
    const aRgba = gl.getAttribLocation(program, 'rgba');
    const aUv = gl.getAttribLocation(program, 'uv');
    const aMat = gl.getAttribLocation(program, 'mat');
    const aAo = gl.getAttribLocation(program, 'ao');
    const buffer = gl.createBuffer();
    const palette = new Map();
    let opaqueBuf = new Float32Array(65536);
    let transBuf = new Float32Array(16384);

    const ensureCap = (buf, needed) => {
      if (needed <= buf.length) return buf;
      let size = buf.length;
      while (size < needed) size *= 2;
      const next = new Float32Array(size);
      next.set(buf);
      return next;
    };

    const channels = tint => {
      if (!palette.has(tint)) {
        const rgb = tint.startsWith('#')
          ? [1, 3, 5].map(i => parseInt(tint.slice(i, i + 2), 16))
          : tint.match(/\d+/g).slice(0, 3).map(Number);
        palette.set(tint, rgb.map(channel => channel / 255));
      }
      return palette.get(tint);
    };

    return (faces, target, grime = 0, dust = 0, wetness = 0) => {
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
        const isTrack = mat === 10;
        const fog = isShadow || isTrack ? 0 : 1 - (face.alpha ?? 1);
        const alpha = isShadow || isTrack ? (face.alpha ?? 0.42) : isCanopy ? 0.44 : 1;
        const r = isShadow ? rgb[0] : rgb[0] * shade * (1 - fog) + 0.65 * fog;
        const g = isShadow ? rgb[1] : rgb[1] * shade * (1 - fog) + 0.71 * fog;
        const b = isShadow ? rgb[2] : rgb[2] * shade * (1 - fog) + 0.71 * fog;
        const isTrans = isShadow || isCanopy || isTrack;
        const pts = face.points;
        const tris = pts.length - 2;
        if (tris <= 0) continue;
        const floatsNeeded = tris * 33;
        if (isTrans) transBuf = ensureCap(transBuf, tLen + floatsNeeded);
        else opaqueBuf = ensureCap(opaqueBuf, oLen + floatsNeeded);
        const dest = isTrans ? transBuf : opaqueBuf;
        let offset = isTrans ? tLen : oLen;
        const bias = face.bias ?? 0;
        const faceAo = face.ao ?? 1;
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
          dest[offset++] = p.ao ?? faceAo;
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
      gl.uniform1f(uGrime, grime);
      gl.uniform2f(uFinish, dust, wetness);
      if (uTime !== null) gl.uniform1f(uTime, (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const bindLayout = () => {
        gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 44, 0);
        gl.enableVertexAttribArray(aRgba); gl.vertexAttribPointer(aRgba, 4, gl.FLOAT, false, 44, 12);
        gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 44, 28);
        gl.enableVertexAttribArray(aMat); gl.vertexAttribPointer(aMat, 1, gl.FLOAT, false, 44, 36);
        gl.enableVertexAttribArray(aAo); gl.vertexAttribPointer(aAo, 1, gl.FLOAT, false, 44, 40);
      };

      if (oLen) {
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.bufferData(gl.ARRAY_BUFFER, opaqueBuf.subarray(0, oLen), gl.DYNAMIC_DRAW);
        bindLayout();
        gl.drawArrays(gl.TRIANGLES, 0, oLen / 11);
      }

      if (tLen) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.bufferData(gl.ARRAY_BUFFER, transBuf.subarray(0, tLen), gl.DYNAMIC_DRAW);
        bindLayout();
        gl.drawArrays(gl.TRIANGLES, 0, tLen / 11);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }

      target.drawImage(canvas, left, top);
      return true;
    };
  })();

  VS.renderDepth = renderDepth;
  root.renderDepth = renderDepth;
})(typeof globalThis !== 'undefined' ? globalThis : window);
