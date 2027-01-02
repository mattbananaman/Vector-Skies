// Aircraft-local paint atlas. One unit here is one unit of the normalized GLB.
// Repaint only when the livery changes, never as the camera moves.
(() => {
  const cache = new Map();
  window.VectorSkies.aircraftFinish = (id, paint, palette, stockAccent, stockPalette = null, nation = null) => {
    const slot = id + (paint ? ':player' : ':ai');
    const key = JSON.stringify([paint, stockPalette, nation]);
    const previous = cache.get(slot);
    if (previous?.key === key) return previous.canvas;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 2048;
    const c = canvas.getContext('2d');
    c.setTransform(128, 0, 0, 128, 1024, 1024);
    const eagle = id === 'f15' || id === 'f15j';
    const eagleJP = id === 'f15j';
    const raptor = id === 'f22';
    const phantom = id === 'f4' || id === 'f4ej' || id === 'f4f';
    const phantomJP = id === 'f4ej';
    const phantomDE = id === 'f4f';
    const mustang = id === 'p51';
    const warhawk = id === 'p40';
    const yak3 = id === 'yak3';
    const yak9 = id === 'yak9';
    const corsair = id === 'f4u';
    const p38 = id === 'p38';
    const mitsuF1 = id === 'f1';
    const draken = id === 'draken';
    const viggen = id === 'viggen';
    const starfighter = id === 'f104';
    const d520 = id === 'd520';
    const ouragan = id === 'ouragan';
    const mirage3 = id === 'mirage3';
    const mirage2000 = id === 'mirage2000';
    const hunter = id === 'hunter';
    const harrier = id === 'harrier' || id === 'baeharrier';
    const baeHarrier = id === 'baeharrier';
    const tornado = id === 'tornado';
    const canberra = id === 'canberra';
    const flanker = id === 'su27' || id === 'j15' || id === 'j16';
    const j16 = id === 'j16';
    const j15 = id === 'j15';
    const j10 = id === 'j10';
    const j5 = id === 'j5';
    const felon = id === 'su57';
    const dragon = id === 'j20';
    const viper = id === 'f16' || id === 'f2a';
    const gripen = id === 'gripen' || id === 'gripenE';
    const gripenE = id === 'gripenE';
    const mig15 = id === 'mig15';
    const f35 = id === 'f35j' || id === 'f35g' || id === 'f35b';
    const warthog = id === 'a10';
    const me262 = id === 'me262';
    const komet = id === 'me163';
    const panther = id === 'f9f5';
    const sabre = id === 'f86' || id === 'f86jp';
    const sabreJP = id === 'f86jp';
    const rafale = id === 'rafale';
    const typhoon = id === 'typhoon' || id === 'typhoonuk';
    const mig31 = id === 'mig31';
    const spirit = id === 'b2';
    const bear = id === 'tu95';
    const frogfoot = id === 'su25';
    const spitfire = id === 'spitfire';
    const eeLightning = id === 'lightning';
    const tunnan = id === 'j29';
    const ffvs = id === 'j22';
    const zero = id === 'a6m5';
    const gustav = id === 'bf109';
    const wulf = id === 'fw190';
    const fulcrum = id === 'mig29' || id === 'mig29g';
    const fishbed = id === 'j7' || id === 'mig21';
    const [base, light, dark] = palette ?? (eagleJP
      ? ['#94a4b2', '#bcc8d2', '#68798a'] : eagle
      ? ['#8998a6', '#aebac2', '#637386'] : phantomJP
      ? ['#9aa6b0', '#c4cdd4', '#687785'] : phantomDE
      ? ['#5e6972', '#8c969e', '#39424a'] : phantom
      ? ['#596044', '#b59a70', '#303f34'] : mustang
      ? ['#c4ccd2', '#e4eaee', '#7e8890'] : j16
      ? ['#5c6670', '#7c8792', '#3c454f'] : j15
      ? ['#7f92a4', '#a8b9c8', '#526577'] : flanker
      ? ['#86a4ba', '#b4cad8', '#56748e'] : felon
      ? ['#92a2b0', '#bccad6', '#2e3a48'] : dragon
      ? ['#424a52', '#66717b', '#2b3138'] : f35
      ? ['#5c636a', '#8e959c', '#454c53'] : warthog
      ? ['#76818b', '#98a3ad', '#56616b'] : me262
      ? ['#58654b', '#7b745a', '#3d4836'] : komet
      ? ['#47523c', '#5e6b4f', '#36402e'] : panther
      ? ['#162642', '#263e66', '#0e1a2e'] : rafale
      ? ['#808a92', '#a6b0b8', '#5c6670'] : id === 'typhoonuk'
      ? ['#939da6', '#bcc4cc', '#6a7580'] : typhoon
      ? ['#7b8690', '#a4aeb8', '#545f6a'] : mig31
      ? ['#96a2ac', '#bcc8d2', '#64727e'] : id === 'mig29g'
      ? ['#78838c', '#a2acb4', '#4d5862'] : fulcrum
      ? ['#9aa6ac', '#c4ced4', '#5c7065'] : id === 'j7'
      ? ['#d1dce2', '#e6edf0', '#889ba9'] : fishbed
      ? ['#b9bcb0', '#daddd2', '#878d84'] : id === 'f2a'
      ? ['#5a99ce', '#82b8e6', '#19477d'] : viper
      ? ['#848f9a', '#aeb8c2', '#596570'] : gripenE
      ? ['#556370', '#7a8a98', '#384450'] : gripen
      ? ['#8c969f', '#b2bcc4', '#66717a'] : mig15
      ? ['#b4bcc2', '#d4dce2', '#747e88']
      : (stockPalette?.length >= 3 ? stockPalette : ['#94a3ad', '#bdc7cb', '#768694']));
    const activeStickers = Array.isArray(paint?.stickers)
      ? paint.stickers.filter(s => s && s !== 'none')
      : (paint?.sticker && paint.sticker !== 'none' ? [paint.sticker] : []);
    const hasSticker = name => activeStickers.includes(name);
    const sticker = activeStickers[0] ?? 'none';
    const partColors = paint?.partColors ?? {};
    const ink = paint?.stickerColor ?? '#f5ce38';
    const trim = paint?.accent && paint.accent !== stockAccent ? paint.accent : null;
    function rect(color, x, y, w, h) {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }
    function path(color, pts, width = 0) {
      c.beginPath();
      for (const [x, y] of pts) c.lineTo(x, y);
      if (width) {
        c.lineWidth = width;
        c.strokeStyle = color;
        c.stroke();
      } else {
        c.fillStyle = color;
        c.fill();
      }
    }
    rect(base, -8, -8, 16, 16);
    if (phantom && !palette) {
      // Distinct per-nation Phantom liveries: USAF SEA green/tan (f4), JASDF gull gray (f4ej), Luftwaffe Norm-90J slate camo (f4f).
      const patchesList = phantomJP ? [
        [light, [[-1.2,-3.4,1.5,2.2,-0.5],[2.4,1.5,1.8,1.5,0.4],[-2.5,2.0,1.8,1.4,-0.4]]],
        [dark, [[0.8,-1.8,1.1,2.0,-0.3],[-2.2,0.5,1.5,1.1,-0.35],[2.2,3.1,1.4,1.0,0.25]]],
      ] : phantomDE ? [
        [light, [[-1.5,-3.2,1.6,2.0,-0.4],[-3.2,1.4,1.4,2.4,0.5],[1.8,1.9,1.4,1.9,-0.7]]],
        [dark, [[0.6,-2.2,1.1,2.2,-0.3],[-1.4,-0.2,1.8,1.1,-0.4],[-3.5,3.2,2.1,1.0,0.25],[2.6,0.2,1.2,1.7,-0.55]]],
      ] : [
        [light, [[-1,-3.9,1.3,2.1,-.6],[-3,1.2,1.2,2.7,.65],[1.6,1.8,1.25,2.1,-.85],
          [3.8,2.8,1.4,.7,.25],[-.8,5.4,1.1,1.9,-.45]]],
        [dark, [[.7,-2.4,.85,2.2,-.3],[-1.3,-.3,1.6,1.05,-.4],[-3.7,3.3,2,.9,.25],
          [.15,2.2,1.5,1.12,.8],[2.85,.05,1.05,1.65,-.6],[1.35,5.9,.96,2.1,-.6]]],
      ];
      for (const [color, patches] of patchesList) {
        for (const [x,y,w,h,a] of patches) {
          c.save(); c.translate(x,y); c.rotate(a); c.scale(w,h);
          const g = c.createRadialGradient(0,0,.88,0,0,1);
          g.addColorStop(0,color); g.addColorStop(1,color+'00');
          rect(g,-1,-1,2,2); c.restore();
        }
      }
      rect('#23272a',-.75,-8,1.5,2.56);
      rect('#53565a',-.75,-5.46,1.5,.045);
      for (const side of [-1,1]) {
        c.save(); c.scale(side,1);
        path('#191f20bb',[[1.1,-1.45],[4.7,2.78],[4.62,3.58],[1,3.25]],.026);
        path('#202827aa',[[3.18,1.06],[3.18,3.54]],.035);
        rect('#d4b046',.49,-3.15,.17,.055);
        rect('#972f23',.54,-1.97,.71,.06);
        if (phantomJP) {
          // JASDF red Hinomaru centered mid-wing
          c.fillStyle = '#c22624'; c.beginPath(); c.arc(3.15, 1.35, 0.36, 0, Math.PI * 2); c.fill();
        } else if (phantomDE) {
          // Luftwaffe Iron Cross centered mid-wing
          rect('#eef1f2', 2.85, 1.23, 0.60, 0.24); rect('#eef1f2', 3.03, 1.05, 0.24, 0.60);
          rect('#1c2024', 2.91, 1.28, 0.48, 0.14); rect('#1c2024', 3.08, 1.11, 0.14, 0.48);
        }
        c.restore();
      }
    }
    if (eagle && !palette) {
      // Soft-edged two-tone gray camouflage and a separate nose radome.
      for (const [x,y,w,h,a] of [[0,-2,1.25,3.3,0],[-2,1.4,2.4,1.13,-.48],
        [2.25,1.7,2.4,1.1,.36],[.2,3.4,1.55,2.3,.25],[-2,6,1.25,.74,-.3],[2,6,1.25,.74,.3]]) {
        c.save(); c.translate(x,y); c.rotate(a); c.scale(w,h);
        const g = c.createRadialGradient(0,0,.76,0,0,1);
        g.addColorStop(0,dark); g.addColorStop(1,'rgba(99,115,134,0)');
        rect(g,-1,-1,2,2); c.restore();
      }
      rect('#77818a',-.6,-8,1.2,2.55);
      rect('#444e57',-.6,-5.46,1.2,.032);
      // Starboard cannon fairing.
      path('#333c44',[[1.1,-1.75],[1.22,-1.74],[1.12,-1.25]]);
      if (eagleJP) {
        // JASDF F-15J red Hinomaru centered mid-wing
        for (const side of [-1, 1]) {
          c.fillStyle = '#c22624'; c.beginPath(); c.arc(side * 3.20, 1.25, 0.36, 0, Math.PI * 2); c.fill();
        }
      }
    }
    if (mustang && !palette) {
      // Classic Tuskegee Airmen "Red Tails" P-51D Mustang:
      // Brushed silver aluminum, crimson red nose & spinner, red tail & wingtips, yellow inner wing bands, olive anti-glare, USAAF star-and-bars.
      rect('#c62022', -1.2, -8, 2.4, 2.75); // Red nose & spinner
      rect('#363e2c', -0.42, -5.25, 0.84, 3.65); // Olive-drab anti-glare strip ahead of canopy
      rect('#c62022', -3.2, 4.15, 6.4, 3.85); // Iconic Red Tail (fin + horizontal stabilizers)
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#f0be28', 1.65, -4.2, 0.62, 4.5); // Yellow inner wing band
        rect('#c62022', 6.45, -4.2, 1.55, 4.5); // Crimson red wingtips
        // USAAF Star-and-Bars insignia centered dead-middle on the Mustang wings (x = 4.20, z = +1.99)
        const cx = 4.20, cy = -1.99;
        rect('#1e3150', cx - 1.05, cy - 0.23, 2.10, 0.46);
        rect('#f2f4f5', cx - 0.98, cy - 0.16, 1.96, 0.32);
        c.fillStyle = '#1e3150'; c.beginPath(); c.arc(cx, cy, 0.56, 0, Math.PI * 2); c.fill();
        path('#f2f4f5', Array.from({length: 10}, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.20 : 0.50;
          return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
        }));
        c.restore();
      }
    }
    if (panther && !palette) {
      // Iconic USMC / US Navy F9F-5 Panther: Glossy Sea Blue, crimson red & white nose band,
      // polished silver wing leading edges, red/white wingtip fuel tank bands, red tail tip & Star-and-Bars!
      rect('#eef2f5', -1.25, -6.42, 2.50, 1.56); // White border around red nose band
      rect('#c82224', -1.25, -6.32, 2.50, 1.36); // Crimson red nose band
      rect('#162642', -1.10, -8.00, 2.20, 1.58); // Dark Glossy Sea Blue nose tip
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        // Polished natural-aluminum silver leading edge along wings & intake lips
        path('#cdd5dc', [[0.85, -2.05], [2.00, -1.28], [6.85, -0.42], [6.85, -0.04], [2.00, -0.78], [0.85, -1.30]]);
        // Wingtip fuel tank crimson red & white band
        rect('#eef2f5', 6.75, -1.48, 1.05, 0.72);
        rect('#c82224', 6.75, -1.38, 1.05, 0.52);
        c.restore();
      }
      // US Navy Star-and-Bars on port wing
      c.save();
      rect('#eef2f5', -5.40, 0.06, 1.55, 0.28);
      rect('#c82224', -5.36, 0.17, 1.47, 0.07);
      c.fillStyle = '#162642'; c.beginPath(); c.arc(-4.62, 0.20, 0.38, 0, Math.PI * 2); c.fill();
      path('#eef2f5', Array.from({length: 10}, (_, i) => {
        const a = i * Math.PI / 5, r = i % 2 ? 0.14 : 0.35;
        return [-4.62 + Math.sin(a) * r, 0.20 - Math.cos(a) * r];
      }));
      c.restore();
      // White "8MU" wing code on starboard wing
      c.fillStyle = '#eef2f5';
      c.font = 'bold 0.58px sans-serif';
      c.fillText('8MU', 3.45, 0.42);
    }
    if (komet && !palette) {
      // Authentic Luftwaffe Me 163B Komet: RLM 81/82 dark olive-green upper camo + mottled tail + Balkenkreuz
      for (const [x,y,w,h,a] of [[-2.4,0.4,2.8,1.5,-0.35],[2.6,0.9,2.7,1.4,0.35],[0,-1.2,1.5,2.4,0.1]]) {
        c.save(); c.translate(x,y); c.rotate(a); c.scale(w,h);
        const g = c.createRadialGradient(0,0,0.72,0,0,1);
        g.addColorStop(0, dark); g.addColorStop(1, dark + '00');
        rect(g,-1,-1,2,2); c.restore();
      }
      // Clean solid grey aft tail section (no green-on-grey mottling)
      rect('#aeb7be', -1.2, 2.0, 2.4, 3.6);
      // Crisp Luftwaffe Balkenkreuz on both swept wings
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#eef2f3', 3.45, 0.35, 0.85, 0.30); rect('#eef2f3', 3.72, 0.08, 0.30, 0.85);
        rect('#1a1f24', 3.53, 0.42, 0.69, 0.16); rect('#1a1f24', 3.79, 0.16, 0.16, 0.69);
        c.restore();
      }
    }
    if ((flanker || felon || id === 'f2a') && !palette) {
      // Crisp splinter/wave air-superiority camouflage + white Flanker radome & titanium nacelles.
      for (const [x,y,w,h,a] of [[-1.8,0.8,2.5,1.2,-0.45],[2.1,1.5,2.4,1.15,0.42],
        [0,-2.2,1.3,2.8,0.12],[-2.4,3.6,1.8,0.95,-0.25],[2.2,4.2,1.7,0.9,0.3]]) {
        c.save(); c.translate(x,y); c.rotate(a); c.scale(w,h);
        const g = c.createRadialGradient(0,0,0.72,0,0,1);
        g.addColorStop(0, dark); g.addColorStop(1, dark + '00');
        rect(g,-1,-1,2,2); c.restore();
      }
      if (id === 'f2a') {
        // Bold JASDF maritime two-tone blue & light-blue ocean camouflage patches.
        for (const [x,y,w,h,a] of [[-2.4,1.2,2.4,1.35,-0.35],[2.4,1.6,2.4,1.3,0.38],
          [0,-2.6,1.35,2.6,0.1],[-1.9,4.2,1.9,1.1,-0.2],[2.0,4.4,1.8,1.05,0.25],[0,1.2,1.4,1.8,-0.15]]) {
          c.save(); c.translate(x,y); c.rotate(a); c.scale(w,h);
          const g = c.createRadialGradient(0,0,0.82,0,0,1);
          g.addColorStop(0, dark); g.addColorStop(1, dark + '00');
          rect(g,-1,-1,2,2); c.restore();
        }
        rect('#232c36', -0.65, -8, 1.3, 2.35);
      } else if (flanker) {
        if (!j16 && !j15) {
          // Large asymmetric fields with stepped edges, sampled in aircraft space.
          const cobalt = hasSticker('flanker') && ink !== '#f5ce38' ? ink : '#07569a';
          const sky = '#36a8db', ice = '#88cfea', white = '#e6ece8';
          rect(sky,-8,-8,16,16);
          const patches = [
            [white,0,-5.28,1.2,.49], [white,-.32,-1.36,1.3,.54],
            [cobalt,.49,-2.92,.66,1.83], [ice,-.73,-2.89,.52,1.4],
            [white,-2.66,1.48,.84,1.57], [white,2.28,1.66,.91,1.59],
            [cobalt,-1.44,1.99,1.02,1.6], [cobalt,1.03,1.11,.89,1.22],
            [ice,.03,2.6,.56,1.94], [cobalt,-3.92,2.74,1.38,.74],
            [cobalt,3.45,3.1,1.09,.62], [white,4.73,3.24,.64,1.11],
            [white,-2.67,5.98,.88,.69], [cobalt,1.98,5.45,1.03,.91],
            [white,3.15,6.28,.84,.79], [cobalt,0,6.3,.49,.99],
            [white,-6.76,4.26,1.4,.55], [white,6.76,4.26,1.4,.55],
            [cobalt,6.76,6.06,1.22,.61], [cobalt,-6.76,6.06,1.22,.61]
          ];
          const cell = .076;
          for (const [color,cx,cy,rx,ry] of patches) {
            for (let i=Math.floor((cx-rx*1.3)/cell); i<=(cx+rx*1.3)/cell; i++) {
              for (let j=Math.floor((cy-ry*1.3)/cell); j<=(cy+ry*1.3)/cell; j++) {
                const x=i*cell, y=j*cell;
                const edge = .16*Math.sin(i*.68+j*.33)+.1*Math.cos(j*1.1-i*.4)+.09*Math.sin(i*43+j*71);
                if (Math.hypot((x-cx)/rx,(y-cy)/ry)<1+edge) rect(color,x,y,cell+.004,cell+.004);
              }
            }
          }
          rect('#a7b1b3',-.65,-8,1.3,2.65);
          rect('#53646a',-.65,-5.36,1.3,.025);
          for (const side of [-1,1]) {
            c.save(); c.scale(side,1);
            path('#164d6770',[[1.51,-.21],[4.95,2.78]],.017);
            path('#153f5377',[[1.46,2.99],[4.96,3.8]],.019);
            path('#153f5377',[[1.61,-.09],[1.61,3.41]],.019);
            c.restore();
          }
        } else {
          // Flanker radome: crisp white on J-15, dark tactical gray on PLAAF J-16
          rect(j16 ? '#323a42' : '#dde3e7', -0.75, -8, 1.5, 2.85);
          rect('#586a78', -0.75, -5.16, 1.5, 0.05);
        }
        // Bare heat-tinted titanium engine nacelles at aft (z=-6.2..-3.6)
        for (const side of [-1, 1]) {
          rect('#4e545c', side > 0 ? 0.35 : -1.25, 3.6, 0.90, 2.8);
          rect('#343940', side > 0 ? 0.42 : -1.18, 5.4, 0.76, 1.1);
          if (id === 'su27') continue;
          c.save(); c.scale(side, 1);
          rect('#d8a928', 2.72, 1.08, 1.04, 0.22);
          rect('#c22420', 2.76, 1.12, 0.96, 0.14);
          path('#b82420', Array.from({length: 10}, (_, i) => {
            const a = i * Math.PI / 5, r = i % 2 ? 0.18 : 0.44;
            return [3.24 + Math.sin(a) * r, 1.19 - Math.cos(a) * r];
          }));
          c.restore();
        }
      } else {
        // Su-57 plan view. Each strip runs aft from the digital leading
        // boundary to the trailing boundary, in normalized aircraft units.
        const pale = '#e3dfd6';
        const slate = '#505b65';
        rect(pale,-8,-8,16,16);
        rect(slate,-.42,-6.02,.84,12.38);
        for (const side of [-1,1]) {
          c.save();
          c.scale(side,1);
          // Gray nose and narrow stepped shoulders alongside the cockpit.
          rect('#a7a6a3',0,-7.6,.72,1.63);
          for (const [x,front,rear] of [[.42,-5.59,6.08],[.5,-5.12,5.95],
            [.58,-4.42,5.94],[.66,-3.21,5.86],[.74,-2.04,5.8]]) {
            rect(slate,x,front,.084,rear-front);
          }
          for (const [x,y,w,h] of [[.29,-6.08,.09,.31],[.45,-5.28,.1,.26],
            [.54,-4.86,.08,.23],[.63,-3.88,.08,.52],[.51,-2.63,.09,.34],
            [.69,-2.44,.1,.55],[.8,-1.88,.08,.35]]) {
            rect(x===.51 ? pale : slate,x,y,w,h);
          }
          // The broken edge broadens into a dark, swept inner wing.
          const front = [-1.15,-.39,-.98,-.51,-.32,.02,-.06,.29,.8,.62,
            1.14,.94,1.36,1.59,1.21,1.72,2.09,1.86,2.39,2.16,2.64,
            2.85,2.38,2.94,2.69,3.13,3.26,2.96,3.38,3.53,3.91];
          for (let i=0;i<front.length;i++) {
            const x=.82+i*.11;
            const start=front[i]+(side<0 ? .09*Math.sin(i*2.3) : 0);
            const end=x<1.76 ? 5.74 : 4.35-.27*(x-2.65)+.12*Math.cos(i*2);
            if (end>start) rect(slate,x,start,.114,end-start);
            if (i%4===1) rect(slate,x,start-.36,.085,.23);
            if (i%5===3) rect(pale,x,start+.12,.084,.26);
          }
          // Narrow gray leading-edge strips and pale outer stabilizers.
          path('#797c80',[[.62,-2.72],[1.71,-1.16],[1.94,-.48],[.74,-2.11]]);
          path('#757a7e',[[2.19,.25],[4.65,3.17],[4.41,3.1],[2.16,.55]]);
          for (const [x,y,w,h] of [[1.63,4.53,.34,1.09],[1.91,4.91,.18,.8],
            [2.09,5.12,.16,.41],[2.24,5.34,.14,.34],[1.72,5.79,.14,.23]]) {
            rect(slate,x,y,w,h);
          }
          rect('#45494c',.56,5.35,.88,1.24);
          rect('#81817d',.56,5.34,.88,.08);
          rect('#aaa9a6',0,6.55,.51,1.04);
          rect(slate,0,6.3,.21,.26);
          rect(slate,.31,6.29,.09,.16);
          c.restore();
        }
      }
    }
    if ((viper || dragon) && !palette) {
      if (dragon) {
        // J-20 angular two-tone stealth splinter camo + light RAM leading edges
        for (const [x,y,w,h,a] of [[-1.8,0.6,2.2,1.3,-0.4],[2.0,1.2,2.2,1.2,0.4],[0,-1.8,1.2,2.6,0.1]]) {
          c.save(); c.translate(x,y); c.rotate(a); c.scale(w,h);
          rect(light + '88', -0.9, -0.9, 1.8, 1.8); c.restore();
        }
      } else if (id === 'f16') {
        // USAF F-16 two-tone Viper gray dorsal camo
        rect(dark, -1.1, -4.5, 2.2, 8.5);
        for (const side of [-1, 1]) {
          c.save(); c.scale(side, 1);
          path(dark + 'cc', [[1.1, -1.2], [4.6, 1.8], [4.6, 3.2], [1.1, 2.6]]);
          c.restore();
        }
      }
      rect('#343b42', -0.6, -8, 1.2, 2.25);
    }
    if (f35 && !palette) {
      // Authentic F-35 Have Glass V stealth paint matching photo:
      // Slightly lighter matte radome with sawtooth seam, iconic light-gray RAM tape grids on dorsal spine & intake humps,
      // white/dark dorsal aerial refueling slipway behind canopy, and light-gray leading/trailing RAM edges.
      rect('#787e84', -0.78, -8, 1.56, 2.35); // Lighter Have Glass nose radome
      // Sawtooth RAM seam at base of radome
      for (let i = -3; i <= 3; i++) path(light, [[i * 0.22 - 0.11, -5.65], [i * 0.22, -5.42], [i * 0.22 + 0.11, -5.65]]);
      // Iconic white & dark-chevron aerial refueling receptacle slipway on dorsal spine behind canopy
      rect('#e4e7ea', -0.34, -1.65, 0.68, 0.52);
      rect('#2c3238', -0.22, -1.56, 0.44, 0.34);
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        path('#e4e7ea', [[0.20, -1.62], [0.44, -1.20], [0.34, -1.16], [0.14, -1.55]]);
        // Dorsal spine horizontal & chevron RAM tape ribs
        for (let r = 0; r < 6; r++) {
          const ry = -0.85 + r * 0.62;
          rect(light + 'cc', 0.08, ry, 0.58, 0.10);
          rect(light + 'bb', 0.68, ry + 0.18, 0.56, 0.09);
        }
        // Geometric RAM tape boxes along upper intake humps & spine rails
        c.strokeStyle = light + 'dd'; c.lineWidth = 0.09;
        c.strokeRect(0.62, -2.85, 0.58, 1.35);
        c.strokeRect(0.66, -1.15, 0.62, 2.65);
        c.strokeRect(0.72, 1.85, 0.55, 1.85);
        // Light-gray RAM tape along nose chine, wing leading edge, wingtip, trailing flaps & stabilator edges
        path(light + 'dd', [[0.42, -5.35], [0.78, -3.55], [1.22, -2.95], [1.14, -2.82], [0.68, -3.48], [0.34, -5.28]]);
        path(light + 'dd', [[1.18, -1.95], [4.95, 1.35], [4.88, 1.56], [1.14, -1.68]]);
        path(light + 'dd', [[1.28, 2.48], [4.88, 2.86], [4.86, 3.06], [1.26, 2.68]]);
        rect(light + 'dd', 4.70, 1.38, 0.24, 1.66); // Wingtip RAM border
        path(light + 'cc', [[1.25, 4.35], [3.35, 5.15], [3.30, 5.34], [1.22, 4.54]]); // Tailplane RAM edge
        // Nation wing markings centered mid-wing
        if (id === 'f35j') {
          c.fillStyle = '#b82a28'; c.beginPath(); c.arc(3.25, 1.55, 0.32, 0, Math.PI * 2); c.fill();
        } else if (id === 'f35g') {
          rect('#dfe4e8', 2.98, 1.44, 0.52, 0.22); rect('#dfe4e8', 3.13, 1.29, 0.22, 0.52);
          rect('#1f2429', 3.04, 1.49, 0.40, 0.12); rect('#1f2429', 3.18, 1.35, 0.12, 0.40);
        } else {
          // Low-vis RAF/USAF stealth roundel
          c.fillStyle = '#cfd5db'; c.beginPath(); c.arc(3.25, 1.55, 0.34, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#5c636a'; c.beginPath(); c.arc(3.25, 1.55, 0.18, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (fishbed && !palette) {
      rect(light + '48', -.48, -5.6, .96, 9.2);
      rect('#315c38', -.62, -7.80, 1.24, 2.25);
    }
    if ((warthog || rafale || typhoon || gripen || fulcrum) && !palette) {
      // Rich two-tone military camouflage / panel contrast + radome + nation markings (never one solid color!)
      for (const [x,y,w,h,a] of [[-2.0,0.6,2.4,1.3,-0.4],[2.2,1.4,2.3,1.2,0.38],[0,-2.0,1.2,2.6,0.12],[-2.2,3.8,1.7,1.0,-0.25],[2.0,4.0,1.6,0.95,0.3]]) {
        c.save(); c.translate(x,y); c.rotate(a); c.scale(w,h);
        const g = c.createRadialGradient(0,0,0.75,0,0,1);
        g.addColorStop(0, dark); g.addColorStop(1, dark + '00');
        rect(g,-1,-1,2,2); c.restore();
      }
      if (warthog) {
        rect('#272e34', -0.42, -7.2, 0.84, 3.1);
      } else if (fulcrum) {
        rect('#353d44', -0.68, -8, 1.36, 2.45);
        rect('#58636d', -0.68, -5.56, 1.36, 0.05);
        for (const side of [-1, 1]) {
          rect('#525860', side > 0 ? 0.35 : -1.18, 3.6, 0.83, 2.7);
          rect('#393e45', side > 0 ? 0.42 : -1.11, 5.3, 0.69, 1.1);
        }
      } else if (!me262) {
        rect('#323a42', -0.62, -8, 1.24, 2.2);
      }
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        if (rafale) {
          // Placed cleanly on the outer delta wing (clear of both inner drop tanks x=2.1 and mid pylons x=3.2)
          c.fillStyle = '#1e3e7a'; c.beginPath(); c.arc(3.85, 2.55, 0.36, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#eef2f5'; c.beginPath(); c.arc(3.85, 2.55, 0.24, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#c42b28'; c.beginPath(); c.arc(3.85, 2.55, 0.12, 0, Math.PI * 2); c.fill();
        } else if (id === 'typhoonuk') {
          c.fillStyle = '#1f3a68'; c.beginPath(); c.arc(3.10, 1.25, 0.38, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#eef2f5'; c.beginPath(); c.arc(3.10, 1.25, 0.25, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#b82a28'; c.beginPath(); c.arc(3.10, 1.25, 0.13, 0, Math.PI * 2); c.fill();
        } else if (id === 'typhoon' || id === 'mig29g') {
          const wy = 1.15;
          rect('#e6eaec', 2.82, wy - 0.11, 0.56, 0.22); rect('#e6eaec', 2.99, wy - 0.28, 0.22, 0.56);
          rect('#1c2024', 2.88, wy - 0.06, 0.44, 0.12); rect('#1c2024', 3.04, wy - 0.22, 0.12, 0.44);
        } else if (fulcrum) {
          const wy = 1.18;
          path('#b82420', Array.from({length: 10}, (_, i) => {
            const a = i * Math.PI / 5, r = i % 2 ? 0.20 : 0.48;
            return [3.10 + Math.sin(a) * r, wy - Math.cos(a) * r];
          }));
        }
        c.restore();
      }
    }
    if (me262 && !palette) {
      // Authentic WWII Luftwaffe Me 262A-1a: RLM 81/82 dark olive-green & brown-violet splinter camo,
      // pale RLM 76 fuselage mottling, yellow Reich-defense nose tip, bare gunmetal Jumo 004 engine nacelles, and outer-wing Balkenkreuz.
      for (const pts of [
        [[-7.5, -2.5], [-1.2, -3.2], [-2.0, 2.2], [-7.5, 3.0]],
        [[1.0, -2.8], [7.5, -1.6], [7.5, 2.6], [1.6, 1.8]],
        [[-1.1, -5.2], [1.1, -5.2], [1.3, 1.4], [-1.3, 0.6]],
        [[-3.6, 4.2], [3.6, 4.2], [3.6, 6.8], [-3.6, 6.8]],
      ]) path('#3b4632', pts);
      for (const pts of [
        [[-5.8, -0.8], [-2.2, -1.4], [-2.8, 1.8], [-6.2, 2.0]],
        [[2.4, -1.2], [6.4, -0.4], [5.8, 2.2], [2.0, 1.5]],
        [[-0.8, 0.6], [0.9, 1.2], [0.8, 4.5], [-0.9, 4.0]],
      ]) path('#5a503c', pts);
      // Subtle RLM 76 pale sky-blue mottling dots along mid/rear fuselage
      for (const [mx, my, mr] of [[-0.55,-2.2,0.28],[0.52,-1.6,0.32],[-0.48,1.8,0.30],[0.45,2.4,0.28],[-0.40,3.6,0.26],[0.42,3.9,0.25]]) {
        c.fillStyle = '#9db0b888'; c.beginPath(); c.arc(mx, my, mr, 0, Math.PI * 2); c.fill();
      }
      // Yellow Reich-defense theater nose band
      rect('#e4b82c', -0.75, -6.38, 1.50, 0.65);
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        // Keep Jumo 004 under-wing engine nacelles clean weathered dark gunmetal/slate (never painted by camo blobs)
        rect('#4a5054', 1.75, -3.55, 0.96, 4.35);
        rect('#2e3338', 1.82, -3.55, 0.82, 0.55); // Dark intake lip
        // Crisp Luftwaffe Balkenkreuz placed cleanly outboard of the Jumo 004 engine nacelles (x = 4.45)
        rect('#eef2f4', 4.05, 0.25, 0.80, 0.28); rect('#eef2f4', 4.31, -0.01, 0.28, 0.80);
        rect('#1a1e22', 4.13, 0.32, 0.64, 0.14); rect('#1a1e22', 4.38, 0.07, 0.14, 0.64);
        c.restore();
      }
    }
    if (dragon && !palette) {
      // Chengdu J-20 Mighty Dragon: PLAAF low-vis tactical splinter stealth camo + pale ghost-gray RAM leading/trailing-edge borders!
      rect('#6f7982', -8, -8, 16, 16);
      // Darker tactical stealth splinter patches (matches J-20 reference photos)
      path('#4b545e', [[-1.6, -5.2], [1.4, -4.6], [2.2, -1.2], [-0.8, -0.4], [-2.2, -2.5]]);
      path('#4b545e', [[-5.2, 1.0], [-1.8, 0.2], [-1.2, 4.4], [-4.8, 4.8]]);
      path('#4b545e', [[1.5, -0.4], [5.1, 1.6], [4.6, 5.1], [1.2, 3.8]]);
      rect('#555f69', -0.95, -7.8, 1.9, 2.35); // Darker stealth radome
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        // Signature pale ghost-gray RAM borders on canards, DSI lips & delta wing edges!
        path('#cad3da', [[0.92, -3.40], [2.92, -1.52], [2.85, -1.22], [0.92, -3.05]]);
        path('#cad3da', [[1.10, -1.15], [5.30, 3.35], [5.20, 3.65], [1.10, -0.80]]);
        path('#cad3da', [[1.20, 4.55], [5.25, 5.25], [5.25, 5.00], [1.20, 4.30]]);
        // Low-vis outlined PLAAF wing star-and-bar
        c.strokeStyle = '#d4dce2aa'; c.lineWidth = 0.05;
        c.strokeRect(2.55, 2.45, 1.45, 0.24);
        c.restore();
      }
    }
    if (j15 && !palette) {
      // Shenyang J-15 Flying Shark: PLAN Naval light blue-gray, darker radome, titanium aft nacelles & red-gold PLAAF wing stars!
      rect('#96a6b0', -8, -8, 16, 16);
      rect('#b4c2ca88', -0.9, -4.5, 1.8, 9.2);
      rect('#687680', -0.85, -7.6, 1.7, 2.15); // Darker naval radome
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#4b5258', 0.45, 4.85, 0.95, 1.75); // Bare titanium AL-31F rear engine shroud
        // Crisp red & gold PLANAF wing star-and-bar
        rect('#f2c82e', 2.45, 1.25, 1.55, 0.28);
        rect('#d42420', 2.50, 1.29, 1.45, 0.20);
        path('#d42420', Array.from({ length: 10 }, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.14 : 0.36;
          return [3.22 + Math.sin(a) * r, 1.39 - Math.cos(a) * r];
        }));
        c.restore();
      }
    }
    if (j16 && !palette) {
      // Shenyang J-16: modern PLAAF low-vis tactical slate-gray, darker radome, dark titanium aft nacelles & low-vis wing stars!
      rect('#7c8791', -8, -8, 16, 16);
      rect('#9aa5af77', -0.95, -4.5, 1.9, 9.2);
      rect('#555f68', -0.85, -7.6, 1.7, 2.25); // Medium-dark tactical radome
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#464c52', 0.45, 4.85, 0.95, 1.75); // Bare titanium rear engine shroud
        // Low-visibility outlined PLAAF wing star-and-bar
        c.strokeStyle = '#c4cdd4aa'; c.lineWidth = 0.055;
        c.strokeRect(2.50, 1.30, 1.45, 0.24);
        c.restore();
      }
    }
    if (j10 && !palette) {
      // Chengdu J-10 Vigorous Dragon: PLAAF light air-superiority blue-gray, sharp matte-black pointed radome,
      // dark titanium rear AL-31FN/WS-10B nozzle collar, and bright red-gold PLAAF wing star-and-bar insignia.
      rect('#a8b5be', -8, -8, 16, 16);
      rect('#c2ced688', -0.85, -4.4, 1.7, 9.4); // Subtle dorsal fuselage gleam
      rect('#1b2026', -0.95, -7.8, 1.9, 2.85); // Iconic sharp matte-black radome
      rect('#42484e', -0.90, 5.75, 1.8, 1.35); // Dark metallic exhaust shroud
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#8e9ca666', 1.15, 0.5, 3.6, 3.6); // Subtle wing panel tone
        // Crisp red & gold PLAAF wing star-and-bar
        rect('#f2c82e', 2.25, 2.52, 1.40, 0.26);
        rect('#d42420', 2.30, 2.56, 1.30, 0.18);
        path('#d42420', Array.from({ length: 10 }, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.13 : 0.34;
          return [2.95 + Math.sin(a) * r, 2.65 - Math.cos(a) * r];
        }));
        c.restore();
      }
    }
    if (j5 && !palette) {
      // Shenyang J-5 (MiG-17F): polished PLAAF bare-metal silver aluminum, dark anti-glare strip,
      // bold red nose bort "063", and bright red-gold Chinese star-and-bar wing insignia.
      rect('#cdd6de', -8, -8, 16, 16);
      rect('#e4ebf088', -0.85, -5.6, 1.7, 11.4); // Bright brushed aluminum dorsal gleam
      rect('#505860', -0.42, -5.55, 0.84, 1.25); // Anti-glare strip ahead of windscreen
      rect('#454c54', -0.85, 5.55, 1.7, 1.10); // Dark metallic VK-1F rear nozzle collar
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#b3bec866', 1.15, -1.5, 3.8, 3.2);
        // Red tactical nose bort number "063"
        c.fillStyle = '#c42420'; c.font = 'bold 0.38px sans-serif';
        c.fillText('063', 0.44, -4.35);
        // Crisp red & gold PLAAF wing star-and-bar
        const cx = 3.45, cy = 1.45;
        rect('#f2c82e', cx - 0.72, cy - 0.14, 1.44, 0.28);
        rect('#d42420', cx - 0.67, cy - 0.10, 1.34, 0.20);
        path('#d42420', Array.from({ length: 10 }, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.14 : 0.36;
          return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
        }));
        c.restore();
      }
    }
    if (warhawk && !palette) {
      // Curtiss P-40 Warhawk (China): olive-drab camo, bright red nose spinner, yellow wing ID bands, and Chinese star-and-bar insignia.
      rect('#465239', -8, -8, 16, 16);
      path('#37422c', [[-6.8, -2.8], [-2.0, -2.4], [-1.5, 0.4], [-6.2, 0.8]]);
      path('#37422c', [[1.8, -2.6], [6.8, -1.8], [6.4, 0.6], [2.2, 0.2]]);
      path('#5a6648', [[-1.6, 0.4], [1.6, 0.8], [1.5, 4.8], [-1.5, 4.6]]);
      rect('#c82222', -0.95, -6.6, 1.9, 1.55); // Iconic bright red P-40 spinner
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#e8be2c', 2.65, -2.95, 0.42, 2.75); // Yellow wing identification band
        // Crisp red & gold Chinese wing star-and-bar insignia
        const cx = 4.55, cy = -1.56;
        rect('#f2c82e', cx - 0.84, cy - 0.16, 1.68, 0.32);
        rect('#d42420', cx - 0.78, cy - 0.11, 1.56, 0.22);
        path('#d42420', Array.from({ length: 10 }, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.17 : 0.44;
          return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
        }));
        c.restore();
      }
    }
    if (gustav && !palette) {
      // Messerschmitt Bf 109: iconic RLM 74/75 green-gray splinter camo, bright RLM 04 yellow nose & tail band, and Balkenkreuz crosses.
      rect('#6e7c66', -8, -8, 16, 16);
      // Splinter dark green-gray patches across wings & fuselage
      path('#485443', [[-7.2, -3.2], [-2.0, -3.0], [-1.6, 0.8], [-5.8, 1.4]]);
      path('#485443', [[1.8, -2.6], [6.8, -2.0], [6.4, 1.2], [2.2, 0.6]]);
      path('#8e9c8c', [[-3.8, -2.8], [-1.0, -2.4], [-0.8, 1.2], [-3.4, 1.6]]);
      path('#8e9c8c', [[3.2, -2.5], [7.2, -2.1], [7.0, 0.8], [3.6, 0.9]]);
      path('#485443', [[-1.6, 1.2], [1.6, 1.5], [1.8, 5.2], [-1.4, 5.4]]);
      rect('#f2c428', -1.25, -6.9, 2.5, 2.65); // Iconic bright RLM 04 yellow nose cowling
      rect('#22262a', -0.65, -7.2, 1.3, 0.65); // Dark spinner tip
      rect('#f2c428', -1.1, 3.65, 2.2, 0.72); // Yellow rear fuselage theater band
      rect('#f2c428', -0.8, 5.45, 1.6, 1.65); // Yellow rudder
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        // Crisp Luftwaffe Balkenkreuz centered dead-middle on Bf 109 wings (x=4.05, z=+2.31)
        const cx = 4.05, cy = -2.31;
        rect('#f0f2f2', cx - 0.72, cy - 0.21, 1.44, 0.42);
        rect('#f0f2f2', cx - 0.21, cy - 0.72, 0.42, 1.44);
        rect('#181b1e', cx - 0.60, cy - 0.13, 1.20, 0.26);
        rect('#181b1e', cx - 0.13, cy - 0.60, 0.26, 1.20);
        // Side-fuselage Balkenkreuz on both sides ahead of the yellow theater band
        const fx = 0.48, fy = 2.55;
        rect('#f0f2f2', fx - 0.26, fy - 0.58, 0.52, 1.16);
        rect('#f0f2f2', fx - 0.14, fy - 0.18, 0.28, 0.36);
        rect('#181b1e', fx - 0.18, fy - 0.48, 0.36, 0.96);
        rect('#181b1e', fx - 0.26, fy - 0.14, 0.52, 0.28);
        c.restore();
      }
    }
    if (wulf && !palette) {
      // Focke-Wulf Fw 190 D-9: deep RLM 82/83 forest-olive & dark green camo, black-white Reich Defense band, yellow rudder & outlined wing Balkenkreuz.
      rect('#495b3d', -8, -8, 16, 16);
      path('#32412a', [[-7.2, -2.8], [-2.2, -2.4], [-1.8, 1.2], [-6.6, 1.6]]);
      path('#32412a', [[2.0, -2.6], [7.0, -1.8], [6.6, 1.4], [2.4, 0.8]]);
      path('#5c6e4e', [[-4.2, -2.5], [-1.2, -2.1], [-1.0, 1.0], [-3.8, 1.4]]);
      rect('#222629', -0.9, -6.5, 1.8, 0.85); // Black-white spiral spinner base
      rect('#f0f2f4', -0.65, -6.3, 1.3, 0.22);
      rect('#f0f2f4', -1.1, 3.25, 2.2, 0.58); // Reich Defense white fuselage band
      rect('#181b1e', -1.1, 3.83, 2.2, 0.42); // Reich Defense black fuselage band
      rect('#f2c024', -0.8, 5.15, 1.6, 1.75); // Yellow rudder
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        // White-outlined late-war Balkenkreuz centered dead-middle on Fw 190 wings (x=4.05, z=+2.70)
        const cx = 4.05, cy = -2.70;
        rect('#eef0f0', cx - 0.74, cy - 0.22, 1.48, 0.44);
        rect('#eef0f0', cx - 0.22, cy - 0.74, 0.44, 1.48);
        rect('#3c4c33', cx - 0.62, cy - 0.13, 1.24, 0.26);
        rect('#3c4c33', cx - 0.13, cy - 0.62, 0.26, 1.24);
        // Side-fuselage Balkenkreuz on both sides ahead of the Reich Defense band
        const fx = 0.50, fy = 2.25;
        rect('#f0f2f2', fx - 0.26, fy - 0.58, 0.52, 1.16);
        rect('#181b1e', fx - 0.18, fy - 0.48, 0.36, 0.96);
        rect('#181b1e', fx - 0.26, fy - 0.14, 0.52, 0.28);
        c.restore();
      }
    }
    if (zero && !palette) {
      // Mitsubishi A6M5 Zero: IJN dark green upper surfaces, matte black radial engine cowling, yellow leading-edge strips & crisp Hinomaru red wing discs.
      rect('#3f513b', -8, -8, 16, 16);
      rect('#1e2226', -1.15, -6.2, 2.3, 1.45); // Matte black Sakae radial cowling
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#e6be2e', 1.45, -3.85, 3.8, 0.22); // Yellow IJN identification leading-edge strip
        c.fillStyle = '#c82028'; c.beginPath(); c.arc(3.85, -2.44, 0.85, 0, Math.PI * 2); c.fill();
        c.restore();
      }
    }
    if (tunnan && !palette) {
      // Saab 29F Tunnan: polished Flygvapnet bare aluminum, bright yellow nose intake band,
      // yellow-ringed blue Three Crowns wing roundels & dark intake collar (matches all 3 reference photos).
      rect('#c4ccd3', -8, -8, 16, 16);
      rect('#dde4ea99', -1.05, -5.0, 2.1, 10.6);
      rect('#f2c82e', -1.1, -5.75, 2.2, 0.65); // Iconic bright yellow nose intake ring
      rect('#2c3238', -0.9, -5.85, 1.8, 0.22); // Dark nose intake lip
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        c.fillStyle = '#f2c82e'; c.beginPath(); c.arc(3.35, 0.45, 0.72, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#1d4f96'; c.beginPath(); c.arc(3.35, 0.45, 0.62, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#f2c82e';
        for (const [cx, cy] of [[3.35, 0.24], [3.16, 0.58], [3.54, 0.58]]) {
          c.beginPath(); c.arc(cx, cy, 0.14, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (ffvs && !palette) {
      // FFVS J 22: Swedish olive-green upper surfaces & Flygvapnet Three Crowns roundels.
      rect('#526048', -8, -8, 16, 16);
      rect('#e6c22e', -0.9, -7.6, 1.8, 0.85);
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        c.fillStyle = '#1f4e96'; c.beginPath(); c.arc(3.6, -0.45, 0.66, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#f2c82e';
        for (const [cx, cy] of [[3.6, -0.66], [3.42, -0.32], [3.78, -0.32]]) {
          c.beginPath(); c.arc(cx, cy, 0.15, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (spitfire && !palette) {
      // Supermarine Spitfire Mk IX: classic RAF Dark Green & Ocean Grey camouflage, yellow leading-edge theater stripes, sky tail band & RAF roundels.
      rect('#526046', -8, -8, 16, 16);
      path('#667176', [[-5.8, -1.8], [-1.2, -2.5], [1.4, -0.8], [-2.2, 1.5], [-6.2, 0.8]]);
      path('#667176', [[1.6, -2.2], [5.8, -1.4], [5.4, 1.2], [2.1, 0.6]]);
      path('#667176', [[-1.6, 2.2], [1.5, 2.6], [1.8, 5.2], [-1.4, 5.4]]);
      rect('#c6d2bd', -1.2, 3.6, 2.4, 0.72); // Classic RAF Sky rear fuselage band
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#e6c22e', 1.55, -3.55, 4.6, 0.24); // Yellow leading-edge theater identification stripe
        // RAF Type C1 wing roundel centered dead-middle on each elliptical wing (x=3.95, z=+2.05)
        for (const [col, r] of [['#1e3a6e', 0.88], ['#f0f2f4', 0.56], ['#c42624', 0.30]]) {
          c.fillStyle = col; c.beginPath(); c.arc(3.95, -2.05, r, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (eeLightning && !palette) {
      // English Electric Lightning F.6: polished bare-metal RAF silver-aluminum, dark metallic intake lip & twin RAF roundels.
      rect('#c4cdd4', -8, -8, 16, 16);
      rect('#dfe6ec99', -0.7, -6.5, 1.4, 12.6);
      rect('#2c333a', -0.75, -7.6, 1.5, 0.55); // Intake lip ring
      rect('#262c32', -0.48, -5.6, 0.96, 1.45); // Anti-glare panel ahead of windshield
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#aeb8c066', 0.95, -2.2, 3.2, 4.8);
        for (const [col, r] of [['#1e3a6e', 0.52], ['#f0f2f4', 0.34], ['#c42624', 0.19]]) {
          c.fillStyle = col; c.beginPath(); c.arc(2.75, 2.35, r, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (bear && !palette) {
      // Tupolev Tu-95 Bear: bright weathered polished silver-aluminum airframe, dark radome chin,
      // engine cowling shadow bands, and crisp Soviet red stars on the swept outer wings.
      rect('#c6cfd7', -8, -8, 16, 16);
      rect('#dce3e988', -0.75, -7.2, 1.5, 14.0); // Polished dorsal fuselage gleam
      rect('#2c333a', -0.65, -7.8, 1.3, 1.25); // Dark nose radar chin
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#aeb7c077', 0.9, -2.5, 4.8, 3.6);
        rect('#7d879088', 1.2, 0.2, 5.2, 0.45); // Flap / spoiler hinge shadow
        // Dark metallic NK-12 nacelle cowling bands
        rect('#3f464e99', 1.55, -3.55, 0.55, 0.85);
        rect('#3f464e99', 3.25, -2.05, 0.50, 0.80);
        // Red star on outer swept wing
        path('#b82420', Array.from({length: 10}, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.16 : 0.42;
          return [5.45 + Math.sin(a) * r, 2.05 - Math.cos(a) * r];
        }));
        c.restore();
      }
    }
    if (frogfoot && !palette) {
      // Sukhoi Su-25 Frogfoot: multi-tone Soviet olive-green, warm sand-tan & dark earth-brown camouflage,
      // tactical red bort "25" on nose cheeks, and red stars on wings.
      rect('#63704d', -8, -8, 16, 16);
      // Warm sand-ochre & dark earth-brown irregular camo blotches (matching reference photos)
      path('#a98c58', [[-2.4, -5.8], [0.8, -5.2], [1.9, -3.2], [-0.4, -2.1], [-2.8, -3.5]]);
      path('#4a4332', [[-1.6, -2.4], [2.6, -1.8], [3.2, 0.8], [0.2, 1.6], [-2.2, 0.2]]);
      path('#a98c58', [[-5.6, -1.2], [-2.2, -1.8], [-1.5, 0.9], [-4.8, 1.7]]);
      path('#a98c58', [[2.0, -0.6], [5.8, -0.2], [5.4, 2.1], [1.8, 1.4]]);
      path('#4a4332', [[-6.2, 0.4], [-3.4, 0.1], [-3.0, 2.2], [-5.9, 2.4]]);
      path('#4a4332', [[3.1, -1.6], [6.2, -0.8], [5.8, 0.9], [2.9, 0.5]]);
      path('#a98c58', [[-1.8, 2.2], [1.6, 2.6], [2.2, 5.4], [-1.2, 5.8]]);
      path('#4a4332', [[-2.6, 4.4], [0.4, 4.1], [0.8, 6.8], [-2.2, 6.9]]);
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#2e332866', 0.95, 1.15, 4.8, 0.36); // Flap/aileron crease
        c.fillStyle = '#c42922'; c.font = 'bold 0.42px sans-serif';
        c.fillText('25', 0.34, -4.15);
        path('#b82420', Array.from({length: 10}, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.16 : 0.40;
          return [4.25 + Math.sin(a) * r, 0.72 - Math.cos(a) * r];
        }));
        c.restore();
      }
    }
    if (spirit && !palette) {
      // Northrop Grumman B-2 Spirit stealth bomber: dark gunship charcoal RAM coating,
      // crisp light-gray radar-absorbent tape panel lines, dark split drag rudders, and red dorsal refueling slipway mark.
      rect('#3f464e', -8, -8, 16, 16);
      rect('#49515a88', -0.9, -5.8, 1.8, 10.6); // Sculpted dorsal cockpit/spine highlight
      rect('#b22d2a', -0.18, -0.55, 0.36, 0.42); // Red aerial refueling receptacle marking behind cockpit
      c.strokeStyle = '#7c879166';
      c.lineWidth = 0.055;
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        // Leading-edge RAM stealth tape seams & inspection hatches
        c.beginPath();
        c.moveTo(0.35, -5.7); c.lineTo(7.35, 2.45);
        c.moveTo(0.95, -4.4); c.lineTo(6.6, 2.95);
        c.moveTo(1.55, -2.5); c.lineTo(1.55, 2.4);
        c.stroke();
        // Darker split drag rudders / elevons along outer wing trailing edges
        path('#292f36', [[5.1, 4.0], [7.55, 6.7], [7.55, 7.25], [5.1, 4.65]]);
        // Subtle low-visibility USAF markings near dorsal deck
        rect('#6b747e55', 0.42, -2.4, 0.32, 0.12);
        c.restore();
      }
    }
    if (mig31 && !palette) {
      // Authentic Soviet MiG-31 Foxhound matching reference: weathered light interceptor blue-gray,
      // medium-dark gray dielectric radome, matte black anti-glare panel ahead of windscreen, red bort #34, and outer-wing red stars.
      rect('#5c646d', -0.72, -8, 1.44, 2.45); // Medium-dark gray dielectric radome
      rect('#1d2227', -0.44, -5.55, 0.88, 1.50); // Matte black anti-glare panel ahead of windscreen
      rect(light + '77', -0.95, -3.5, 1.90, 7.6); // Weathered lighter dorsal spine
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect(light + '66', 1.25, -0.8, 2.1, 3.2);
        rect(dark + '44', 3.35, 0.4, 1.4, 2.4);
        rect(dark + '66', 1.35, 2.45, 3.1, 0.42); // Shadowed flap/aileron band
        // Crisp red tactical bort number "34" on forward nose cheek
        c.fillStyle = '#b82420'; c.font = 'bold 0.34px sans-serif';
        c.fillText('34', 0.48, -4.35);
        // Crisp red star placed cleanly on the mid-outer wing
        path('#b82420', Array.from({length: 10}, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.16 : 0.40;
          return [3.55 + Math.sin(a) * r, 1.30 - Math.cos(a) * r];
        }));
        c.restore();
      }
    }
    if (mig15 && !palette) {
      // Rich multi-tone Soviet brushed silver-aluminum MiG-15bis with realistic panel-by-panel tonal contrast,
      // shadowed wing roots/control surfaces, crisp red intake lip, and red stars.
      rect(dark + '66', -1.05, -5.8, 2.1, 10.6); // Dorsal spine shading
      rect('#b52822', -1.2, -8, 2.4, 0.95); // Red nose intake lip
      rect('#6f7982', -0.95, -7.05, 1.9, 0.14);
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        // Alternating metallic sheet-metal panel shades (just like F-16 multi-gray tonal variation!)
        rect(light + '88', 1.15, -1.6, 2.2, 2.9);
        rect(dark + '77', 3.35, -0.4, 2.3, 2.4);
        rect(dark + '99', 1.25, 1.55, 4.2, 0.52); // Shadowed flap/aileron trailing edge
        rect(dark + '55', 0.85, -2.0, 0.42, 4.2); // Wing-root shadow crease
        rect('#7c869088', 1.1, 4.6, 2.4, 1.4); // Darker horizontal tail panels
        // Red star on wing
        const sx = 4.2, sy = 0.85;
        path('#b82420', Array.from({length: 10}, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.24 : 0.62;
          return [sx + Math.sin(a) * r, sy - Math.cos(a) * r];
        }));
        c.restore();
      }
    }
    // Multi-tone aircraft panel variation & wing-root/control-surface shadow depth on ALL imported jets (like F-16)
    if (raptor && !palette) {
      // Lockheed Martin F-22A Raptor: iconic metallic ghost-silver RAM borders, two-tone organic gunship-gray stealth camo,
      // dorsal refueling slipway hatch, dark F119 vectoring shrouds, and low-vis USAF star-and-bar wing insignia.
      rect('#c6cfd6', -8, -8, 16, 16); // Pale metallic RAM outer edge border
      // Organic darker gunship-gray Raptor stealth camo patches across fuselage, wings & tails
      path('#76808a', [[-1.35, -4.6], [1.35, -4.6], [1.55, 5.2], [-1.55, 5.2]]);
      path('#5b646e', [[-1.10, -2.6], [0.95, -2.1], [1.35, 1.8], [-0.85, 2.4]]);
      path('#5b646e', [[-1.25, 2.6], [1.15, 2.2], [1.20, 5.4], [-1.20, 5.4]]);
      rect('#96a0a8', -0.90, -7.8, 1.80, 2.35); // Metallic silver-gray stealth radome
      // Signature dorsal aerial refueling slipway behind cockpit (visible in photos #1 & #2)
      rect('#222830', -0.26, -0.95, 0.52, 0.90);
      rect('#b4bec6', -0.18, -0.78, 0.36, 0.14);
      rect('#b4bec6', -0.18, -0.46, 0.36, 0.14);
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        // Inner darker stealth camo inside the pale RAM wing & stabilator borders
        path('#68727c', [[1.55, -2.15], [5.15, 1.75], [5.05, 2.15], [1.55, 3.15]]);
        path('#5a636d', [[1.95, -1.25], [4.55, 1.35], [4.15, 2.20], [1.85, 2.65]]);
        path('#6c7680', [[1.48, 4.15], [3.15, 5.85], [3.05, 6.20], [1.48, 6.15]]);
        // Detailed metallic F119 2D thrust-vectoring nozzle paddle texture (slats, hinge rivets, serrated collar & heat-tinted lip)
        rect('#464e56', 0.14, 5.58, 1.00, 1.36);
        rect('#5c6670', 0.28, 5.66, 0.72, 1.18); // Burnished titanium center sheen
        rect('#6d7782aa', 0.42, 5.72, 0.44, 1.04); // Metallic highlight
        // Serrated stealth sawtooth junction at forward nozzle collar (y = 5.62)
        path('#2d333a', [[0.14, 5.58], [0.32, 5.72], [0.50, 5.58], [0.68, 5.72], [0.86, 5.58], [1.04, 5.72], [1.14, 5.64], [1.14, 5.58]]);
        // Longitudinal titanium feather slats & specular seams
        for (const sx of [0.26, 0.44, 0.64, 0.84, 1.00]) {
          rect('#252a30', sx, 5.66, 0.032, 1.24);
          rect('#86909a88', sx + 0.032, 5.68, 0.022, 1.20);
        }
        // Transverse converging-diverging vectoring hinge seam + actuator rivets (y = 6.26)
        rect('#1f242a', 0.14, 6.24, 1.00, 0.055);
        rect('#7e889288', 0.14, 6.295, 1.00, 0.028);
        for (const rx of [0.22, 0.36, 0.54, 0.74, 0.92, 1.06]) {
          rect('#181c20', rx, 6.17, 0.038, 0.038);
          rect('#181c20', rx, 6.34, 0.038, 0.038);
        }
        // Heat-tinted metallic exhaust trailing edge lip (y = 6.72..6.94)
        rect('#343a42', 0.14, 6.70, 1.00, 0.12);
        rect('#23282e', 0.14, 6.82, 1.00, 0.12);
        // Low-visibility pale-gray USAF star-and-bar on outer wing
        const cx = 4.25, cy = 1.65;
        rect('#adb6be', cx - 0.62, cy - 0.12, 1.24, 0.24);
        c.fillStyle = '#5c6670'; c.beginPath(); c.arc(cx, cy, 0.28, 0, Math.PI * 2); c.fill();
        path('#d8dfe4', Array.from({ length: 10 }, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.10 : 0.25;
          return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
        }));
        c.restore();
      }
    }
    if (sabre && !palette) {
      // North American F-86F Sabre: mirror-polished Korean War bare-metal silver aluminum,
      // iconic black-bordered yellow fuselage, outer-wing & vertical-tail identification bands,
      // dark 6x.50-cal nose gun blast panels, anti-glare strip, USAF stencil & star-and-bar (or JASDF Hinomaru on F-86F-40).
      rect('#d0d8df', -8, -8, 16, 16);
      rect('#eef4f9aa', -0.95, -7.2, 1.9, 13.8); // Mirror-polished bare aluminum dorsal gleam
      rect('#22272c', -0.44, -6.15, 0.88, 1.85); // Matte-black anti-glare strip ahead of windscreen
      rect('#3a4046', -0.82, 6.55, 1.64, 1.05); // Dark metallic J47 tailpipe shroud
      // Iconic black-bordered Korean War yellow mid-fuselage band
      rect('#16191d', -1.45, 0.42, 2.90, 1.48);
      rect(sabreJP ? '#f2c422' : '#f4c01a', -1.45, 0.56, 2.90, 1.20);
      // Black-bordered yellow vertical tail band
      rect('#16191d', -0.65, 5.15, 1.30, 1.75);
      rect(sabreJP ? '#f2c422' : '#f4c01a', -0.65, 5.29, 1.30, 1.47);
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        // Subtle polished aluminum wing panel contrast
        rect('#b8c2cc66', 1.35, -0.4, 3.8, 3.2);
        // Iconic black-bordered yellow outer wingtip identification bands (matches all 5 Sabre photos!)
        rect('#16191d', 5.38, 1.15, 2.05, 3.25);
        rect('#f4c01a', 5.52, 1.15, 1.90, 3.25);
        if (sabreJP) {
          // Crisp JASDF Hinomaru red wing discs
          c.fillStyle = '#c82028'; c.beginPath(); c.arc(3.85, 1.35, 0.72, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
      if (!sabreJP) {
        // Classic USAF Sabre asymmetric top markings: "USAF" on starboard wing, star-and-bar on port wing (matches photos #1, #3, #4!)
        c.save();
        c.translate(3.45, 1.10);
        c.rotate(0.42);
        c.fillStyle = '#181c22';
        c.font = 'bold 0.72px sans-serif';
        c.fillText('USAF', -0.95, 0.25);
        c.restore();
        const cx = -3.85, cy = 1.35;
        rect('#1d3560', cx - 1.02, cy - 0.22, 2.04, 0.44);
        rect('#f0f2f4', cx - 0.96, cy - 0.16, 1.92, 0.32);
        rect('#c42624', cx - 0.96, cy - 0.05, 1.92, 0.10);
        c.fillStyle = '#1d3560'; c.beginPath(); c.arc(cx, cy, 0.52, 0, Math.PI * 2); c.fill();
        path('#f0f2f4', Array.from({ length: 10 }, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.18 : 0.46;
          return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
        }));
      }
    }
    if (yak3 && !palette) {
      // Yakovlev Yak-3: iconic bright crimson-red nose & spinner, two-tone Soviet slate-gray & pale blue-gray camo,
      // and white-bordered Soviet red stars on the wings.
      rect('#768286', -8, -8, 16, 16);
      path('#9aa6ac', [[-6.2, -2.5], [-1.5, -2.2], [-1.0, 0.5], [-5.8, 0.8]]);
      path('#9aa6ac', [[1.8, -2.0], [6.2, -1.6], [5.8, 0.6], [2.0, 0.3]]);
      path('#9aa6ac', [[-1.2, 1.2], [1.2, 1.5], [1.2, 4.6], [-1.2, 4.8]]);
      rect('#c82022', -1.05, -6.55, 2.10, 4.15); // Iconic bright red Yak-3 nose & spinner
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        const cx = 3.85, cy = -0.95;
        path('#f2f4f5', Array.from({ length: 10 }, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.25 : 0.66;
          return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
        }));
        path('#c42220', Array.from({ length: 10 }, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.20 : 0.54;
          return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
        }));
        c.restore();
      }
    }
    if (yak9 && !palette) {
      // Yakovlev Yak-9T: iconic WWII Soviet olive-green & jet-black wave camouflage, matte-black spinner, and Soviet red stars.
      rect('#697c44', -8, -8, 16, 16);
      path('#222724', [[-6.6, -2.6], [-2.2, -2.3], [-1.8, 0.6], [-5.6, 0.9]]);
      path('#222724', [[1.6, -2.4], [5.8, -1.7], [5.4, 0.7], [1.9, 0.4]]);
      path('#222724', [[-1.3, -4.8], [1.3, -4.2], [1.4, -1.4], [-1.4, -2.0]]);
      path('#222724', [[-1.4, 1.2], [1.4, 1.6], [1.5, 4.4], [-1.3, 4.0]]);
      path('#222724', [[-2.6, 4.6], [2.6, 4.9], [2.6, 6.2], [-2.6, 6.2]]);
      rect('#1e2226', -0.95, -6.95, 1.90, 1.55); // Matte-black spinner & nose tip
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        const cx = 4.10, cy = -0.95;
        path('#c82220', Array.from({ length: 10 }, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.24 : 0.62;
          return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
        }));
        c.restore();
      }
    }
    if (corsair && !palette) {
      // Vought F4U-4 Corsair: glossy US Navy / Marines Midnight Sea Blue, matte anti-glare strip,
      // white cowling numerals & bright white-and-red US star-and-bar on the outer gull wings.
      rect('#152840', -8, -8, 16, 16);
      rect('#223c5c66', -0.95, -5.6, 1.9, 11.4); // Glossy sea-blue specular sheen
      rect('#111820', -0.46, -5.45, 0.92, 4.10); // Anti-glare cowling strip ahead of windscreen
      rect('#d8dee4', -0.35, -6.35, 0.70, 0.65); // Polished silver hub nose
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#e6eaee', 0.68, -5.25, 0.14, 0.55); // White USMC cowling stripe "11"
        rect('#e6eaee', 0.90, -5.25, 0.14, 0.55);
        // Crisp US Navy white-and-red star-and-bar on the outer inverted gull wing
        const cx = 4.45, cy = -1.48;
        rect('#f0f2f4', cx - 1.05, cy - 0.18, 2.10, 0.36);
        rect('#c82424', cx - 1.05, cy - 0.05, 2.10, 0.10);
        c.fillStyle = '#152840'; c.beginPath(); c.arc(cx, cy, 0.54, 0, Math.PI * 2); c.fill();
        path('#f0f2f4', Array.from({ length: 10 }, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.19 : 0.49;
          return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
        }));
        c.restore();
      }
    }
    if (p38 && !palette) {
      // Lockheed P-38L Lightning: mirror-polished bare-metal silver aluminum, matte-black anti-glare nose & inner nacelles,
      // bright yellow twin boom spinners, D-Day black-and-white invasion stripes, and US star-and-bar wing insignia!
      rect('#ced7df', -8, -8, 16, 16);
      rect('#edf3f899', -0.68, -5.4, 1.36, 7.2); // Polished central gondola gleam
      rect('#1c2126', -0.44, -5.35, 0.88, 3.15); // Matte-black anti-glare nose top
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#edf3f888', 1.95, -4.6, 0.80, 10.2); // Polished twin boom metallic gleam
        rect('#1c2126', 1.85, -4.45, 0.96, 2.65); // Dark olive/black anti-glare inner engine nacelles
        rect('#f4c41c', 1.75, -5.55, 1.20, 1.15); // Bright yellow twin P-38 spinners!
        // Iconic WWII D-Day black-and-white invasion stripes across outer wings & mid-booms (matches photo #6!)
        for (const [sx, sw, col] of [[2.85, 0.34, '#f2f4f6'], [3.19, 0.34, '#181c20'], [3.53, 0.34, '#f2f4f6'], [3.87, 0.34, '#181c20'], [4.21, 0.34, '#f2f4f6']]) {
          rect(col, sx, -2.25, sw, 2.95);
        }
        for (const [sy, sh, col] of [[1.35, 0.34, '#f2f4f6'], [1.69, 0.34, '#181c20'], [2.03, 0.34, '#f2f4f6'], [2.37, 0.34, '#181c20'], [2.71, 0.34, '#f2f4f6']]) {
          rect(col, 1.75, sy, 1.20, sh);
        }
        // Crisp US star-and-bar on outer P-38 wing
        const cx = 5.55, cy = -0.68;
        rect('#1d3560', cx - 0.98, cy - 0.21, 1.96, 0.42);
        rect('#f0f2f4', cx - 0.92, cy - 0.15, 1.84, 0.30);
        c.fillStyle = '#1d3560'; c.beginPath(); c.arc(cx, cy, 0.50, 0, Math.PI * 2); c.fill();
        path('#f0f2f4', Array.from({ length: 10 }, (_, i) => {
          const a = i * Math.PI / 5, r = i % 2 ? 0.18 : 0.44;
          return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
        }));
        c.restore();
      }
    }
    if (mitsuF1 && !palette) {
      // Mitsubishi F-1: JASDF forest-green & warm sand-tan maritime strike camo, black radome & crisp Hinomaru discs.
      rect('#c6ba8c', -8, -8, 16, 16);
      path('#38573b', [[-4.8, -1.8], [-0.8, -2.5], [1.2, 1.5], [-3.8, 3.8]]);
      path('#38573b', [[0.8, -3.5], [4.6, 1.2], [4.2, 3.8], [0.4, 2.2]]);
      path('#2c4430', [[-1.2, 2.6], [1.4, 3.2], [1.8, 6.8], [-1.8, 6.8]]);
      rect('#1b2026', -0.85, -7.9, 1.7, 2.15);
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        c.fillStyle = '#c82028'; c.beginPath(); c.arc(2.85, 2.15, 0.56, 0, Math.PI * 2); c.fill();
        c.restore();
      }
    }
    if (draken && !palette) {
      // Saab 35 Draken: Flygvapnet bare-metal silver / tactical gray double-delta, black radome & Swedish Three Crowns roundels.
      rect('#bcc5cc', -8, -8, 16, 16);
      rect('#d8e0e688', -0.85, -5.4, 1.7, 11.4);
      rect('#1d2228', -0.80, -7.8, 1.6, 2.15);
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        const cx = 3.45, cy = 4.55;
        c.fillStyle = '#f2c82e'; c.beginPath(); c.arc(cx, cy, 0.62, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#1d4f96'; c.beginPath(); c.arc(cx, cy, 0.52, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#f2c82e';
        for (const [tx, ty] of [[cx, cy - 0.18], [cx - 0.16, cy + 0.12], [cx + 0.16, cy + 0.12]]) {
          c.beginPath(); c.arc(tx, ty, 0.12, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (viggen && !palette) {
      // Saab 37 Viggen: iconic Swedish M90 4-tone angular splinter camouflage (green, dark pine, ochre-tan, charcoal) + Three Crowns!
      rect('#4e6635', -8, -8, 16, 16);
      path('#293822', [[-5.6, 1.2], [-1.8, -0.5], [-0.4, 4.2], [-4.8, 5.8]]);
      path('#293822', [[1.2, -2.8], [5.4, 2.5], [4.2, 5.8], [0.8, 2.0]]);
      path('#8e853c', [[-3.8, -2.2], [0.8, -3.5], [2.4, 0.8], [-2.2, 1.5]]);
      path('#8e853c', [[-2.4, 3.2], [2.6, 2.8], [1.8, 6.2], [-1.8, 5.8]]);
      path('#222624', [[-5.2, 3.8], [-2.6, 2.6], [-2.2, 5.6], [-5.0, 5.8]]);
      path('#222624', [[2.4, 3.4], [5.2, 4.2], [4.8, 5.8], [2.0, 5.4]]);
      rect('#1a1f24', -0.90, -7.8, 1.8, 2.15);
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        const cx = 3.55, cy = 4.15;
        c.fillStyle = '#f2c82e'; c.beginPath(); c.arc(cx, cy, 0.62, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#1d4f96'; c.beginPath(); c.arc(cx, cy, 0.52, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#f2c82e';
        for (const [tx, ty] of [[cx, cy - 0.18], [cx - 0.16, cy + 0.12], [cx + 0.16, cy + 0.12]]) {
          c.beginPath(); c.arc(tx, ty, 0.12, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (starfighter && !palette) {
      // Luftwaffe F-104G Starfighter: polished silver-aluminum & dark olive-slate upper panels,
      // matte-black anti-glare nose, day-glo orange wingtip tanks, and German Luftwaffe Iron Crosses on both wings.
      rect('#c6cfd6', -8, -8, 16, 16);
      rect('#e2e9ef88', -0.65, -7.2, 1.3, 14.0);
      rect('#1c2026', -0.40, -7.45, 0.80, 2.65); // Matte-black anti-glare nose strip
      rect('#484e54', -0.75, 5.85, 1.5, 1.55); // Dark scorched J79 rear shroud
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#d8dfe4', 0.65, 0.35, 2.55, 2.95); // Clean light metallic stubby wings
        rect('#e6521e', 3.15, -0.55, 0.68, 5.10); // Classic Luftwaffe day-glo orange wingtip fuel tanks
        // Crisp German Luftwaffe Iron Cross / Balkenkreuz centered on both F-104G wings
        const cx = 1.98, cy = 1.95;
        rect('#f0f2f4', cx - 0.44, cy - 0.14, 0.88, 0.28);
        rect('#f0f2f4', cx - 0.14, cy - 0.44, 0.28, 0.88);
        rect('#181c20', cx - 0.36, cy - 0.08, 0.72, 0.16);
        rect('#181c20', cx - 0.08, cy - 0.36, 0.16, 0.72);
        c.restore();
      }
    }
    if (d520 && !palette) {
      // Dewoitine D.520: classic 1940 Battle of France 3-tone slate-blue, chestnut-brown & olive camo, red spinner & French tricolore roundels!
      rect('#6e8c9c', -8, -8, 16, 16);
      path('#6e4432', [[-6.2, -2.5], [-1.8, -2.0], [-1.2, 0.6], [-5.4, 0.8]]);
      path('#6e4432', [[1.6, -2.4], [5.8, -1.6], [5.4, 0.6], [2.0, 0.3]]);
      path('#566644', [[-1.4, -4.8], [1.4, -4.4], [1.6, 1.4], [-1.4, 1.8]]);
      path('#6e4432', [[-1.2, 2.2], [1.4, 2.5], [1.4, 5.2], [-1.2, 5.0]]);
      rect('#c82224', -0.75, -6.5, 1.5, 1.15); // Red spinner
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        for (const [col, r] of [['#c82428', 0.72], ['#f2f4f6', 0.46], ['#1d428a', 0.24]]) {
          c.fillStyle = col; c.beginPath(); c.arc(3.85, -0.95, r, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (ouragan && !palette) {
      // Dassault MD.450 Ouragan: polished bare-metal silver with bright red-orange nose intake lip & tail + French tricolore roundels!
      rect('#c8d0d8', -8, -8, 16, 16);
      rect('#e6edf299', -0.85, -4.8, 1.7, 9.6);
      rect('#d93c1e', -1.05, -6.0, 2.1, 1.35); // Bright red-orange French nose ring
      rect('#d93c1e', -1.05, 4.45, 2.1, 1.85); // Red-orange tail fin flash
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        for (const [col, r] of [['#c82428', 0.68], ['#f2f4f6', 0.44], ['#1d428a', 0.22]]) {
          c.fillStyle = col; c.beginPath(); c.arc(3.45, 0.15, r, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (mirage3 && !palette) {
      // Dassault Mirage III: classic French two-tone silver-slate delta, sharp black radome & French tricolore wing roundels!
      rect('#8d969e', -8, -8, 16, 16);
      path('#58636c', [[-4.8, 1.8], [-1.2, -1.2], [1.2, 2.8], [-4.4, 5.4]]);
      path('#58636c', [[1.4, -1.8], [4.8, 2.6], [4.4, 5.4], [1.0, 3.2]]);
      rect('#1b2026', -0.85, -7.8, 1.7, 2.25);
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        for (const [col, r] of [['#c82428', 0.62], ['#f2f4f6', 0.40], ['#1d428a', 0.20]]) {
          c.fillStyle = col; c.beginPath(); c.arc(2.95, 3.55, r, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (mirage2000 && !palette) {
      // Dassault Mirage 2000: iconic Armee de l'Air pale blue-gray & steel-blue air-superiority wave camo + French tricolore roundels!
      rect('#c6d2da', -8, -8, 16, 16);
      path('#6b8394', [[-1.6, -5.2], [1.6, -4.8], [2.4, 1.8], [-1.8, 2.4]]);
      path('#6b8394', [[-5.2, 1.2], [-2.2, 0.2], [-1.6, 5.6], [-4.8, 5.6]]);
      path('#6b8394', [[1.8, 0.4], [5.2, 2.2], [4.8, 5.6], [1.6, 4.8]]);
      rect('#5c6670', -0.85, -7.8, 1.7, 2.15); // Medium-gray radome
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        for (const [col, r] of [['#c82428', 0.58], ['#f2f4f6', 0.37], ['#1d428a', 0.19]]) {
          c.fillStyle = col; c.beginPath(); c.arc(3.35, 3.65, r, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (hunter && !palette) {
      // Hawker Hunter F.6: classic RAF Dark Green & Dark Sea Grey camouflage + crisp RAF roundels!
      rect('#44543e', -8, -8, 16, 16);
      path('#68737b', [[-5.4, -1.6], [-1.4, -2.2], [1.2, 1.4], [-4.8, 3.4]]);
      path('#68737b', [[1.6, -1.8], [5.4, 1.4], [4.8, 3.6], [1.4, 2.2]]);
      path('#68737b', [[-1.2, 2.4], [1.2, 2.8], [1.4, 6.2], [-1.2, 6.2]]);
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        for (const [col, r] of [['#1e3a6e', 0.70], ['#f0f2f4', 0.45], ['#c42624', 0.24]]) {
          c.fillStyle = col; c.beginPath(); c.arc(3.35, 1.45, r, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (harrier && !palette) {
      // Sea Harrier FRS.1 (medium-dark sea grey) / BAE Harrier II (darker RAF tactical grey) + RAF roundels!
      rect(baeHarrier ? '#48525a' : '#78848e', -8, -8, 16, 16);
      rect(baeHarrier ? '#5c666e88' : '#929ea888', -0.95, -4.5, 1.9, 9.8);
      rect(baeHarrier ? '#242a30' : '#32383e', -0.80, -7.0, 1.6, 1.45); // Dark radome
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        for (const [col, r] of [['#1e3a6e', 0.56], ['#f0f2f4', 0.36], ['#c42624', 0.19]]) {
          c.fillStyle = col; c.beginPath(); c.arc(2.85, 1.45, r, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (tornado && !palette) {
      // Panavia Tornado ADV: RAF Barley Grey / Light Aircraft Grey air-defense finish, black radome & RAF wing roundels!
      rect('#9ca6ae', -8, -8, 16, 16);
      rect('#b8c2ca88', -1.0, -5.2, 2.0, 11.2);
      rect('#1e2328', -0.85, -7.8, 1.7, 2.05); // Matte-black Foxhunter radome
      rect('#485058', -0.95, 5.85, 1.9, 1.25); // Dark RB199 rear shroud
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        for (const [col, r] of [['#1e3a6e', 0.56], ['#f0f2f4', 0.36], ['#c42624', 0.19]]) {
          c.fillStyle = col; c.beginPath(); c.arc(3.85, 1.25, r, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (canberra && !palette) {
      // English Electric Canberra: High-Speed Silver natural aluminum finish, dark optical nose cap & big RAF Type D wing roundels!
      rect('#bcc4cc', -8, -8, 16, 16);
      rect('#d4dce488', -0.95, -6.2, 1.9, 12.6);
      rect('#2c3238', -0.42, -7.55, 0.84, 0.52); // Dark bomb-aimer optical nose cap
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect('#9ea7b070', 1.75, -3.45, 0.88, 5.75); // Avon nacelle metallic panel sheen
        for (const [col, r] of [['#1e3a6e', 0.92], ['#f0f2f4', 0.60], ['#c42624', 0.31]]) {
          c.fillStyle = col; c.beginPath(); c.arc(4.65, -0.35, r, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    if (!palette && !mustang && !warhawk && !yak3 && !yak9 && !corsair && !p38 && !mitsuF1 && !draken && !viggen && !starfighter && !d520 && !ouragan && !mirage3 && !mirage2000 && !hunter && !harrier && !tornado && !canberra && !panther && !sabre && !komet && !flanker && !felon && !spirit && !bear && !frogfoot && !spitfire && !eeLightning && !tunnan && !ffvs && !zero && !gustav && !wulf && !dragon && !raptor && !j10 && !j5 && !fishbed) {
      rect(dark + '38', -0.95, -4.6, 1.9, 9.2);
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect(light + '34', 1.25, -1.2, 1.65, 3.6);
        rect(dark + '44', 2.90, 0.2, 1.95, 2.9);
        rect(dark + '66', 1.30, 2.75, 3.65, 0.48); // Control surface shadow band
        rect(dark + '48', 0.92, -2.2, 0.34, 6.2); // Wing-root crevice shadow
        c.restore();
      }
    }
    // Apply per-part custom paint colors (Whole Body, Nose, Wings, Flaps, Tail Fin, Rudder) BEFORE stickers so stickers stay crisp on top!
    if (partColors.body) rect(partColors.body, -8, -8, 16, 16);
    if (partColors.wings) {
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect(partColors.wings, 1.15, -2.6, 6.85, 6.2);
        c.restore();
      }
    }
    if (partColors.flaps) {
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        rect(partColors.flaps, 1.20, 2.35, 6.60, 1.35);
        c.restore();
      }
    }
    if (partColors.nose) rect(partColors.nose, -1.25, -8, 2.50, 3.35);
    if (partColors.tailFin) {
      rect(partColors.tailFin, -1.25, 3.85, 2.50, 4.15);
      rect(partColors.tailFin, 5.6, 4.0, 2.4, 4.0);
    }
    if (partColors.rudder) {
      rect(partColors.rudder, -1.05, 5.55, 2.10, 2.45);
      rect(partColors.rudder, 6.8, 4.0, 1.2, 4.0);
    }
    if (id === 'f14') {
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        // Details belong to the wing paint, so the wing itself always occludes them correctly.
        path('#535f694d', [[3.1, -.96], [7.48, .47]], .022);
        path('#49545f65', [[3.1, 1.03], [7.50, 1.13]], .029);
        path('#49545f55', [[4.16, -.56], [4.16, 1.05]], .020);
        path('#49545f55', [[6.48, .17], [6.48, 1.10]], .020);
        rect('#687580', 3.44, .26, .40, .19);
        rect('#a9b4bd', 3.46, .28, .36, .15);
        for (const x of [3.49, 3.77]) rect('#626e79', x, .30, .023, .023);
        rect(side < 0 ? '#c33c37' : '#279477', 7.49, .61, .16, .25);
        rect(side < 0 ? '#f1afa8' : '#9ee1ce', 7.54, .65, .065, .14);
        if (nation === 'USA') {
          const x = 5.25, y = -.04, r = .31;
          rect('#243653', x - .565, y - .125, 1.13, .25);
          rect('#f3f4ef', x - .526, y - .087, 1.052, .174);
          rect('#b73537', x - .526, y - .023, 1.052, .046);
          c.fillStyle = '#243653';
          c.beginPath();
          c.arc(x, y, r, 0, Math.PI * 2);
          c.fill();
          path('#f3f4ef', Array.from({ length: 10 }, (_, i) => {
            const a = i * Math.PI / 5 - Math.PI / 2, size = i % 2 ? .112 : .285;
            return [x + Math.cos(a) * size, y + Math.sin(a) * size];
          }));
        }
        c.restore();
      }
    }
    // Always preserve each aircraft's country insignia on top of custom liveries & part colors!
    if (id !== 'f14' && (fishbed || palette || partColors.body || partColors.wings)) {
      const nation =
        (spitfire || eeLightning || hunter || harrier || tornado || canberra || id === 'typhoonuk' || id === 'f35b') ? 'UK'
        : (rafale || d520 || ouragan || mirage3 || mirage2000) ? 'France'
        : (zero || mitsuF1 || id === 'f86jp' || phantomJP || id === 'f2a' || eagleJP || id === 'f35j') ? 'Japan'
        : (tunnan || ffvs || gripen || draken || viggen) ? 'Sweden'
        : (id === 'j7' || j15 || j16 || dragon || j10 || j5 || warhawk) ? 'China'
        : (gustav || wulf || me262 || komet || starfighter || phantomDE || id === 'mig29g' || id === 'typhoon' || id === 'f35g') ? 'Germany'
        : (mig15 || id === 'mig21' || id === 'mig29' || mig31 || id === 'su27' || felon || bear || frogfoot || yak3 || yak9) ? 'Soviet Union'
        : 'USA';
      const [wx, wy, wr] =
        spitfire ? [3.95, -2.05, 0.85]
        : gustav ? [4.05, -2.31, 0.72]
        : wulf ? [4.05, -2.70, 0.74]
        : zero ? [3.85, -2.44, 0.82]
        : tunnan ? [3.35, 0.45, 0.68]
        : ffvs ? [3.60, -1.15, 0.66]
        : rafale ? [3.85, 2.55, 0.62]
        : bear ? [5.45, 2.05, 0.46]
        : eeLightning ? [2.75, 2.35, 0.52]
        : frogfoot ? [4.25, 0.72, 0.48]
        : spirit ? [3.60, 0.85, 0.52]
        : raptor ? [4.25, 1.65, 0.56]
        : mustang ? [4.20, -1.99, 0.62]
        : corsair ? [4.45, -1.48, 0.66]
        : p38 ? [5.55, -0.68, 0.62]
        : yak3 ? [3.85, -0.95, 0.66]
        : yak9 ? [4.10, -0.95, 0.68]
        : sabre ? [3.85, 1.35, 0.66]
        : mitsuF1 ? [2.85, 2.15, 0.56]
        : draken ? [3.45, 4.55, 0.62]
        : viggen ? [3.55, 4.15, 0.62]
        : starfighter ? [2.05, 2.05, 0.42]
        : d520 ? [3.85, -0.95, 0.68]
        : ouragan ? [3.45, 0.15, 0.66]
        : mirage3 ? [2.95, 3.55, 0.62]
        : mirage2000 ? [3.35, 3.65, 0.58]
        : hunter ? [3.35, 1.45, 0.68]
        : harrier ? [2.85, 1.45, 0.56]
        : tornado ? [3.85, 1.25, 0.56]
        : canberra ? [4.65, -0.35, 0.92]
        : j10 ? [2.95, 2.65, 0.56]
        : j5 ? [3.45, 1.45, 0.58]
        : fishbed ? [2.36, 2.20, 0.32]
        : warhawk ? [4.55, -1.56, 0.64]
        : [3.55, 1.35, 0.58];
      const drawStarAt = (col, sx, sy, r) => path(col, Array.from({ length: 10 }, (_, i) => {
        const a = i * Math.PI / 5, rad = i % 2 ? r * 0.4 : r;
        return [sx + Math.sin(a) * rad, sy - Math.cos(a) * rad];
      }));
      if (fishbed) {
        // Side-projected island for the rebuilt fin. Both sides share the same insignia.
        rect(partColors.tailFin ?? partColors.body ?? base, 4.72, 4.80, 3.28, 3.2);
        if (!palette && !partColors.tailFin && !partColors.body) rect('#435b42', 4.72, 4.80, 3.28, .34);
        if (partColors.rudder) rect(partColors.rudder, 7.08, 4.80, .92, 3.2);
        if (id === 'j7') {
          rect('#f5ce28', 6.19, 5.78, .90, .15);
          rect('#cc2220', 6.24, 5.81, .80, .09);
          drawStarAt('#f5ce28', 6.64, 5.85, .26);
          drawStarAt('#cc2220', 6.64, 5.85, .21);
        } else {
          drawStarAt('#f2f4f5', 6.64, 5.85, .31);
          drawStarAt('#c42220', 6.64, 5.85, .25);
        }
      }
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        if (nation === 'UK') {
          for (const [col, f] of [['#1e3a6e', 1], ['#f0f2f4', 0.64], ['#c42624', 0.34]]) {
            c.fillStyle = col; c.beginPath(); c.arc(wx, wy, wr * f, 0, Math.PI * 2); c.fill();
          }
        } else if (nation === 'France') {
          for (const [col, f] of [['#c82428', 1], ['#f2f4f6', 0.66], ['#1d4696', 0.34]]) {
            c.fillStyle = col; c.beginPath(); c.arc(wx, wy, wr * f, 0, Math.PI * 2); c.fill();
          }
        } else if (nation === 'Japan') {
          c.fillStyle = '#c82028'; c.beginPath(); c.arc(wx, wy, wr, 0, Math.PI * 2); c.fill();
        } else if (nation === 'Sweden') {
          c.fillStyle = '#f2c82e'; c.beginPath(); c.arc(wx, wy, wr * 1.08, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#1d4f96'; c.beginPath(); c.arc(wx, wy, wr * 0.92, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#f2c82e';
          for (const [dx, dy] of [[0, -0.3], [-0.28, 0.2], [0.28, 0.2]]) {
            c.beginPath(); c.arc(wx + dx * wr, wy + dy * wr, wr * 0.22, 0, Math.PI * 2); c.fill();
          }
        } else if (nation === 'Germany') {
          rect('#f0f2f2', wx - wr, wy - wr * 0.30, wr * 2, wr * 0.60);
          rect('#f0f2f2', wx - wr * 0.30, wy - wr, wr * 0.60, wr * 2);
          rect('#181b1e', wx - wr * 0.84, wy - wr * 0.18, wr * 1.68, wr * 0.36);
          rect('#181b1e', wx - wr * 0.18, wy - wr * 0.84, wr * 0.36, wr * 1.68);
        } else if (nation === 'Soviet Union') {
          drawStarAt('#f2f4f5', wx, wy, wr * 1.04);
          drawStarAt('#c42220', wx, wy, wr * 0.84);
        } else if (nation === 'China') {
          rect('#f5ce28', wx - wr * 1.55, wy - wr * 0.32, wr * 3.1, wr * 0.64);
          rect('#cc2220', wx - wr * 1.45, wy - wr * 0.22, wr * 2.9, wr * 0.44);
          drawStarAt('#f5ce28', wx, wy, wr * 1.05);
          drawStarAt('#cc2220', wx, wy, wr * 0.82);
        } else {
          // USA star-and-bar
          rect('#1d3560', wx - wr * 1.6, wy - wr * 0.38, wr * 3.2, wr * 0.76);
          rect('#f0f2f4', wx - wr * 1.48, wy - wr * 0.26, wr * 2.96, wr * 0.52);
          rect('#c42428', wx - wr * 1.48, wy - wr * 0.09, wr * 2.96, wr * 0.18);
          c.fillStyle = '#1d3560'; c.beginPath(); c.arc(wx, wy, wr * 0.78, 0, Math.PI * 2); c.fill();
          drawStarAt('#f0f2f4', wx, wy, wr * 0.70);
        }
        c.restore();
      }
    }
    for (const side of [-1,1]) {
      c.save(); c.scale(side,1);
      // Bare-metal / titanium leading-edge erosion strips along swept wings
      if (!komet && !mustang && !panther && !felon) {
        path('#b8c2ca66', [[1.18, -1.60], [5.15, 2.24], [5.10, 2.38], [1.14, -1.42]]);
      }
      // Crisp 2K structural panel lines, control-surface seams & access hatches
      for (const seam of [[[1.32,-1.4],[5.12,2.32]],[[1.36,2.75],[5.12,3.27]],
        [[1.45,3.06],[5.1,3.58]],[[2.62,.02],[2.62,3.02]],[[1.14,-1.78],[1.14,4.8]],
        [[1.2,5.8],[3.5,6.97]],[[0.55,-4.6],[0.55,3.8]],[[1.20,1.15],[4.65,2.65]]]) path('#1c263088',seam,.016);
      // Subtle hydraulic oil streaks trailing aft from flap hinges & wing roots
      for (const [ox, oy, ol] of [[1.45, 2.78, 0.95], [2.62, 2.92, 0.82], [3.65, 3.12, 0.72], [0.88, 1.40, 1.15]]) {
        const og = c.createLinearGradient(ox, oy, ox, oy + ol);
        og.addColorStop(0, 'rgba(26, 22, 18, 0.34)');
        og.addColorStop(1, 'rgba(26, 22, 18, 0)');
        rect(og, ox - 0.045, oy, 0.09, ol);
      }
      // Aft engine exhaust soot plume darkening near tailpipes
      const sootG = c.createLinearGradient(0, 4.4, 0, 6.8);
      sootG.addColorStop(0, 'rgba(20, 18, 16, 0)');
      sootG.addColorStop(1, 'rgba(18, 16, 15, 0.42)');
      rect(sootG, 0.15, 4.4, 1.15, 2.4);
      // Authentic military maintenance stencils: RESCUE arrow, DANGER ejection-seat triangle & NO STEP warnings
      if (!mustang && !komet && !felon) {
        // Yellow RESCUE arrow on forward fuselage below canopy
        path('#e6b82e', [[0.48, -3.55], [0.66, -3.55], [0.66, -3.48], [0.76, -3.58], [0.66, -3.68], [0.66, -3.61], [0.48, -3.61]]);
        // Red/white DANGER ejection-seat warning triangle
        path('#c82824', [[0.52, -3.22], [0.70, -3.22], [0.61, -3.04]]);
        path('#f0f2f0', [[0.56, -3.20], [0.66, -3.20], [0.61, -3.10]]);
        // Crisp NO STEP stencil boxes on wing flaps & horizontal stabilizers
        c.strokeStyle = '#c82824aa'; c.lineWidth = 0.022;
        c.strokeRect(1.55, 2.48, 0.72, 0.22);
        c.strokeRect(1.55, 5.55, 0.62, 0.20);
        c.fillStyle = '#c82824cc';
        c.font = 'bold 0.13px sans-serif';
        c.fillText('NO STEP', 1.61, 2.64);
        c.fillText('NO STEP', 1.60, 5.70);
      }
      for (let i=0;i<10;i++) rect('#343f48aa',.65,-1.35+i*.054,.36,.023);
      for (let i=0;i<6;i++) rect('#d6daddaa',.44,-2+i*.092,.12,.028);
      if (trim) rect(trim,4.61,-1,.32,5);
      if (activeStickers.length) {
        // On Me 262, keep wing stickers outboard of the under-wing Jumo 004 engine nacelles (x >= 3.25)
        const sxOff = me262 ? 1.35 : 0;
        // Only add the wing accent stripe for classic wing-stripe stickers (NOT Shark Mouth, Flanker Blue, or Pixel Camo!)
        if (activeStickers.some(s => s !== 'shark' && s !== 'flanker' && s !== 'pixelCustom')) {
          rect(ink, 3.92 + sxOff * 0.6, .2, .18, 3.7);
        }
        if (hasSticker('flanker') && id !== 'su27') {
          const fCols = [ink, '#5da4e8', '#8abae8', '#d4dfe8'];
          for (let px = 0; px < 6.2; px += 0.42) {
            for (let py = -5.0; py < 7.0; py += 0.42) {
              const h = Math.abs(Math.sin(px * 12.7 + py * 7.3) * 43758.5) % 1;
              const h2 = Math.abs(Math.sin(px * 4.1 - py * 3.2) * 913.7) % 1;
              if (h > 0.30) {
                rect(fCols[Math.floor(((h + h2) * 0.5) * fCols.length) % fCols.length], px, py, h > 0.72 ? 0.78 : 0.44, h2 > 0.65 ? 0.78 : 0.44);
              }
            }
          }
          rect('#b8c2ca', 0, -8, 0.75, 2.85);
        }
        if (hasSticker('pixelCustom')) {
          const pCols = [ink, '#eef5f8', dark];
          for (let px = 0; px < 6.0; px += 0.46) {
            for (let py = -5.0; py < 6.8; py += 0.46) {
              const h = Math.abs(Math.sin(px * 11.3 + py * 8.1) * 29131.7) % 1;
              if (h > 0.35) rect(pCols[Math.floor(h * pCols.length) % pCols.length], px, py, 0.48, 0.48);
            }
          }
        }
        if (hasSticker('checkered')) {
          for (let i=0;i<7;i++) for (let j=0;j<6;j++)
            rect((i+j)%2 ? ink : '#edf0ed',i*.14,-5.7+j*.14,.145,.145);
        }
        if (hasSticker('invasion')) {
          for (let i=0;i<5;i++) rect(i%2 ? '#20272c' : (ink === '#f5ce38' ? '#eef1ef' : ink), 2 + sxOff + i*.28, -1, .28, 5);
        }
        if (hasSticker('tigers')) {
          for (let i=0;i<9;i++) path(i%2 ? '#202328' : ink,[[1+sxOff+i*.4,4],[1.38+sxOff+i*.4,4],[.75+sxOff+i*.4,-1.85+i*.42]]);
        }
        if (hasSticker('lightning') || hasSticker('ace')) {
          path(ink,[[1.12+sxOff,-1.13],[3.34+sxOff,1.83],[2.91+sxOff,1.69],[4.82+sxOff,3.52],[2.2+sxOff,1.31],[2.71+sxOff,1.49]]);
          if (hasSticker('ace')) rect(ink,0,-5.6,.8,.43);
        }
        if (hasSticker('default')) rect(ink, 0, -4, 0.14, 8);
      }
      c.restore();
    }
    if (felon && !palette) {
      // White keyline around the small burgundy wing stars.
      for (const side of [-1,1]) {
        for (const [radius,color] of [[.284,'#fffdf5'],[.206,'#751929']]) {
          path(color,Array.from({length:10},(_,i)=>{
            const angle=i*Math.PI/5;
            const r=i%2 ? radius*.414 : radius;
            return [side*4.1+Math.sin(angle)*r,3.54-Math.cos(angle)*r];
          }));
        }
      }
    }
    if (id === 'su27') {
      for (const side of [-1,1]) {
        for (const [radius,color] of [[.219,'#ffcf20'],[.127,'#063677']]) {
          c.fillStyle = color;
          c.beginPath();
          c.arc(side*3.69,2.92,radius,0,Math.PI*2);
          c.fill();
        }
      }
    }
    if (hasSticker('shark') || warthog) {
      // ONE unified 100% TRANSPARENT side-profile 2K Shark Mouth decal (ONLY the mouth & eyes, zero background box!)
      // Used identically across ALL aircraft via alpha-masked overlay pass (mat = -2).
      c.clearRect(-7.9, -7.9, 2.8, 1.8);
      path('#c81e1c', [[-7.68, -6.52], [-7.20, -6.96], [-6.48, -7.12], [-5.82, -6.96], [-5.28, -6.34],
                       [-5.54, -6.26], [-6.12, -6.30], [-6.88, -6.38], [-7.34, -6.46]]);
      path('#111518', [[-7.52, -6.52], [-7.12, -6.88], [-6.48, -7.02], [-5.88, -6.86], [-5.42, -6.34],
                       [-5.62, -6.30], [-6.18, -6.34], [-6.88, -6.42], [-7.28, -6.48]]);
      // 8 sharp curved white upper teeth + 6 lower teeth biting into the jet-black mouth
      for (let i = 0; i < 8; i++) {
        const u = i / 7;
        const x0 = -7.36 + u * 1.78;
        const arch = Math.sin(u * Math.PI);
        const yTop = -6.52 - arch * 0.44;
        const yBot = -6.42 + arch * 0.08;
        path('#fafaf6', [[x0 - 0.10, yTop], [x0 + 0.10, yTop], [x0 - 0.04, yTop + 0.16 + arch * 0.18]]);
        if (i >= 1 && i <= 6) {
          const lx = x0 + 0.11;
          path('#fafaf6', [[lx - 0.08, yBot], [lx + 0.08, yBot], [lx + 0.03, yBot - 0.11 - arch * 0.11]]);
        }
      }
      // Narrow slanted fierce white-and-red shark eye above upper lip
      path('#111518', [[-6.55, -7.54], [-6.05, -7.36], [-6.14, -7.28], [-6.58, -7.44]]);
      path('#fafaf6', [[-6.51, -7.51], [-6.09, -7.36], [-6.16, -7.30], [-6.54, -7.44]]);
      path('#c81e1c', [[-6.30, -7.42], [-6.15, -7.36], [-6.19, -7.32], [-6.33, -7.38]]);
    }
    if ((eagle && !eagleJP) || (phantom && !phantomJP && !phantomDE)) {
      // Low-visibility star and bars centered mid-wing (USAF F-15 & F-4E).
      const blue = phantom ? '#192d43' : '#465663';
      const white = phantom ? '#e5e5d9' : light;
      c.save();
      if (phantom) c.translate(.45, -.55);
      else c.translate(.08, -.70);
      rect(blue,-3.93,1.95,1.24,.21);
      rect(white,-3.9,2,1.18,.1);
      if (phantom) rect('#a63630',-3.9,2.033,1.18,.036);
      c.fillStyle=blue; c.beginPath(); c.arc(-3.31,2.055,.3,0,Math.PI*2); c.fill();
      path(white,Array.from({length:10},(_,i)=>{
        const a=i*Math.PI/5, r=i%2?.105:.27;
        return [-3.31+Math.sin(a)*r,2.055-Math.cos(a)*r];
      }));
      c.restore();
      // Tail surfaces use an unused strip at the edge of this atlas.
      rect(base,5.6,4,2.4,4);
      rect(trim ?? (sticker==='none' ? dark : ink),5.6,4.14,2.4,.16);
      c.fillStyle=phantom ? '#171e1b' : '#354452';
      c.font='bold 0.43px sans-serif'; c.fillText(phantom ? 'SP' : 'LN',6.25,4.91);
      c.font='bold 0.18px sans-serif'; c.fillText(phantom ? 'AF  72' : 'AF  84',6.26,5.18);
    }
    cache.set(slot,{key,canvas});
    return canvas;
  };
})();
