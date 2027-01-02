// Su-27 in the game's 15-unit aircraft space. Positive Z points to the nose.
(() => {
  const vertices = [], triangles = [], finUV = {};
  const vertex = p => vertices.push(p) - 1;
  const circle = (count, point) => Array.from({length: count}, (_, i) => {
    const angle = 2 * Math.PI * i / count;
    return vertex(point(Math.cos(angle), Math.sin(angle)));
  });
  function loft(rings, reverse = false, material = 1) {
    const face = (a,b,c,shade) => triangles.push(reverse ? [a,c,b,shade] : [a,b,c,shade]);
    for (let k=1; k<rings.length; k++) {
      const prev = rings[k-1], next = rings[k];
      const shade = typeof material === 'function' ? material(k) : material;
      for (let i=0; i<prev.length; i++) {
        const j = (i+1)%prev.length;
        face(prev[i],prev[j],next[j],shade);
        face(prev[i],next[j],next[i],shade);
      }
    }
    for (const end of [rings[0].slice().reverse(), rings.at(-1)]) {
      for (let i=2;i<end.length;i++) face(end[0],end[i-1],end[i],1);
    }
  }
  // Stations specify longitudinal position, center height and half dimensions.
  function body(x, stations, material = 1, count = 32) {
    loft(stations.map(([z,y,w,h,p=1]) => {
      const curve = t => Math.sign(t)*Math.pow(Math.abs(t),p);
      return circle(count,(u,v)=>[x+w*curve(u),y+h*curve(v),z]);
    }),false,material);
  }
  body(0,[
    [-7.5,-.06,.014,.014],[-7.2,-.05,.21,.16],[-6.1,-.05,.29,.23],
    [-5.25,-.04,.34,.27],[-4.3,0,.53,.31],[-3.45,0,1.17,.34],
    [-2.3,.01,1.39,.38],[-1,.035,1.48,.44],[.15,.05,1.43,.49],
    [1.2,.06,1.02,.51],[2.15,.06,.77,.54],[3.05,.04,.63,.57],
    [3.9,0,.55,.56],[4.7,-.06,.49,.51],[5.35,-.12,.447,.45],
    [5.95,-.18,.405,.41],[6.42,-.23,.33,.33],[6.85,-.28,.215,.21],
    [7.22,-.31,.045,.045],[7.5,-.31,.006,.006]
  ]);
  // Raised spine, single-seat bubble and windscreen bow.
  body(0,[[-3,.24,.09,.08],[-1,.36,.26,.19],[1,.47,.35,.22],
    [2.7,.53,.33,.26],[3.45,.49,.28,.25],[4.2,.38,.18,.12]]);
  body(0,[[2.92,.59,.18,.16],[3.38,.59,.29,.31],[3.88,.56,.31,.4],
    [4.22,.52,.3,.39],[4.27,.52,.3,.38],[4.6,.45,.265,.31],
    [4.96,.34,.18,.17],[5.13,.3,.08,.06]],k=>k===4 ? 1 : -1);
  for (const side of [-1,1]) {
    // Airfoil sections run from the fuselage to the tip with crisp edges.
    function foil(sections) {
      loft(sections.map(([span,front,rear,y,h]) => circle(20,(u,v)=>
        [side*span,y+h*v*(1+.32*u),rear+(front-rear)*(u+1)/2])),side>0);
    }
    foil([[.36,4.12,-3.55,.05,.18],[.7,2.98,-3.6,.06,.19],
      [1.08,1.68,-3.53,.08,.16],[1.43,.55,-3.41,.075,.14],
      [1.64,.27,-3.38,.06,.13],[3.35,-1.17,-3.8,.015,.092],
      [4.95,-2.54,-4.17,-.035,.042]]);
    body(side*4.95,[[-4.27,-.035,.035,.04],[-4.16,-.035,.064,.065],
      [-2.42,-.035,.058,.06],[-2.29,-.035,.015,.02]],1,12);
    foil([[1.03,-3.13,-6.12,-.08,.115],[1.52,-3.64,-6.24,-.1,.1],
      [3.04,-5.57,-6.38,-.28,.046],[3.36,-5.81,-5.89,-.32,.014]]);
    // Paired intake trunks blend from rectangular lips to circular nozzles.
    const x=side*.835;
    body(x,[[-6.17,-.26,.382,.382],[-5.83,-.26,.43,.43],[-5.44,-.26,.45,.45],
      [-5.4,-.26,.475,.475],[-4.65,-.22,.5,.51],[-3.6,-.16,.55,.56],
      [-2.55,-.14,.575,.59],[-1.7,-.23,.57,.54,.72],[-.65,-.38,.54,.5,.46],
      [.42,-.5,.515,.42,.25],[.54,-.51,.515,.41,.2]]);
    body(x,[[.535,-.51,.47,.365,.2],[.55,-.51,.47,.365,.2]],1,24);
    body(side*1.39,[[-6.18,-.03,.05,.07],[-5.6,0,.145,.16],
      [-3.47,.02,.18,.17],[-2.32,.03,.055,.055]],1,16);
    // Closed, tapered fins with separate side texture coordinates.
    const fin = [[-.04,-2.94,-5.96,.115],[.35,-3.32,-5.87,.104],
      [1.98,-4.78,-5.79,.048],[2.25,-5.04,-5.68,.022]];
    loft(fin.map(([y,front,rear,w])=>{
      const ring=circle(20,(u,v)=>[side*(1.395+.052*y+w*u),y,rear+(front-rear)*(1+v)/2]);
      for(const i of ring) finUV[i]=[side*(6.65+(-vertices[i][2]-4.5)*.73)*8,(6.6-y)*8];
      return ring;
    }),side>0);
  }
  const meta = {
    finUV, nozzles:[[-.835,-.26,-6.17,.36],[.835,-.26,-6.17,.36]],
    pylons:[[2.15,-.065,-1.62],[3,-.064,-2.1],[3.8,-.074,-2.7]]
  };
  const vs=window.VectorSkies;
  vs.flightMeshes ??= {};
  vs.flightMeshes.su27Blue=[vertices,triangles,null,meta];
})();
