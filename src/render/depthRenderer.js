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
      uniform float uBrightness;
      uniform vec2 uFinish;
      uniform sampler2D uPaint;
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

        if (vMat < -2.5) {
          gl_FragColor = vColor;
          return;
        } else if (vMat < -1.5) {
          // -2: Alpha-masked transparent side decal (Shark Mouth + eyes ONLY, 100% transparent around it!)
          vec4 dec = texture2D(uPaint, vUv / 128.0 + 0.5);
          if (dec.a < 0.08) discard;
          col = dec.rgb * vColor.rgb;
          alpha = dec.a;
        } else if (vMat < 0.5) {
          if (vMat < -0.5) {
            col *= texture2D(uPaint, vUv / 128.0 + 0.5).rgb;
          }
          // 0: PBR Aerospace painted metal/composite finish (Fresnel + GGX-like specular + seams, rivets, weathering)
          vec2 p = vUv * vec2(0.088, 0.088);
          vec2 cell = fract(p);
          float panelId = hash(floor(p));
          float nBroad = noise(vUv * vec2(0.055, 0.055));
          float nMid = noise(vUv * vec2(0.14, 0.14));
          float nFine = noise(vUv * vec2(0.32, 0.32));
          // Matte tactical military paint PBR roughness (0.70 - 0.85) with subtle multi-tone panel contrast
          float roughness = clamp(0.70 + nMid * 0.11 + nFine * 0.05, 0.70, 0.86);
          float panelContrast = vMat < -0.5 ? 0.075 : 0.135;
          float camoWave = (vMat < -0.5 ? 0.0 : (noise(vUv * vec2(0.026, 0.022) + vec2(3.1, 1.4)) - 0.5) * 0.16);
          col *= 0.91 + panelId * panelContrast + nBroad * 0.075 + nMid * 0.045 + camoWave - 0.055;
          float specWave = sin(vUv.x * 0.045 + vUv.y * 0.032 + nBroad * 1.4) * 0.5 + 0.5;
          float pbrSpec = pow(specWave, mix(18.0, 5.0, roughness)) * (1.0 - roughness) * 0.20;
          // Anisotropic brushed-aluminum micro-sheen + clearcoat specular + Fresnel rim lighting
          float aniso = pow(abs(sin(vUv.x * 0.22 + vUv.y * 0.018 + nFine * 0.9)), 10.0) * (1.0 - roughness) * 0.14;
          float clearcoat = pow(specWave, 28.0) * 0.16;
          float fresnel = pow(clamp(1.0 - vAo * 0.62, 0.0, 1.0), 2.4) * (1.0 - roughness * 0.56) * 0.18;
          vec3 envRefl = mix(vec3(0.42, 0.40, 0.34), vec3(0.68, 0.80, 0.94), clamp(vAo, 0.0, 1.0));
          col = mix(col, col * 0.92 + envRefl * 0.10, 0.16);
          col += vec3(0.98, 0.95, 0.88) * (pbrSpec + clearcoat) + vec3(0.88, 0.92, 0.96) * aniso + vec3(0.68, 0.82, 0.98) * fresnel;
          float sheen = sin(cell.x * 3.14159) * sin(cell.y * 3.14159) * 0.022;
          col += vec3(sheen);
          float distX = min(cell.x, 1.0 - cell.x);
          float distY = min(cell.y, 1.0 - cell.y);
          float seam = max(1.0 - smoothstep(0.0, 0.026, distX), 1.0 - smoothstep(0.0, 0.026, distY));
          float seamHalo = max(1.0 - smoothstep(0.0, 0.088, distX), 1.0 - smoothstep(0.0, 0.088, distY));
          // Normal-map bevel highlight along sunlit edge of each panel seam (gives crisp 3D bump-mapped panel depth!)
          float seamBevel = max(1.0 - smoothstep(0.018, 0.052, abs(cell.x - 0.028)), 1.0 - smoothstep(0.018, 0.052, abs(cell.y - 0.028)));
          float rivetLine = max(
            (1.0 - smoothstep(0.022, 0.050, abs(distX - 0.05))) * smoothstep(0.58, 0.92, sin(cell.y * 48.0) * 0.5 + 0.5),
            (1.0 - smoothstep(0.022, 0.050, abs(distY - 0.05))) * smoothstep(0.58, 0.92, sin(cell.x * 48.0) * 0.5 + 0.5)
          );
          // Smooth satin aircraft skin across BOTH imported and built-in aircraft (sharp subtle bump-mapped panel lines & rivets)
          seam *= 0.24; seamHalo *= 0.16; rivetLine *= 0.22;
          col *= (1.0 - seam * 0.22 - seamHalo * 0.08 - rivetLine * 0.075);
          col += vec3(0.045, 0.048, 0.052) * seamBevel * 0.38;
          float airflowStreak = noise(vec2(vUv.x * 0.34, vUv.y * 0.045));
          float grimeBand = smoothstep(0.50, 0.85, airflowStreak) * (0.45 + 0.55 * nFine);
          float seamDirt = max(1.0 - smoothstep(0.0, 0.11, distX), 1.0 - smoothstep(0.0, 0.11, distY)) * (0.35 + 0.65 * nMid);
          seamDirt *= 0.22;
          vec3 grimeTint = vec3(0.22, 0.20, 0.18);
          col = mix(col, col * grimeTint + grimeTint * 0.12, clamp(grimeBand * 0.18 + seamDirt * 0.20, 0.0, 0.32));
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
          vec3 skyRefl = mix(vec3(0.72, 0.77, 0.76), vec3(0.95, 0.92, 0.84), refl);
          vec3 neutral = mix(col,vec3(dot(col,vec3(0.3,0.59,0.11))),0.72);
          vec3 glassCol = neutral * 0.64 + skyRefl * (refl * 0.44 + fres * 0.42) + vec3(1.0, 0.99, 0.95) * glints;
          col = mix(glassCol, vec3(0.11, 0.13, 0.15), frame * 0.88);
          alpha = clamp(0.58 + refl * 0.14 + glints * 0.20 + fres * 0.14 + frame * 0.40, 0.58, 0.94);
          if (vMat > 1.1 && vMat < 1.33) {
            // Per-pixel canopy sill, dark frame rail, and optional windscreen bow (F-15: 1.25, F-35 frameless: 1.20).
            float sill = vAo;
            float bow = vMat > 1.23 ? (1.0 - smoothstep(0.11, 0.28, abs(vUv.y + 31.7))) : 0.0;
            float rail = 1.0 - smoothstep(0.012, 0.028, abs(sill));
            float inGlass = smoothstep(-0.008, 0.012, sill);
            float rim = smoothstep(1.75, 2.6, abs(vUv.x));
            float glint = exp(-pow(abs(vUv.x + 0.85 + 0.065 * (vUv.y + 27.0)), 2.0) * 4.0);
            // Subtle warm gold-amber stealth ITO radar tint on F-35 (vMat < 1.23), clear polycarbonate on F-15 (vMat > 1.23)
            vec3 glassDark = vMat < 1.23 ? vec3(0.14, 0.11, 0.07) : vec3(0.09, 0.12, 0.13);
            vec3 glassLit  = vMat < 1.23 ? vec3(0.74, 0.64, 0.44) : vec3(0.62, 0.68, 0.67);
            vec3 glass = mix(glassDark, glassLit, 0.16 + 0.58 * rim + 0.22 * refl);
            glass += vec3(0.96,0.95,0.90) * glint * 0.72;
            vec3 skinCol = vColor.rgb * texture2D(uPaint, vUv / 128.0 + 0.5).rgb;
            vec3 frameCol = vec3(0.09,0.11,0.13);
            float frame = max(rail, bow * inGlass);
            col = mix(skinCol, glass, inGlass);
            col = mix(col, frameCol, frame);
            float glassAlpha = mix(0.59 + 0.14 * rim, 0.92, glint);
            alpha = mix(1.0, glassAlpha, inGlass);
            alpha = mix(alpha, 1.0, frame);
          }
          if (vMat > 1.39) {
            // Tint each of the Phantom's overlapping panes, keeping the framing opaque.
            float z = -vUv.y / 8.0;
            float x = vUv.x / 8.0;
            float edge = smoothstep(0.16,0.34,abs(x));
            float bowDist = min(abs(z-3.13)-0.085, abs(z-4.16)-0.045);
            float arch = 1.0-smoothstep(0.0,0.025,bowDist);
            float highlight = exp(-pow(abs((x+0.115+0.045*(z-3.4))*18.0),2.0));
            col = mix(vec3(0.11,0.14,0.14),vec3(0.53,0.59,0.57),edge+0.2*refl);
            col += vec3(0.95,0.94,0.89)*highlight*0.8;
            col = mix(col,vec3(0.08,0.1,0.115),arch);
            alpha = mix(0.52 + 0.12*edge,0.94,max(arch,highlight));
          }
        } else if (vMat < 2.5) {
          // 2: Normal-mapped micro-bump Terrain with hydraulic erosion ridges, carved gullies & rock strata
          float ero = erosionFbm(vUv * 0.0038);
          float eroDx = erosionFbm((vUv + vec2(18.0, 0.0)) * 0.0038) - ero;
          float eroDz = erosionFbm((vUv + vec2(0.0, 18.0)) * 0.0038) - ero;
          float microRelief = clamp(1.0 + (eroDx * 1.35 - eroDz * 0.95), 0.82, 1.18);
          float gullies = smoothstep(0.22, 0.72, ero);
          float strata = sin(vUv.y * 0.022 + ero * 4.5) * 0.035;
          float n2 = noise(vUv * 0.045);
          float n3 = noise(vUv * 0.18);
          vec3 gullyTint = mix(vec3(0.84, 0.83, 0.80), vec3(1.06, 1.04, 1.00), gullies);
          col = col * gullyTint * microRelief * (0.91 + n2 * 0.10 + (n3 - 0.5) * 0.06 + strata);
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
          // 5: Metallic Glossy PBR (roughness 0.20 - 0.35): heat-tempered titanium nozzles, landing gear & bare metal
          float petal = sin(vUv.x * 1.85) * 0.095 + sin(vUv.x * 3.70) * 0.035;
          float band = smoothstep(0.35, 0.75, fract(vUv.y * 0.14)) * 0.065;
          float wear = (noise(vUv * 0.14) - 0.5) * 0.07;
          float oil = smoothstep(0.58, 0.88, noise(vUv * 0.26)) * 0.18;
          float heatBand = smoothstep(0.25, 0.82, noise(vUv * 0.08 + vec2(1.7, 3.1)));
          vec3 tiTint = mix(vec3(0.90, 0.94, 1.02), vec3(0.96, 0.80, 0.62), heatBand * 0.64);
          float metalSpec = pow(sin(vUv.x * 0.13 + vUv.y * 0.08) * 0.5 + 0.5, 16.0) * (1.0 - oil * 2.2) * 0.62;
          float metalFres = pow(clamp(1.0 - vAo * 0.52, 0.0, 1.0), 1.9) * 0.34;
          vec3 skyEnv = mix(vec3(0.38, 0.36, 0.32), vec3(0.78, 0.89, 1.0), clamp(vAo, 0.0, 1.0));
          col = col * tiTint * (1.0 + petal - band + wear - oil) + skyEnv * 0.14 + vec3(1.0, 0.96, 0.86) * metalSpec + vec3(0.76, 0.88, 1.0) * metalFres;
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
          vec3 deepWater = col * (0.84 + ripple * 0.12);
          // Subsurface scattering: luminous turquoise glow shining through sunlit wave crests
          float sss = smoothstep(0.25, 0.85, ripple) * (1.0 - fres * 0.6) * 0.28;
          deepWater += vec3(0.06, 0.44, 0.52) * sss;
          vec3 skyWater = mix(vec3(0.38, 0.62, 0.82), vec3(0.72, 0.85, 0.94), clamp(w3, 0.0, 1.0));
          col = mix(deepWater, skyWater, fres);
          float glint = pow(clamp(ripple * 0.5 + 0.54, 0.0, 1.0), 12.0) * smoothstep(0.42, 0.88, w4) * 0.74;
          float foam = smoothstep(0.70, 0.92, slope) * 0.28;
          col += vec3(1.0, 0.97, 0.86) * glint + vec3(0.88, 0.95, 1.0) * foam;
        } else if (vMat < 8.5) {
          float crack = noise(vUv * 0.28);
          float ember = step(0.955, hash(floor(vUv * 0.45)));
          col *= 0.68 + crack * 0.45;
          col = mix(col, vec3(0.95, 0.36, 0.10), ember * 0.85);
        } else if (vMat > 11.5) {
          float t = clamp(vUv.y,0.0,1.0);
          float radial = abs(vUv.x);
          float cell = abs(fract(t * 6.0 + 0.025 * sin(uTime * 23.0)) - 0.5) * 2.0;
          float core = 1.0 - smoothstep(0.12, 0.78, radial + cell * 0.48);
          float fade = 1.0 - smoothstep(0.36, 1.0, t);
          float cool = smoothstep(0.02, 0.23, t);
          vec3 flame = mix(vec3(1.0, 0.44, 0.18), vec3(0.34, 0.48, 1.0), cool);
          vec3 coreCol = mix(vec3(1.0, 0.96, 0.80), vec3(0.94, 0.66, 1.0), cool);
          col = mix(flame, coreCol, core * (1.0 - t * 0.5));
          alpha = (0.40 + core * 0.55) * fade * (1.0 - smoothstep(0.42, 1.0, radial));
        } else if (vMat > 10.5) {
          // 11: Detailed convergent-divergent jet engine nozzle interior (16 liner petals, turbine rings & amber-gold burner glow)
          float r = length(vUv);
          float ang = atan(vUv.y, vUv.x);
          float petals = 0.5 + 0.5 * cos(ang * 16.0);
          float seams = smoothstep(0.82, 0.98, abs(sin(ang * 8.0)));
          float rings = 0.5 + 0.5 * cos(r * 24.0);
          float ringStep = smoothstep(0.72, 0.96, abs(sin(r * 12.0)));
          float heat = clamp(alpha, 0.0, 1.0);
          float flicker = 0.95 + 0.05 * sin(uTime * 37.0 + r * 8.0);
          // Dark charred gunmetal & ceramic liner base (always visible even at low throttle)
          vec3 liner = vec3(0.11, 0.12, 0.14) + vec3(0.09, 0.08, 0.07) * petals * (1.0 - r * 0.4);
          liner *= 1.0 - seams * 0.45 - ringStep * 0.25;
          // Incandescent amber-gold -> white-hot burner core illuminating the inner petals
          float coreGlow = (1.0 - smoothstep(0.08, 0.62, r)) * heat * flicker;
          float wallGlow = (1.0 - smoothstep(0.45, 0.94, r)) * (0.45 + 0.55 * petals) * (0.75 + 0.25 * rings) * heat * flicker;
          vec3 amberWall = vec3(0.96, 0.48, 0.06) * (1.0 - seams * 0.55) * (1.0 - ringStep * 0.28);
          vec3 hotCore = mix(vec3(1.0, 0.72, 0.18), vec3(1.0, 0.97, 0.84), 1.0 - smoothstep(0.0, 0.36, r));
          col = mix(liner, amberWall, clamp(wallGlow * 1.15, 0.0, 0.96));
          col = mix(col, hotCore, clamp(coreGlow * 1.25, 0.0, 0.98));
          // Crisp dark metallic scalloped outer lip
          float outerLip = smoothstep(0.84, 0.95, r);
          col = mix(col, vec3(0.13, 0.14, 0.16) * (0.85 + 0.3 * petals), outerLip);
          alpha = (1.0 - smoothstep(0.92, 1.0, r)) * mix(0.92, 1.0, heat);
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

        // Hemisphere Ambient Lighting (sky-blue top + warm earthy ground bounce) & contact AO shadows
        if ((vMat > -0.5 && vMat < 6.5 && !(vMat > 1.1 && vMat < 1.33)) || (vMat > 7.5 && vMat < 8.5)) {
          float occ = clamp(vAo, 0.38, 1.0);
          vec3 hemiBounce = mix(vec3(0.84, 0.82, 0.78), vec3(0.95, 0.97, 1.00), occ);
          col *= mix(0.58, 0.98, occ) * hemiBounce;
        }

        // Exponential Aerial-Perspective Rayleigh Distance Haze so horizon blends seamlessly into the sky
        if (vMat > 1.5 && vMat < 8.5) {
          float dHaze = max(0.0, vDepth - 1100.0);
          float rayleigh = 1.0 - exp(-pow(dHaze * 0.000165, 1.18));
          vec3 scatterCol = vec3(0.62, 0.74, 0.86);
          col = mix(col, scatterCol, clamp(rayleigh * 0.65, 0.0, 0.68));
        }

        // Subtle Highlight Bloom lift + user Brightness exposure + ACES Filmic Tone Mapping
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        float bloom = smoothstep(0.78, 1.35, luma) * (vMat > 10.5 ? 0.28 : 0.08);
        col = (col + col * bloom) * (0.94 * uBrightness);
        col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), clamp(alpha, 0.0, 1.0));
      }
    `);

    if (!vertex || !fragment) return () => false;
    const program = gl.createProgram();
    gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => false;

    const uTime = gl.getUniformLocation(program, 'uTime');
    const uGrime = gl.getUniformLocation(program, 'uGrime');
    const uBrightness = gl.getUniformLocation(program, 'uBrightness');
    const uFinish = gl.getUniformLocation(program, 'uFinish');
    const atlasTextures = new WeakMap();
    // The sampler must remain complete even on draws without aircraft paint.
    const white = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, white);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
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

    return (faces, target, grime = 0, dust = 0, wetness = 0, atlas = null, depthMode = null) => {
      if (gl.isContextLost() || !target.canvas) return false;
      const { width, height } = target.canvas;
      const resetWorldDepth = () => {
        if (depthMode !== 'world') return;
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        gl.viewport(0, 0, width, height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      };
      if (!faces.length) { resetWorldDepth(); return true; }
      let left = width, right = 0, top = height, bottom = 0;
      for (const { points } of faces) for (const p of points) {
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
        left = Math.min(left, p.x); right = Math.max(right, p.x);
        top = Math.min(top, p.y); bottom = Math.max(bottom, p.y);
      }
      left = Math.max(0, Math.floor(left - 4)); right = Math.min(width, Math.ceil(right + 4));
      top = Math.max(0, Math.floor(top - 4)); bottom = Math.min(height, Math.ceil(bottom + 4));
      const bw = right - left, bh = bottom - top;
      if (bw <= 0 || bh <= 0) { resetWorldDepth(); return true; }

      const sharedDepth = depthMode === 'world' || (depthMode === 'overlay' && canvas.width === width && canvas.height === height);
      const vpLeft = sharedDepth ? 0 : left;
      const vpTop = sharedDepth ? 0 : top;
      const w = sharedDepth ? width : bw;
      const h = sharedDepth ? height : bh;

      let oLen = 0, tLen = 0;
      for (const face of faces) {
        const rgb = channels(face.color);
        const isShadow = Boolean(face.shadow);
        const mat = isShadow ? 9 : (face.mat ?? 2);
        const isCanopy = !isShadow && mat >= 1 && mat < 1.5;
        const shade = face.shade ?? 1;
        const isTrack = mat === 10;
        const blended = isShadow || isTrack || mat === -2 || mat === 9 || mat === 11 || mat === 12;
        const fog = blended ? 0 : 1 - (face.alpha ?? 1);
        const opaqueCanopy = isCanopy && Math.abs(mat - 1.38) < 0.015;
        const alpha = blended ? (face.alpha ?? 0.42) : opaqueCanopy ? 1 : isCanopy ? (Math.abs(mat - 1.35) < 0.015 ? 0.84 : 0.44) : 1;
        const r = isShadow ? rgb[0] : rgb[0] * shade * (1 - fog) + 0.65 * fog;
        const g = isShadow ? rgb[1] : rgb[1] * shade * (1 - fog) + 0.71 * fog;
        const b = isShadow ? rgb[2] : rgb[2] * shade * (1 - fog) + 0.71 * fog;
        const isTrans = blended || (isCanopy && !opaqueCanopy);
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
          dest[offset++] = ((p.x - vpLeft) / w * 2 - 1) * depth;
          dest[offset++] = (1 - (p.y - vpTop) / h * 2) * depth;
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
      if (atlas && !atlasTextures.has(atlas)) {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        atlasTextures.set(atlas, texture);
      }
      gl.bindTexture(gl.TEXTURE_2D, atlasTextures.get(atlas) ?? white);
      gl.uniform1f(uGrime, grime);
      if (uBrightness !== null) gl.uniform1f(uBrightness, typeof VS.brightness === 'number' ? VS.brightness : 1.0);
      gl.uniform2f(uFinish, dust, wetness);
      if (uTime !== null) gl.uniform1f(uTime, (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.clearColor(0, 0, 0, 0);
      if (sharedDepth && depthMode === 'overlay') {
        gl.clear(gl.COLOR_BUFFER_BIT);
      } else {
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      }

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

      if (sharedDepth) {
        target.drawImage(canvas, left, top, bw, bh, left, top, bw, bh);
      } else {
        target.drawImage(canvas, left, top);
      }
      return true;
    };
  })();

  VS.renderDepth = renderDepth;
  root.renderDepth = renderDepth;
})(typeof globalThis !== 'undefined' ? globalThis : window);
