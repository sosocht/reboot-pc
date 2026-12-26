// Lumière du lieu : reflets et rebonds pris dans la vraie pièce, œil qui s'habitue, clarté du dehors, soleil.
// La pièce et la rue sont photographiées en six faces (une par image) quand la lumière ou les travaux changent ; rien n'est refait sinon.
import * as THREE from 'three';
import { noiseTex } from './textures.js';
import { air } from './street.js';

const N = 256, SPOT = { in:[0,1.6,.3], expo:[-7.9,1.5,0], out:[0,2.4,9.4] }, KEY = .3, POLI = { floor_marble:[.15,2.4], floor_oak:[.22,1.15] }, RAIL = new THREE.Color('#fff3e2'); // sols vernis : la pièce s'y reflète
// Reflets recalés sur les murs : sans cela une fenêtre se reflétait dans le sol comme si elle était à l'infini. Le showroom reprend l'image de la grande salle, étirée à sa taille.
const CHUNK = 'envmap_physical_pars_fragment', LINE = 'textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) )';
const NUIT = [.82,.98,1.34], V = a => `vec3(${a.map(x => x.toFixed(3))})`, A = [-4.5,0,-3.5], B = [4.5,3.12,3.56], A2 = [-11.1,0,-3.5], B2 = [-4.7,3.15,3.56];
if (THREE.ShaderChunk[CHUNK].includes(LINE)) THREE.ShaderChunk[CHUNK] = `#if defined( PIECE ) && defined( USE_ENVMAP )
vec3 dansLaPiece( vec3 d ) { vec3 p = cameraPosition - ( vec4( vViewPosition, 0. ) * viewMatrix ).xyz; if ( p.z > 3.63 ) return d;
#ifdef EXPO
  bool s = true;
#else
  bool s = p.x < -4.62;
#endif
  vec3 a = s ? ${V(A2)} : ${V(A)}, b = s ? ${V(B2)} : ${V(B)};
  p = clamp( p, a+.01, b-.01 ); vec3 t = max( ( a-p )/d, ( b-p )/d ), h = p + d*min( t.x, min( t.y, t.z ) );
#ifdef EXPO
  return h - ${V(SPOT.expo)};
#endif
  if ( s ) h = ( h-a )/( b-a )*${V(B.map((x,i) => x-A[i]))} + ${V(A)}; return h - ${V(SPOT.in)}; }
#endif
`+THREE.ShaderChunk[CHUNK].replace(LINE,`textureLod( envMap, envMapRotation *
#ifdef PIECE
 dansLaPiece( reflectVec )
#else
 reflectVec
#endif
 , roughnessToMip( roughness ) )`).replace('return PI * envMapColor.rgb * envMapIntensity;',`
#ifdef PIECE
 envMapColor.rgb = mix( vec3( dot( envMapColor.rgb, vec3( .2126, .7152, .0722 ) ) ), envMapColor.rgb, .3 ); // rebonds adoucis : sinon le parquet jaunissait le mur vert choisi par le joueur
#endif
 return PI * envMapColor.rgb * envMapIntensity;`);

// Bords d'ombre : cinq lectures fixes au lieu d'un tirage par pixel, qui laissait une trame de points autour de l'établi
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replaceAll('interleavedGradientNoise( gl_FragCoord.xy ) * PI2','.6');

// Murs et sols : le motif ne se répète plus à l'identique, la matière varie d'un endroit à l'autre, et les lampes ne font plus de boules blanches sur un sol poli (leur vrai reflet est dans l'image de la pièce)
const vary = { value:null };
export function vivant(m, floor) {
  m.onBeforeCompile = s => {
    s.uniforms.uBruit = vary; s.vertexShader = 'varying vec3 vMonde;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvMonde = ( modelMatrix * vec4( transformed, 1. ) ).xyz;');
    const old = `vec2 lU = vMapUv; float lK = texture2D( uBruit, lU*.13 ).r*7., lI = floor( lK ); vec2 lA = sin( vec2( 3., 7. )*lI ), lB = sin( vec2( 3., 7. )*( lI+1. ) ), lX = dFdx( lU ), lY = dFdy( lU );
      float lF = fract( lK ); vec4 cA, arm; vec3 nor; if ( lF > .62 ) lA = lB; /* une seule lecture par texture, sauf dans la bande où deux morceaux se fondent */
      cA = textureGrad( map, lU+lA, lX, lY ); arm = textureGrad( roughnessMap, lU+lA, lX, lY ); nor = textureGrad( normalMap, lU+lA, lX, lY ).xyz;
      if ( lF > .38 && lF <= .62 ) { vec4 cB = textureGrad( map, lU+lB, lX, lY ); lF = smoothstep( .42, .58, lF-.05*dot( cA.rgb-cB.rgb, vec3( 1. ) )*( 1.-abs( lF-.5 )/.12 ) ); cA = mix( cA, cB, lF ); arm = mix( arm, textureGrad( roughnessMap, lU+lB, lX, lY ), lF ); nor = mix( nor, textureGrad( normalMap, lU+lB, lX, lY ).xyz, lF ); }
      diffuseColor *= cA; diffuseColor.rgb *= .72+.52*vieN.r+.1*vieN.g;`;
    s.fragmentShader = 'varying vec3 vMonde; uniform sampler2D uBruit;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`vec2 vieU = ${floor ? 'vMonde.xz' : 'vec2( vMonde.x+vMonde.z, vMonde.y )'}; vec4 vieN = vec4( texture2D( uBruit, vieU*.117+.31 ).r, texture2D( uBruit, vieU*.53 ).r, 0., 0. );
#ifdef VIEUX
${old}
#else
#include <map_fragment>
diffuseColor.rgb *= .955+.09*vieN.r;
#endif`)
      .replace('#include <roughnessmap_fragment>',`#ifdef VIEUX
float roughnessFactor = roughness*arm.g*(${floor ? '.62+.62*vieN.g' : '1.'});
#else
#include <roughnessmap_fragment>
roughnessFactor *= .82+.3*vieN.g+.1*vieN.r;
#endif`)
      .replace('#include <metalnessmap_fragment>','#ifdef VIEUX\nfloat metalnessFactor = metalness*arm.b;\n#else\n#include <metalnessmap_fragment>\n#endif')
      .replace('#include <normal_fragment_maps>','#ifdef VIEUX\n'+THREE.ShaderChunk.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv )','nor')+'\n#else\n#include <normal_fragment_maps>\n#endif')
      .replace('#include <aomap_fragment>',THREE.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r','\n#ifdef VIEUX\narm.r\n#else\ntexture2D( aoMap, vAoMapUv ).r\n#endif\n'));
    if (floor) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replace(/#if \( NUM_(SUN|DIR)_LIGHTS > 0 \) && defined\( RE_Direct \)/,x => 'reflectedLight.directSpecular *= smoothstep( .25, .6, material.roughness );\n'+x)+'\nreflectedLight.directSpecular *= smoothstep( .1, .4, material.roughness );'); // le soleil aussi : sur un sol verni il brûlait une boule blanche
    if (floor) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\n#ifdef VERNI\nradiance *= float( VERNI );\n#endif'); // cire et poli : un reflet franc de la pièce
  };
  m.customProgramCacheKey = () => 'vivant'+!!floor; return m;
}
const define = (m, k, on) => { const d = m.defines ??= {}; if ((k in d) === on) return; if (on) d[k] = ''; else delete d[k]; m.needsUpdate = true; };

// Ombres de contact : courtes, et qui s'éteignent en douceur avec la distance. Coupées net, elles laissaient un liseré pointillé dans les coins et derrière les étagères.
export function softAO(ao) {
  ao.updateGtaoMaterial({ radius:.5, distanceExponent:1.5, thickness:.3, scale:1.25, samples:12 }); ao.updatePdMaterial({ lumaPhi:10, depthPhi:.2 });
  const m = ao.gtaoMaterial; m.fragmentShader = m.fragmentShader.replaceAll('if (abs(viewDelta.z) < thickness) {','{ float loin = ( 1.-smoothstep( .3*thickness, thickness, abs( viewDelta.z ) ) )*max( 0., 1.-dot( viewDelta, viewDelta )/( radiusToUse*radiusToUse ) );').replace(/(cosHorizons\.[xy] \+= )max/g,'$1loin*max'); m.needsUpdate = true;
  // Seize tirages en carré de 4 × 4, puis moyenne du même carré : le grain s'annule exactement, sans deuxième flou
  const B = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5], D = new Uint8Array(64); B.forEach((b,i) => { const a = b/16*Math.PI/3; D.set([(Math.cos(a)*.5+.5)*255,(Math.sin(a)*.5+.5)*255,127,B[(i*5+3)%16]*17],i*4); });
  const t = ao.gtaoNoiseTexture = new THREE.DataTexture(D,4,4); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; m.uniforms.tNoise.value = t;
  const p = ao.pdMaterial; p.fragmentShader = p.fragmentShader.replace(/for \(int i = 0; i < SAMPLES; i\+\+\) \{[\s\S]*?\n\t\t\t\}/,'for ( int i = 0; i < 16; i++ ) if ( i != 5 ) denoiseSample( center, viewNormal, viewPos, vUv+vec2( i%4-1, i/4-1 )/resolution, denoised, totalWeight );'); p.needsUpdate = true;
  // Cette ombre est calculée à demi-taille : étalée sur quatre lectures, elle ne dessine plus de dents de scie en haut des murs
  const b = ao.blendMaterial, tap = (x,y) => `texture2D( tDiffuse, vUv+vec2( ${x}, ${y} )/vec2( textureSize( tDiffuse, 0 ) ) )`; b.fragmentShader = b.fragmentShader.replace(/texture2D\(\s*tDiffuse,\s*vUv\s*\)/,`.25*( ${tap('.75','.25')}+${tap('-.25','.75')}+${tap('-.75','-.25')}+${tap('.25','-.75')} )`); b.needsUpdate = true;
}
// Écran ordinaire : les bords très contrastés (vitrine, bandeau lumineux) gardaient des marches d'escalier malgré l'antialias. Arêtes lissées pendant l'étalonnage, sans passe de plus. px nul : écran fin, rien à faire.
export const LISSE = [`uniform vec2 px;
vec3 oeil( vec2 u ) { vec3 c = max( texture2D( tDiffuse, u ).rgb, 0. )*toneMappingExposure; return sqrt( c/( 1.+c ) ); }
float lu( vec3 c ) { return dot( c, vec3( .299, .587, .114 ) ); }
vec3 lisse( vec3 brut ) { if ( px.x == 0. ) return brut; vec3 m = max( brut, 0. )*toneMappingExposure; m = sqrt( m/( 1.+m ) );
  float M = lu( m ), a = lu( oeil( vUv+vec2( -.5, -.5 )*px ) ), b = lu( oeil( vUv+vec2( .5, -.5 )*px ) ), c = lu( oeil( vUv+vec2( -.5, .5 )*px ) ), d = lu( oeil( vUv+vec2( .5, .5 )*px ) ), lo = min( M, min( min( a, b ), min( c, d ) ) ), hi = max( M, max( max( a, b ), max( c, d ) ) );
  if ( hi-lo < max( .09, hi*.2 ) ) return brut;
  vec2 e = vec2( ( c+d )-( a+b ), ( a+c )-( b+d ) ); e = clamp( e/( min( abs( e.x ), abs( e.y ) )+max( ( a+b+c+d )*.03125, .0078 ) ), -8., 8. )*px;
  vec3 A = .5*( oeil( vUv-e/6. )+oeil( vUv+e/6. ) ), B = A*.5+.25*( oeil( vUv-e*.5 )+oeil( vUv+e*.5 ) ); float L = lu( B ); m = mix( m, L < lo || L > hi ? A : B, .7 ); m *= m; return m/max( 1.-m, .004 )/toneMappingExposure; }`, 'gl_FragColor.rgb = lisse( gl_FragColor.rgb );'];

export class Ambience {
  constructor(renderer, scene, garage, env) {
    Object.assign(this,{ r:renderer, scene, g:garage, env, on:false, jobs:[], eye:1, want:1, sig:'', gain:1, seen:new WeakSet() }); vary.value = noiseTex();
    vivant(garage.mWall,false); vivant(garage.mFloor,true); this.lens();
    const probe = at => { const rt = new THREE.WebGLCubeRenderTarget(N,{ type:THREE.HalfFloatType }); rt.texture.generateMipmaps = false; const c = new THREE.CubeCamera(.08,80,rt); c.coordinateSystem = renderer.coordinateSystem; c.updateCoordinateSystem(); c.position.set(...at); c.updateMatrixWorld(true); return { rt, c, out:null, wb:new THREE.Vector3(1,1,1) }; };
    this.in = probe(SPOT.in); this.out = probe(SPOT.out); this.street();
    this.expo = probe(SPOT.expo); this.dup = [];
  }
  // Balance des blancs de la pièce, faite une fois à la prise de vue : la lumière ambiante est neutre, seuls le soleil et les lampes restent chauds
  lens() { const p = this.pm = new THREE.PMREMGenerator(this.r); p.compileCubemapShader(); const m = p._cubemapMaterial; m.uniforms.blanc = this.blanc = { value:new THREE.Vector3(1,1,1) }; m.fragmentShader = 'uniform vec3 blanc;\n'+m.fragmentShader.replace(/\}\s*$/,'gl_FragColor.rgb *= blanc; }'); m.needsUpdate = true; }
  // Rue : ses matières reçoivent la clarté du ciel et du sol ensoleillé, pas celle de la pièce
  street() { this.g.sec.street.traverse(o => { if (o.isMesh && new THREE.Box3().setFromObject(o).max.y > 5) o.castShadow = false; }); /* seul un coin des immeubles entrait dans l’ombre du soleil : un grand triangle sombre barrait la chaussée */ const own = new Map(); this.g.sec.street.traverse(o => { if (!o.isMesh || !o.material.isMeshStandardMaterial) return; const m = o.material; if (m===this.g.litMat) return air.add(m); if (!own.has(m)) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; if (m===this.g.M.wall) { vivant(c,false); define(c,'VIEUX',true); } /* le même trou de plâtre revenait en rangs serrés sur les façades d’en face */ own.set(m,air.add(c)); } o.material = own.get(m); }); }
  // Après des travaux : reflets recalés pour tout ce qui appartient au local, motifs vivants sur les vieilles matières
  dress(views=this.views) {
    this.views = views;
    const { g } = this, u = k => g[k].userData.kind; define(g.mWall,'VIEUX',u('mWall')==='wall_old'); define(g.mFloor,'VIEUX',u('mFloor')==='floor_old');
    for (const n in g.sec) if (n!=='street') g.sec[n].traverse(o => { if (o.isMesh) for (const m of [o.material].flat()) { if (m.isMeshStandardMaterial) define(m,'PIECE',true); } });
    g.root.traverse(o => { if (o.isMesh) for (const m of [o.material].flat()) if (m.transparent && m.side===THREE.DoubleSide && m.blending===THREE.NormalBlending) m.forceSinglePass = true; }); /* crasse, toiles, abat-jour : dessinés deux fois, et leur programme recherché à chaque passe (16 par image au magasin) */
    for (const v of Object.values(views||{})) v.traverse(o => { if (o.isMesh && o.material?.isMeshStandardMaterial) define(o.material,'PIECE',true); });
    // le showroom a sa propre image : borne, enseigne et rampe s'y reflètent à leur place
    const poli = POLI[u('mFloor')], { room } = g.sec; define(g.mFloor,'VERNI',!!poli); if (poli) { [g.mFloor.roughness,g.mFloor.defines.VERNI] = poli; g.mFloor.needsUpdate = true; } if (u('mFloor')==='floor_marble') g.mFloor.color.set('#a5a7ad'); /* marbre blanc, sans crème */ this.jete?.forEach(m => m.dispose()); this.jete = this.dup; /* jetées au tour d’après : sinon leur programme part avec elles et se recompile d’un bloc */ this.dup = []; this.salle = !!room?.visible;
    if (room) for (const [k,f] of [['mWall',false],['mFloor',true]]) { const b = g[k], c = vivant(b.clone(),f); c.defines = { ...b.defines, PIECE:'', EXPO:'' }; let n = 0; room.traverse(o => { if (o.isMesh && (o.material===b || o.material.userData.expo===k)) { o.material = c; n++; } }); c.userData = { ...b.userData, expo:k }; if (n) this.dup.push(c); }
    this.g.sun.shadow.radius = 2.2; this.g.tubes[0].l.shadow.radius = 1.4; // bords d'ombre doux : sans dents au soleil, sans trame de points sous le tube de l'établi
    // le showroom sortait du cadre du soleil : une bande de mur restait éclairée à travers le mur
    const c = g.sun.shadow.camera, left = g.sec.room?.visible ? -14.5 : -9; if (c.left!==left) { c.left = left; c.updateProjectionMatrix(); g.sun.shadow.mapSize.x = Math.round(g.sun.shadow.mapSize.y*(9-left)/18); g.sun.shadow.map?.dispose(); g.sun.shadow.map = null; g.sun.shadow.needsUpdate = true; }
    // dalles lumineuses plus vives que le plafond blanc autour : elles avaient l'air d'un carton gris
    for (const [k,e] of [['ledA',2],['roomMat',1.9]]) { const m = g[k]; if (m && !m.userData.vif) { m.userData.vif = true; m.emissive.multiplyScalar(e); } }
    this.sig = ''; this.tune(); // le sol neuf du showroom garde le reflet d'avant en attendant le nouveau
  }
  // Meubles loin des murs : le reflet est recalé sur les murs, un présentoir au milieu de la pièce s'y étalait en grande tache bleue
  loose() { return Object.values(this.views||{}).filter(v => { const { x, z } = v.position; return z+3.5 > 1.25 && Math.min(Math.abs(x+4.5),Math.abs(x-4.5),x+11.1) > 1.25; }); }
  // Une image à prendre : gens et objets mobiles exclus, ombres laissées telles quelles
  shoot(p, i, hide) {
    const r = this.r, s = this.scene, sm = r.shadowMap, was = hide.filter(o => o?.visible), t = r.getRenderTarget(), au = sm.autoUpdate, nu = sm.needsUpdate, e = s.environment, k = s.environmentIntensity, led = this.g.ledC?.emissive, hue = led?.getHex(); led?.setRGB(.3,.28,.25); // la corniche change de couleur sans arrêt : son reflet reste blanc
    was.forEach(o => o.visible = false); sm.autoUpdate = sm.needsUpdate = false; s.environment = this.env; s.environmentIntensity = this.want;
    r.setRenderTarget(p.rt,i); r.render(s,p.c.children[i]); r.setRenderTarget(t); s.environment = e; s.environmentIntensity = k; led?.setHex(hue); sm.autoUpdate = au; sm.needsUpdate = nu; was.forEach(o => o.visible = true);
  }
  bake(p) { this.blanc.value.copy(p.wb); p.out = this.pm.fromCubemap(p.rt.texture,p.out); if (p===this.out) air.set(p.out.texture); else if (p===this.in) { this.scene.environment = p.out.texture; this.on = true; } this.tune(); }
  develop(p) { if (p===this.out || !p.out || !this.on) this.bake(p); if (p!==this.out) this.measure(p); }
  // Clarté moyenne de la pièce, lue sans bloquer : elle règle les rebonds et l'ouverture de l'œil
  async measure(p) {
    const n = p.shot = (p.shot||0)+1, h = THREE.DataUtils.fromHalfFloat, C = [0,0,0]; let sum = 0, log = 0, c = 0;
    try { const faces = await Promise.all([0,1,2,3,4,5].map(i => this.r.readRenderTargetPixelsAsync(p.rt,0,0,N,N,new Uint16Array(N*N*4),i))); if (n!==p.shot || !this.on) return;
      for (const a of faces) for (let y=3;y<N;y+=8) for (let x=3;x<N;x+=8) { const j = (y*N+x)*4, R = h(a[j]), G = h(a[j+1]), B = h(a[j+2]), l = Math.min(6,.21*R+.72*G+.07*B), s = 1/Math.max(1,R,G,B); C[0] += R*s; C[1] += G*s; C[2] += B*s; sum += l; log += Math.log(l+.004); c++; }
      const w = .21*C[0]+.72*C[1]+.07*C[2], q = C.map((x,i) => (w/x)**1.05*(this.g.powerOn ? 1 : NUIT[i])); p.wb.set(...q); if (p===this.in) { this.mean = sum/c; this.level = Math.exp(log/c); } this.bake(p);
    } catch (e) { console.warn(e); }
  }
  tune() { if (!this.on || !this.mean) return; const s = this.scene; this.gain = Math.min(6,Math.max(.5,(.61/this.mean)**.6)); s.environmentIntensity = this.last = this.want*this.gain; this.target = Math.min(this.g.powerOn ? 1.3 : 1.5,Math.max(.74,(KEY/this.level)**.28)); for (const m of this.dup) { m.envMap = this.on ? this.expo.out?.texture||null : null; m.envMapIntensity = this.last; } }
  // hide() : ce qui bouge et ne doit pas rester figé dans les reflets
  tick(dt, hide, active=true, views=this.views) {
    if (views!==this.views) this.dress(views); // un meuble posé ou retiré
    const { g, scene:s } = this; if (!active && this.on) { this.on = false; this.target = 1; this.sig = ''; this.jobs = []; for (const m of this.dup) m.envMap = null; s.environment = this.env; s.environmentIntensity = this.last = this.want; air.set(null); } // réglage léger : l'image d'origine, sinon la pièce éclairée resterait dans les reflets courant coupé
    if (s.environmentIntensity!==this.last) { this.want = s.environmentIntensity; if (this.on) this.tune(); this.last = s.environmentIntensity; }
    if (g.lightKind==='light_rail') { for (const t of g.tubes) t.l.color.copy(RAIL); g.roomL?.forEach(l => l.color.copy(RAIL)); } // spots blanc doux : plus jaunes, ils viraient le vert sauge à l'olive et le marbre au beige
    if (g.hemi.intensity!==this.lastH) this.wantH = g.hemi.intensity; g.hemi.intensity = this.lastH = this.wantH*(g.powerOn ? 1 : active ? 9 : 3); // courant coupé : le jour bleuté du dehors tombe sur le sol, on voit où l'on marche
    const sig = [g.powerOn, g.lightKind, g.front, Math.round(g.doorOpen*2), this.jour = g.dayTo > g.dayK && this.on ? this.jour : Math.round((g.dayK??0)*20) /* le soir glisse : reflets refaits une fois, à l’arrivée */, this.g.tubes[0].k>.9, this.stamp||0].join(); if (sig!==this.sig && active) { this.sig = sig; this.jobs = [this.out,this.in,...this.salle ? [this.expo] : []].flatMap(p => [0,1,2,3,4,5,-1].map(i => [p,i])); this.wait = this.on ? .15 : 0; }
    if (this.jobs.length && !this.gel /* matière neuve pas encore prête */ && (this.wait -= dt) <= 0) { const h = [...hide(),...this.loose()]; do { const [p,i] = this.jobs.shift(); if (i<0) this.develop(p); else this.shoot(p,i,h); } while ((!this.on || this.dup.length && !this.expo.out && this.salle) && this.jobs.length); }
    if (this.target) { const to = this.near ? 1+(this.target-1)*.25 : this.target; /* penché sur l'établi éclairé, l'œil se referme : un boîtier blanc ne brûle pas */ this.eye += (to-this.eye)*(1-Math.exp(-dt*2.6)); }
    return this.eye;
  }
  // La carte graphique a tout perdu : on reprend tout
  reset(env) { this.env = env; this.on = false; this.scene.environment = env; for (const p of [this.in,this.out,this.expo]) p.out = null; for (const m of this.dup) m.envMap = null; this.lens(); this.sig = ''; }
}
