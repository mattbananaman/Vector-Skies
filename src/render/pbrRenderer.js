'use strict';

// Single Responsibility & Dependency Inversion:
// Progressive Three.js PBR + glTF (.glb) 3D Showcase Renderer for Main Menu & Hangar.
// - Automatically loads Blender-exported assets/models/<jetId>.glb when present.
// - Upgrades all 45+ built-in airframes to real Three.js PBR (smooth normals, 1024x1024 weathering
//   bump/roughness maps, glossy reflective canopy glass, HDRI studio reflections & soft shadows).
// - Falls back gracefully to the built-in Canvas renderer when offline or on file://.
(function (root) {
  const VS = (root.VectorSkies = root.VectorSkies || {});
  const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
  const GLTF_CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';

  let THREE = null;
  let GLTFLoader = null;
  let loadPromise = null;
  let pbrTextures = null;

  function loadThreeAsync() {
    if (THREE) return Promise.resolve(true);
    if (loadPromise) return loadPromise;
    if (root.location?.protocol === 'file:') return Promise.resolve(false);
    loadPromise = Promise.all([import(THREE_CDN), import(GLTF_CDN)])
      .then(([threeMod, gltfMod]) => {
        THREE = threeMod;
        GLTFLoader = gltfMod.GLTFLoader;
        return true;
      })
      .catch(() => false);
    return loadPromise;
  }

  // Procedural 512x512 aerospace weathering bump & roughness maps (panel seams, rivets, grime streaks)
  function getAerospacePbrMaps() {
    if (pbrTextures || !THREE) return pbrTextures;
    const size = 512;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = bumpCanvas.height = size;
    const bCtx = bumpCanvas.getContext('2d');
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Subtle brushed oil-canning variation per panel
    const step = 64;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const tone = 122 + ((x * 13 + y * 29) % 13);
        bCtx.fillStyle = `rgb(${tone},${tone},${tone})`;
        bCtx.fillRect(x + 2, y + 2, step - 4, step - 4);
      }
    }
    // Crisp recessed panel seams
    bCtx.strokeStyle = '#383838';
    bCtx.lineWidth = 2;
    for (let i = 0; i <= size; i += step) {
      bCtx.beginPath(); bCtx.moveTo(i, 0); bCtx.lineTo(i, size); bCtx.stroke();
      bCtx.beginPath(); bCtx.moveTo(0, i); bCtx.lineTo(size, i); bCtx.stroke();
    }
    // Micro-rivet lines along seams
    bCtx.fillStyle = '#525252';
    for (let y = 0; y < size; y += step) {
      for (let x = 6; x < size; x += 12) {
        bCtx.fillRect(x, y + 4, 2, 2);
        bCtx.fillRect(x, y + step - 6, 2, 2);
      }
    }

    // Roughness map: satin metal + matte grime & dusty streaks
    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = roughCanvas.height = size;
    const rCtx = roughCanvas.getContext('2d');
    rCtx.fillStyle = '#9c9c9c';
    rCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 420; i++) {
      const rx = (i * 73) % size;
      const ry = (i * 137) % size;
      const rw = 4 + (i % 10);
      const rh = 24 + (i % 64);
      const val = 135 + (i % 75);
      rCtx.fillStyle = `rgba(${val},${val},${val},0.28)`;
      rCtx.fillRect(rx, ry, rw, rh);
    }
    // Darker/rougher seam dirt
    rCtx.strokeStyle = 'rgba(225,225,225,0.55)';
    rCtx.lineWidth = 4;
    for (let i = 0; i <= size; i += step) {
      rCtx.beginPath(); rCtx.moveTo(i, 0); rCtx.lineTo(i, size); rCtx.stroke();
      rCtx.beginPath(); rCtx.moveTo(0, i); rCtx.lineTo(size, i); rCtx.stroke();
    }

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(3, 3);

    const roughnessMap = new THREE.CanvasTexture(roughCanvas);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(3, 3);

    pbrTextures = { bumpMap, roughnessMap };
    return pbrTextures;
  }

  // Procedural sky/hangar environment cubemap via PMREM for metallic & canopy reflections
  function createStudioEnvironment(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x1f2c36);

    const skyGeo = new THREE.SphereGeometry(40, 24, 16);
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 256; skyCanvas.height = 128;
    const sCtx = skyCanvas.getContext('2d');
    const grad = sCtx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, '#1e3c5c');
    grad.addColorStop(0.45, '#7cb0d4');
    grad.addColorStop(0.55, '#d6e3e8');
    grad.addColorStop(0.62, '#3a4247');
    grad.addColorStop(1.0, '#161b1f');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 256, 128);
    // Overhead hangar light strips reflected on the canopy & wings
    sCtx.fillStyle = '#fff6dc';
    sCtx.fillRect(42, 18, 48, 8);
    sCtx.fillRect(108, 14, 52, 8);
    sCtx.fillRect(174, 18, 48, 8);

    const skyTex = new THREE.CanvasTexture(skyCanvas);
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide });
    envScene.add(new THREE.Mesh(skyGeo, skyMat));

    const envRT = pmrem.fromScene(envScene, 0.03);
    pmrem.dispose();
    return envRT.texture;
  }

  // Convert a Vector Skies procedural airframe into a true Three.js PBR Group (with optional deployed gear)
  function buildPbrAircraftGroup(model, paint, liveryPalettes, showGear) {
    const group = new THREE.Group();
    const maps = getAerospacePbrMaps();

    // Buckets: skin (per color), stickers (crisp polygonOffset), canopy, metal/nozzle
    const skinPositions = [];
    const skinColors = [];
    const skinUvs = [];
    const stickerPositions = [];
    const stickerColors = [];
    const canopyPositions = [];
    const metalPositions = [];
    const metalColors = [];

    const colorObj = new THREE.Color();
    const resolveFaceColor = (tint, detailType, customHex, index) => {
      if (detailType === 'nozzle') return model.faceColors[index];
      if (model.panelPaint?.[index]) return model.panelPaint[index];
      if (customHex) return customHex;
      if (detailType === 'trim' && paint?.accent && paint.accent.toLowerCase() !== '#b8c4c3') {
        return paint.accent;
      }
      const palette = paint?.preset ? liveryPalettes?.[paint.preset] : null;
      if (palette && palette[tint] && detailType !== 'cockpit' && tint !== 3 && tint !== 4 && tint !== 8) {
        return palette[tint];
      }
      return model.faceColors?.[index] || model.base?.[tint] || '#8a959c';
    };

    const pushTri = (arr, a, b, c) => {
      arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    };

    model.faces.forEach(([indices, tint, , detailType, , customHex], index) => {
      if (!indices || indices.length < 3) return;
      const hex = resolveFaceColor(tint, detailType, customHex, index);
      try { colorObj.set(hex); } catch { colorObj.set('#8a959c'); }
      const isCanopy = tint === 3 || detailType === 'canopy';
      const isSticker = detailType === 'sticker' && Boolean(customHex);
      const isMetal = !isSticker && (tint === 4 || tint === 5 || detailType === 'gunport' || detailType === 'nozzle');

      const v0 = model.mesh[indices[0]];
      if (!v0) return;
      for (let i = 1; i < indices.length - 1; i++) {
        const v1 = model.mesh[indices[i]];
        const v2 = model.mesh[indices[i + 1]];
        if (!v1 || !v2) continue;
        if (isCanopy) {
          pushTri(canopyPositions, v0, v1, v2);
        } else if (isSticker) {
          pushTri(stickerPositions, v0, v1, v2);
          for (let k = 0; k < 3; k++) stickerColors.push(colorObj.r, colorObj.g, colorObj.b);
        } else if (isMetal) {
          pushTri(metalPositions, v0, v1, v2);
          for (let k = 0; k < 3; k++) metalColors.push(colorObj.r, colorObj.g, colorObj.b);
        } else {
          pushTri(skinPositions, v0, v1, v2);
          for (const v of [v0, v1, v2]) {
            // Subtle weathering & aft exhaust soot baked into vertex color
            const soot = Math.max(0, Math.min(1, (-18 - v[2]) / 30)) * 0.28;
            skinColors.push(
              colorObj.r * (1 - soot),
              colorObj.g * (1 - soot * 1.02),
              colorObj.b * (1 - soot * 1.04)
            );
            skinUvs.push(v[0] * 0.025 + 0.5, v[2] * 0.025 + 0.5);
          }
        }
      }
    });

    if (skinPositions.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(skinPositions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(skinColors, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(skinUvs, 2));
      geo.computeVertexNormals();
      const mat = new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        metalness: 0.44,
        roughness: 0.50,
        clearcoat: 0.42,
        clearcoatRoughness: 0.24,
        envMapIntensity: 1.30,
        bumpMap: maps.bumpMap,
        bumpScale: 0.24,
        roughnessMap: maps.roughnessMap,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    if (stickerPositions.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(stickerPositions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(stickerColors, 3));
      geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.18,
        roughness: 0.46,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    if (metalPositions.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(metalPositions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(metalColors, 3));
      geo.computeVertexNormals();
      const mat = new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        metalness: 0.88,
        roughness: 0.24,
        clearcoat: 0.35,
        clearcoatRoughness: 0.18,
        envMapIntensity: 1.45,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      group.add(mesh);
    }

    if (canopyPositions.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(canopyPositions, 3));
      geo.computeVertexNormals();
      const mat = new THREE.MeshPhysicalMaterial({
        color: model.profile?.raptor ? 0xb68c43 : model.profile?.stealthNozzles ? 0x6f6845 : 0x2f5368,
        metalness: 0.15,
        roughness: 0.08,
        transmission: 0.28,
        transparent: true,
        opacity: 0.85,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        side: THREE.DoubleSide,
      });
      group.add(new THREE.Mesh(geo, mat));
    }

    // Deployed realistic 3D landing gear (oleo struts, chrome pistons & slim tires) for parked Main Menu showcase
    if (showGear && model.gear && (!model.gear.noGear || model.gear.dollyWheels)) {
      const gearGroup = new THREE.Group();
      const strutMat = new THREE.MeshStandardMaterial({ color: 0xd0d6da, metalness: 0.6, roughness: 0.35 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xeef3f7, metalness: 0.92, roughness: 0.14 });
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x1b1e21, metalness: 0.08, roughness: 0.88 });
      const rimMat = new THREE.MeshStandardMaterial({ color: 0xc2c9ce, metalness: 0.82, roughness: 0.25 });

      const addCylinderBetween = (p1, p2, r, mat) => {
        const v1 = new THREE.Vector3(...p1), v2 = new THREE.Vector3(...p2);
        const dir = new THREE.Vector3().subVectors(v2, v1);
        const len = dir.length();
        if (len < 0.05) return;
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
        cyl.position.copy(v1).add(v2).multiplyScalar(0.5);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        cyl.castShadow = true;
        gearGroup.add(cyl);
      };

      const addWheel = (x, y, z, r, w) => {
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 20), tireMat);
        tire.rotation.z = Math.PI / 2;
        tire.position.set(x, y, z);
        tire.castShadow = true;
        gearGroup.add(tire);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.52, r * 0.52, w + 0.12, 16), rimMat);
        rim.rotation.z = Math.PI / 2;
        rim.position.set(x, y, z);
        gearGroup.add(rim);
      };

      const drop = Math.max(4.5, (model.gear.drop ?? 11.4) - 0.3);
      const noseDrop = Math.max(4.5, (model.gear.noseDrop ?? drop) - 0.3);
      const [nx, , nz] = model.gear.nose;
      const mx = model.gear.mainX, mz = model.gear.mainZ;
      const wr = (model.gear.wheelR ?? 3.05) * 0.88;
      const nwr = (model.gear.noseWheelR ?? 2.35) * 0.86;

      if (model.gear.dollyWheels) {
        const axleY = -drop - wr * 0.45;
        addCylinderBetween([-mx, axleY, mz], [mx, axleY, mz], 0.55, strutMat);
        for (const side of [-1, 1]) {
          addCylinderBetween([side * mx * 0.55, axleY, mz], [side * 1.4, -3.2, mz + 1.5], 0.36, strutMat);
          addCylinderBetween([side * mx * 0.55, axleY, mz], [side * 1.4, -3.2, mz - 1.5], 0.36, strutMat);
          addWheel(side * mx, axleY, mz, wr, 2.8);
        }
        addCylinderBetween([nx, -2.5, nz], [nx, -4.8, nz - 0.6], 0.28, strutMat);
        addWheel(nx, -5.6, nz - 0.7, nwr, 0.9);
        group.add(gearGroup);
      } else {
        if (model.gear.taildragger) {
          addCylinderBetween([nx, 1.0, nz], [nx, -4.0, nz - 0.9], 0.32, strutMat);
          addWheel(nx, -4.0 - nwr * 0.6, nz - 1.0, nwr, 0.72);
        } else {
          addCylinderBetween([nx, 0.7, nz], [nx, -noseDrop * 0.58, nz + 0.5], 0.52, strutMat);
          addCylinderBetween([nx, -noseDrop * 0.58, nz + 0.5], [nx, -noseDrop, nz + 0.8], 0.34, chromeMat);
          addCylinderBetween([nx, 0.6, nz - 4.4], [nx, -noseDrop * 0.5, nz + 0.45], 0.25, strutMat);
          addWheel(nx, -noseDrop - nwr * 0.55, nz + 0.85, nwr, 1.0);
        }

        for (const side of [-1, 1]) {
          const gx = side * mx;
          const rf = model.gear.rootFrac ?? 0.76, ry = model.gear.rootY ?? 1.0;
          addCylinderBetween([gx * rf, ry, mz], [gx * 0.94, -drop * 0.58, mz], 0.60, strutMat);
          addCylinderBetween([gx * 0.94, -drop * 0.58, mz], [gx, -drop, mz], 0.38, chromeMat);
          addCylinderBetween([gx * rf * 0.63, ry, mz + 3.8], [gx * 0.92, -drop * 0.54, mz], 0.28, strutMat);
          addWheel(gx + side * 0.65, -drop - wr * 0.52, mz, wr, 1.4);
        }
        group.add(gearGroup);
      }
    }

    // Propeller blades for WWII aircraft
    if (model.prop && model.propPoint) {
      const [px, py, pz] = model.propPoint;
      const propGroup = new THREE.Group();
      propGroup.position.set(px, py, pz);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0x1f2326, metalness: 0.45, roughness: 0.4 });
      const blades = model.propBlades ?? 3;
      for (let b = 0; b < blades; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.7, 14, 0.28), bladeMat);
        blade.position.y = 7;
        const pivot = new THREE.Group();
        pivot.rotation.z = (b * Math.PI * 2) / blades;
        pivot.add(blade);
        propGroup.add(pivot);
      }
      propGroup.userData.isProp = true;
      group.add(propGroup);
    }

    return group;
  }

  // Create a reusable Three.js PBR Showcase instance (used for Main Menu Hangar or Customization Hangar)
  VS.createPbrShowcase = ({ canvas, isMainMenu = false, liveryPalettes = {} }) => {
    let renderer = null, scene = null, camera = null;
    let aircraftRoot = null;
    let currentKey = '';
    let glbChecked = new Map();
    let loader = null;
    let ready = false;
    let animTime = 0;

    // Kick off async Three.js module load
    loadThreeAsync().then(ok => {
      if (!ok || !canvas) return;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(2, root.devicePixelRatio || 1));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.12;

        scene = new THREE.Scene();
        scene.environment = createStudioEnvironment(renderer);

        camera = new THREE.PerspectiveCamera(36, 16 / 9, 1, 1200);
        if (isMainMenu) {
          // Front 3/4 view facing the player inside the hangar bay
          camera.position.set(-76, 22, 126);
          camera.lookAt(2, 2, -2);
        } else {
          camera.position.set(0, 42, 165);
          camera.lookAt(0, 4, 0);
        }

        // Studio + Hangar lighting rig
        const hemi = new THREE.HemisphereLight(0xcbe2f5, 0x2d353a, 0.95);
        scene.add(hemi);

        const keyLight = new THREE.DirectionalLight(0xfff5e0, 2.2);
        keyLight.position.set(60, 120, 85);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(2048, 2048);
        keyLight.shadow.camera.near = 10;
        keyLight.shadow.camera.far = 360;
        const d = 95;
        keyLight.shadow.camera.left = -d;
        keyLight.shadow.camera.right = d;
        keyLight.shadow.camera.top = d;
        keyLight.shadow.camera.bottom = -d;
        keyLight.shadow.bias = -0.0005;
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x7cc4f0, 0.9);
        rimLight.position.set(-90, 45, -80);
        scene.add(rimLight);

        if (isMainMenu) {
          // Build real 3D Hangar Bay around the parked aircraft
          const hangarGroup = new THREE.Group();
          const wallMat = new THREE.MeshStandardMaterial({ color: 0x222c33, metalness: 0.45, roughness: 0.72, side: THREE.DoubleSide });
          const floorMat = new THREE.MeshStandardMaterial({ color: 0x333b40, metalness: 0.12, roughness: 0.86 });
          const beamMat = new THREE.MeshStandardMaterial({ color: 0x45545e, metalness: 0.65, roughness: 0.45 });
          const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe8c44a });

          const floor = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), floorMat);
          floor.rotation.x = -Math.PI / 2;
          floor.position.y = -18;
          floor.receiveShadow = true;
          hangarGroup.add(floor);

          // Yellow hangar parking guide lines
          for (const sx of [-48, 48]) {
            const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 170), stripeMat);
            stripe.rotation.x = -Math.PI / 2;
            stripe.position.set(sx, -17.92, 0);
            hangarGroup.add(stripe);
          }

          // Hangar side walls & pitched roof
          for (const side of [-1, 1]) {
            const wall = new THREE.Mesh(new THREE.PlaneGeometry(240, 82), wallMat);
            wall.rotation.y = side * (Math.PI / 2);
            wall.position.set(side * 105, 23, -15);
            hangarGroup.add(wall);

            const roof = new THREE.Mesh(new THREE.PlaneGeometry(118, 240), wallMat);
            roof.rotation.x = Math.PI / 2;
            roof.rotation.y = side * 0.28;
            roof.position.set(side * 54, 78, -15);
            hangarGroup.add(roof);
          }

          // Steel roof trusses & overhead glowing hangar lamps
          for (const rz of [-85, -35, 15, 65]) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(208, 2.2, 2.2), beamMat);
            bar.position.set(0, 62, rz);
            hangarGroup.add(bar);
            const lamp = new THREE.Mesh(new THREE.BoxGeometry(20, 1.2, 3.2), new THREE.MeshBasicMaterial({ color: 0xfff5d6 }));
            lamp.position.set(0, 60.5, rz);
            hangarGroup.add(lamp);
          }

          // Open rear doorway sky backdrop
          const sky = new THREE.Mesh(
            new THREE.PlaneGeometry(210, 120),
            new THREE.MeshBasicMaterial({ color: 0x6d99b8 })
          );
          sky.position.set(0, 32, -135);
          hangarGroup.add(sky);

          scene.add(hangarGroup);
        } else {
          // Hangar customization turntable shadow plane
          const shadowPlane = new THREE.Mesh(
            new THREE.CircleGeometry(82, 48),
            new THREE.ShadowMaterial({ opacity: 0.35 })
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.y = -18;
          shadowPlane.receiveShadow = true;
          scene.add(shadowPlane);

          const ring = new THREE.Mesh(
            new THREE.RingGeometry(64, 65.5, 64),
            new THREE.MeshBasicMaterial({ color: 0x70b2c8, transparent: true, opacity: 0.38, side: THREE.DoubleSide })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = -17.9;
          scene.add(ring);
        }

        aircraftRoot = new THREE.Group();
        scene.add(aircraftRoot);
        loader = new GLTFLoader();
        ready = true;
      } catch {
        ready = false;
      }
    });

    const clearAircraft = () => {
      if (!aircraftRoot) return;
      while (aircraftRoot.children.length) aircraftRoot.remove(aircraftRoot.children[0]);
    };

    const setAircraft = (jetId, model, paint) => {
      if (!ready || !aircraftRoot || !model) return;
      const paintKey = paint ? `${paint.preset}:${paint.accent}:${paint.sticker}:${paint.stickerColor}` : 'default';
      const key = `${jetId}|${paintKey}|${isMainMenu ? 'menu' : 'hangar'}`;
      if (key === currentKey) return;
      currentKey = key;

      clearAircraft();
      const proceduralGroup = buildPbrAircraftGroup(model, paint, liveryPalettes, isMainMenu);

      // Rest tires cleanly on the y = -18 hangar floor
      if (isMainMenu && model.gear) {
        const wr = (model.gear.wheelR ?? 3.05) * 0.88;
        const drop = Math.max(4.5, (model.gear.drop ?? 11.4) - 0.3);
        const lowestY = -(drop + wr * 1.52);
        proceduralGroup.position.y = -18 - lowestY;
        if (model.gear.taildragger) proceduralGroup.rotation.x = -0.13;
      }
      aircraftRoot.add(proceduralGroup);

      // Automatically upgrade to a Headless Blender .glb model if assets/models/<jetId>.glb exists!
      const glbUrl = `assets/models/${jetId}.glb`;
      if (loader && glbChecked.get(jetId) !== false) {
        const cached = glbChecked.get(jetId);
        if (cached) {
          clearAircraft();
          aircraftRoot.add(cached.clone());
        } else {
          loader.load(
            glbUrl,
            gltf => {
              const glbModel = new THREE.Group();
              glbModel.add(gltf.scene);
              if (VS.importedIds?.has(jetId) || VS.flightMeshes?.[jetId]) {
                // Normalized imports face -Z. The game's nose and menu camera face +Z.
                glbModel.rotation.y = Math.PI;
                const box = new THREE.Box3().setFromObject(glbModel, true);
                const size = box.getSize(new THREE.Vector3());
                const scale = 104 / Math.max(size.x, size.y, size.z);
                glbModel.scale.setScalar(scale);
                if (isMainMenu) glbModel.position.y = -18 - box.min.y * scale;
              }
              glbModel.traverse(obj => {
                if (obj.isMesh) {
                  obj.castShadow = true;
                  obj.receiveShadow = true;
                  // Straighten out the Sea Harrier's droopy rear tailcone & anhedral tailplane in the hangar
                  if (jetId === 'harrier' && obj.geometry?.attributes?.position) {
                    const pos = obj.geometry.attributes.position;
                    let minZ = Infinity, maxZ = -Infinity, posEndY = -Infinity, negEndY = -Infinity;
                    for (let i = 0; i < pos.count; i++) {
                      const z = pos.getZ(i);
                      if (z < minZ) minZ = z;
                      if (z > maxZ) maxZ = z;
                    }
                    const lenZ = maxZ - minZ;
                    if (lenZ > 0.5) {
                      const midZ = (minZ + maxZ) * 0.5;
                      for (let i = 0; i < pos.count; i++) {
                        const y = pos.getY(i), z = pos.getZ(i);
                        if (z > midZ + lenZ * 0.2 && y > posEndY) posEndY = y;
                        if (z < midZ - lenZ * 0.2 && y > negEndY) negEndY = y;
                      }
                      const tailSign = posEndY > negEndY ? 1 : -1;
                      for (let i = 0; i < pos.count; i++) {
                        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
                        const along = ((z - midZ) * tailSign) / (lenZ * 0.5);
                        if (along > 0.05) {
                          const tf = Math.min(1, (along - 0.05) / 0.95);
                          let dy = tf * tf * lenZ * 0.048;
                          if (along > 0.45 && Math.abs(x) > lenZ * 0.06) dy += Math.abs(x) * 0.14;
                          pos.setY(i, y + dy);
                        }
                      }
                      pos.needsUpdate = true;
                      obj.geometry.computeVertexNormals();
                    }
                  }
                }
              });
              glbChecked.set(jetId, glbModel);
              if (currentKey === key) {
                clearAircraft();
                aircraftRoot.add(glbModel.clone());
              }
            },
            undefined,
            () => { glbChecked.set(jetId, false); }
          );
        }
      }
    };

    const render = (dt, jetId, model, paint, zoom = 1, orbitYaw = null, orbitPitch = null) => {
      if (!ready || !renderer || !scene || !camera) return false;
      // Keep the same procedural preview and camera for every Su-57 paint.
      if (jetId === 'su57') return false;
      // Only take over from the game's weathered hangar when a real Blender .glb model exists for this jet
      if (glbChecked.get(jetId) === false) return false;
      setAircraft(jetId, model, paint);
      if (!glbChecked.get(jetId)) return false;
      try {
        animTime += dt;
        const zScale = 1 / Math.max(0.4, zoom || 1);
        if (isMainMenu) {
          camera.position.set(-76 * zScale, 22 * zScale, 126 * zScale);
          camera.lookAt(2, 2, -2);
        } else {
          const dist = 170 * zScale;
          const pitch = orbitPitch ?? 0.25;
          camera.position.set(0, Math.sin(pitch) * dist + 4, Math.cos(pitch) * dist);
          camera.lookAt(0, 4, 0);
        }
        const rect = canvas.parentElement?.getBoundingClientRect?.() || canvas.getBoundingClientRect?.();
        if (rect && rect.width > 40 && rect.height > 40) {
          const w = Math.round(rect.width), h = Math.round(rect.height);
          if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
          }
        }

        if (isMainMenu) {
          aircraftRoot.rotation.y = Math.sin(animTime * 0.35) * 0.14;
        } else if (orbitYaw !== null) {
          aircraftRoot.rotation.y = orbitYaw;
        } else {
          aircraftRoot.rotation.y += dt * 0.65;
        }
        aircraftRoot.traverse(obj => {
          if (obj.userData?.isProp) obj.rotation.z += dt * (isMainMenu ? 2.6 : 9.0);
        });

        renderer.render(scene, camera);
        return true;
      } catch {
        return false;
      }
    };

    return {
      isReady: () => ready,
      render,
    };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
