// Chargement des vrais modèles et matières (Poly Haven CC0, Microsoft Rocketbox MIT).
// Géométries compactées et textures WebP dans assets/packs ; voir assets/CREDITS.txt
import * as THREE from 'three';
export const PEOPLE = ['m06','m07','m17','f12','f14']; const cast = {}; // corps complets de personnes réelles, en plus du corps de base « m04 »
// Un paquet qui n'arrive pas (réseau qui flanche) est redemandé une fois
let essai = 1; const pack = n => import(`../../assets/packs/${n}.js`).catch(() => new Promise(f => setTimeout(f,800)).then(() => import(`../../assets/packs/${n}.js?${++essai}`)));
let J, B, MATS, IMG; const byName = new Map(), texCache = new Map(), matCache = new Map(), geoCache = new Map(); let aniso = 8, pending = [];
const bytes = d => { const t = atob(d), u = new Uint8Array(t.length); for (let i=0;i<u.length;i++) u[i] = t.charCodeAt(i); return u; };
// Avant l'écran titre : les formes, et toutes les matières en version légère (512 px). Le reste arrive derrière : folk() et sharpen()
export async function loadAssets(maxAniso, onStep) {
  aniso = Math.min(8, maxAniso);
  const [m, d] = await Promise.all(['models','debut'].map(n => pack(n).then(x => (onStep?.(), x)))); IMG = { ...d.default }; J = m.META; MATS = m.MATS; B = bytes(m.DATA).buffer; cast.m04 = { a:J.avatar, b:B };
  await lumiere(m.ENV);
}
// Une personne : son corps et ses textures. Manquante, elle n'empêche pas d'ouvrir le magasin : elle prend le corps de base
const asked = {}, arrived = new Set();
const images = f => { const avant = pending; pending = []; f(); const siennes = pending; pending = avant; return Promise.all(siennes); }; // les images que f demande, et elles seules
// Le corps de base « m04 » : sa forme est déjà là, ses images (1 Mo) arrivent derrière l'écran titre. Tant qu'il n'est pas là, personne ne l'est.
const base = () => asked.m04 ??= (async () => { try { Object.assign(IMG,(await pack('corps')).default); await images(() => vides.splice(0).forEach(f => f())); arrived.add('m04'); } catch (e) { console.warn('corps', e); if (++rates < 5) { delete asked.m04; await new Promise(f => setTimeout(f,1500)); return base(); }
  // vraiment introuvable (réseau coupé en plein premier lancement) : des vêtements unis, mais on joue ; les vraies images reviennent au prochain lancement
  const c = document.createElement('canvas'); c.width = c.height = 640; const x = c.getContext('2d'); x.fillStyle = '#8a7466'; x.fillRect(0,0,640,640); for (const n of ['body_color','head_color','opacity_color']) for (const t of byName.get('mod/av_'+n) || []) { t.image = c; t.needsUpdate = true; } arrived.add('m04'); } })();
const vides = []; let rates = 0;
export const here = k => arrived.has('m04') && (!k || !PEOPLE.includes(k) || arrived.has(k));
export const person = k => here(k) ? Promise.resolve() : !PEOPLE.includes(k) ? base() : asked[k] ??= Promise.all([base(),celui(k)]);
const celui = async k => {
  try { const x = await pack('p_'+k); Object.assign(IMG, x.IMG); cast[k] = { a:x.META, b:bytes(x.DATA).buffer }; await images(() => personMats(k)); } catch (e) { console.warn('personne', k, e); } arrived.add(k); };
export const bodied = k => !!cast[k]; // son paquet est vraiment arrivé (sinon : corps de base)
export const folk = () => Promise.all(PEOPLE.map(person)), everyone = () => PEOPLE.every(here);
// Pleine qualité : chaque matière déjà posée passe de la version légère à la vraie, une à la fois. Décodée à part, elle ne fige pas l'image
export async function sharpen(rest) {
  if (small) return; // téléphone : la version légère suffit, 17 Mo de moins à télécharger
  for (const n of ['tex0','tex1','tex2','tex3']) { let p; try { p = (await pack(n)).default; } catch (e) { console.warn('textures', n, e); continue; }
    for (const name in p) { if (/^mod\/av_/.test(name)) continue; IMG[name] = p[name]; for (const t of byName.get(name) || []) { try { await finer(t, name); } catch (e) { console.warn('texture', name, e); } await rest?.(); } } }
}
async function finer(t, name) {
  const im = new Image(); im.src = 'data:image/webp;base64,'+IMG[name]; const paint = t.userData.retouche, plain = !paint && !small && !t.flipY && globalThis.createImageBitmap;
  if (!plain) { await im.decode(); t.dispose(); t.image = shrink(im, name); t.needsUpdate = true; paint?.(t); return; }
  const b = await createImageBitmap(new Blob([bytes(IMG[name])],{ type:'image/webp' }),{ premultiplyAlpha:'none', colorSpaceConversion:'none' }); await new Promise(f => im.complete ? f() : im.onload = im.onerror = f);
  t.dispose(); t.image = b; t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; t.source.data = im; b.close(); }; // envoyée à la carte graphique : on garde l'image compressée, pas ses 16 Mo de points
}
export const ready = onOne => { let n = 0; const all = pending; pending = []; return Promise.all(all.map(p => p.then(() => onOne?.(++n/all.length)))); };
// Téléphone : textures réduites pour ménager la mémoire
const small = matchMedia('(pointer:coarse)').matches || !!globalThis.document?.documentElement?.classList?.contains('tactile');
// Android modeste (4 Go de mémoire ou moins, annoncés par Chrome ; les iPhone ne disent rien) : images deux fois plus petites, 330 Mo de textures en font moins de 100, et le système ne ferme plus l'appli
export const modeste = small && (globalThis.navigator?.deviceMemory ?? 8) <= 4;
function shrink(im, name) { const max = !small ? 1e9 : (/^tex\/|av_|pp_/.test(name) ? 1024 : 512)/(modeste ? 2 : 1); if (im.width <= max) return im; const c = document.createElement('canvas'), k = max/im.width; c.width = max; c.height = Math.round(im.height*k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im,0,0,c.width,c.height); return c; }
export function tex(name, { srgb=false, repeat=true, flip=false }={}) {
  const k = name+srgb+flip; if (texCache.has(k)) return texCache.get(k);
  const t = new THREE.Texture(); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = flip; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  const pose = () => pending.push(new Promise(res => { const im = new Image(); im.onload = () => { t.image = shrink(im, name); t.needsUpdate = true; res(); }; im.onerror = () => { console.warn('texture', name); res(); }; im.src = 'data:image/webp;base64,'+IMG[name]; }));
  if (IMG[name] || !/^mod\/av_/.test(name)) pose(); else vides.push(pose);
  texCache.set(k, t); byName.set(name, [...(byName.get(name)||[]),t]); return t;
}
// Matière photo répétée, à l'échelle réelle (scale = mètres par motif)
export function surface(name, scale, x={}) { const r = tex(`tex/${name}_r`); const m = new THREE.MeshStandardMaterial({ map:tex(`tex/${name}_c`,{srgb:true}), normalMap:tex(`tex/${name}_n`), roughnessMap:r, metalnessMap:r, aoMap:r, roughness:1, metalness:1, ...x }); m.userData.scale = scale; return m; }
export function material(name) {
  if (matCache.has(name)) return matCache.get(name); const e = MATS[name] || {}, p = 'mod/'+name;
  const m = new THREE.MeshStandardMaterial({ color:new THREE.Color(...(e.f||[1,1,1])), roughness:e.ro??1, metalness:e.m??1 });
  if (e.c) m.map = tex(p+'_c',{srgb:true}); if (e.n) m.normalMap = tex(p+'_n'); if (e.r) { m.roughnessMap = m.metalnessMap = m.aoMap = tex(p+'_r'); }
  if (e.alpha==='BLEND') { m.transparent = true; m.depthWrite = false; if (e.x.includes('KHR_materials_transmission')) { m.opacity = .12; m.roughness = .05; } }
  matCache.set(name, m); return m;
}
const F = (T,[o,n],b=B) => new T(b, o, n);
function deq(q, b) { const s = F(Uint16Array,q.d,b), a = new Float32Array(s.length); for (let i=0;i<s.length;i++) { const k = i%q.n; a[i] = q.mn[k] + s[i]/65535*q.sz[k]; } return new THREE.BufferAttribute(a,q.n); }
function geo(g, b=B) { const o = new THREE.BufferGeometry(); o.setAttribute('position',deq(g.p,b)); const n = F(Int8Array,g.n,b), f = new Float32Array(n.length); for (let i=0;i<n.length;i++) f[i] = n[i]/127; o.setAttribute('normal',new THREE.BufferAttribute(f,3)); o.setAttribute('uv',deq(g.u,b)); o.setIndex(new THREE.BufferAttribute(g.w===2?F(Uint16Array,g.i,b):F(Uint32Array,g.i,b),1)); return o; }
export function prop(name, { cast=true, mats={} }={}) {
  const d = J.props[name], g = new THREE.Group(); let list = geoCache.get(name); if (!list) geoCache.set(name, list = Object.entries(d.mats).map(([m,q]) => [m, geo(q)]));
  for (const [m,q] of list) { const mt = mats[m] || material(m), o = new THREE.Mesh(q, mt); o.castShadow = cast && !mt.transparent; o.receiveShadow = true; g.add(o); } g.userData.box = d.box; return g;
}
// La lumière d'ambiance : couleurs et exposant dans deux images sans perte (235 Ko au lieu de 705, écart sous 0,4 %)
let LUM; async function lumiere([w,h,rgb,ex]) {
  const lire = async d => { const im = new Image(); im.src = 'data:image/webp;base64,'+d; await im.decode(); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d',{ willReadFrequently:true }); x.drawImage(im,0,0); return x.getImageData(0,0,w,h).data; }, [C,E] = await Promise.all([lire(rgb),lire(ex)]), a = new Uint16Array(w*h*4), H = THREE.DataUtils.toHalfFloat, one = H(1);
  for (let i=0;i<a.length;i+=4) { const k = 2**(E[i]-128)/255.99; a[i] = H((C[i]+.5)*k); a[i+1] = H((C[i+1]+.5)*k); a[i+2] = H((C[i+2]+.5)*k); a[i+3] = one; } LUM = [a,w,h];
}
export function envTexture() { const [a,w,h] = LUM, t = new THREE.DataTexture(a,w,h,THREE.RGBAFormat,THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.flipY = true; t.needsUpdate = true; return t; }
// Personnage articulé + captures de mouvement
let avMats = null;
export const baseMats = () => { if (avMats) return avMats; const N = n => tex('mod/av_'+n,{ repeat:false, flip:true }), C = n => tex('mod/av_'+n,{ srgb:true, repeat:false, flip:true });
  const body = new THREE.MeshPhysicalMaterial({ map:C('body_color'), normalMap:N('body_normal'), roughness:.8, specularColorMap:C('body_color'), specularColor:new THREE.Color(1.8,1.8,1.8) }), head = new THREE.MeshPhysicalMaterial({ map:C('head_color'), normalMap:N('head_normal'), roughness:.62, specularColorMap:C('head_color'), specularColor:new THREE.Color(1.6,1.6,1.6) }), hair = new THREE.MeshLambertMaterial({ map:C('opacity_color'), alphaTest:.5, side:2, color:'#5a524d' }); return avMats = [body,head,hair]; };
// Somme des poids exactement à 255 : 1/255 de trop, multiplié par 1,70 m de haut, déplaçait lèvres, paupières et doigts de 7 mm
function evenWeights(w) { const o = Uint8Array.from(w); for (let i=0;i<o.length;i+=4) { let m = i, t = 0; for (let k=i;k<i+4;k++) { t += o[k]; if (o[k] > o[m]) m = k; } o[m] += 255-t; } return o; }
// Peau : la lumière passe un peu sous la surface, l'ombre vire doucement au rouge au lieu de couper net
export function skinny(m) {
  m.onBeforeCompile = s => { const c = THREE.ShaderChunk.lights_physical_pars_fragment, i = c.lastIndexOf('reflectedLight.directDiffuse += irradiance *'); if (i<0) return;
    const j = c.indexOf('irradiance',i); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', c.slice(0,j)+'( directLight.color * max( vec3(0.), ( dot( geometryNormal, directLight.direction ) + vec3(.17,.08,.05) ) / vec3(1.17,1.08,1.05) ) )'+c.slice(j+10)); };
  m.customProgramCacheKey = () => 'peau'; return m;
}
// Mèches : certaines sont dessinées à l'envers dans le modèle. La normale est ramenée vers celui qui regarde, sinon la mèche reste noire.
export function outward(m) { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0')+'\nif ( dot( normal, normalize( vViewPosition ) ) < 0. ) normal = - normal;\n'); }; m.customProgramCacheKey = () => 'meches'; return m; }
// Corps estompé à l'établi : uSee 1 = personne entière, 0 = seulement les bras. Le haut de la manche se fond en grain fin, jamais de coupe nette.
export const GRAIN = 'fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) )';
export function fades(m, u) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? ''; m.onBeforeCompile = function (s, r) { before?.call(this,s,r); s.uniforms.uSee = u.see; s.uniforms.uNear = u.near;
    s.vertexShader = 'attribute float torso; varying float vTorso;\n'+s.vertexShader.replace('#include <begin_vertex>','vTorso = torso;\n#include <begin_vertex>');
    s.fragmentShader = 'uniform float uSee; uniform float uNear; varying float vTorso;\n'+s.fragmentShader.replace('#include <map_fragment>',`{ float keep = mix( 1., uSee, smoothstep( .02, .3, vTorso ) ) * ( uNear > 0. ? smoothstep( uNear - .12, uNear, length( vViewPosition ) ) : 1. ); if ( keep < .999 && keep <= ${GRAIN} ) discard; }\n#include <map_fragment>`); };
  m.customProgramCacheKey = () => 'fondu'+key; m.needsUpdate = true; return m;
}
const personCache = {};
// Matières d'une personne : visage, cheveux (partagés) et vêtements. Les textures sont communes à tous ceux qui ont ce corps.
export function personMats(k) {
  if (personCache[k]) return personCache[k]; const N = (n,srgb) => IMG[`mod/pp_${k}_${n}`] ? tex(`mod/pp_${k}_${n}`,{ srgb, repeat:false, flip:true }) : null;
  const body = new THREE.MeshStandardMaterial({ map:N('bc',true), normalMap:N('bn'), roughness:.84 }), head = new THREE.MeshStandardMaterial({ map:N('hc',true), normalMap:N('hn'), roughnessMap:N('hr'), roughness:1, metalness:0 }), op = N('op',true);
  const hair = new THREE.MeshStandardMaterial({ map:op, alphaTest:.36, alphaToCoverage:true, side:2, roughness:.85, envMapIntensity:.6 }); outward(hair); return personCache[k] = [body,head,hair];
}
// Les textures à envoyer à la carte graphique avant que le premier client n'arrive
export const personTextures = () => PEOPLE.filter(k => cast[k]).flatMap(k => personMats(k).flatMap(m => [m.map,m.normalMap,m.roughnessMap]).filter(Boolean));
// who : quel corps. Géométrie et animations sont calculés une fois par corps.
export function avatarRig(who='m04') {
  if (!cast[who]) who = 'm04';
  const C = cast[who], a = C.a, B0 = C.b; let g = C.geo;
  if (!g) { g = C.geo = geo(a.geo,B0); g.setAttribute('skinIndex',new THREE.BufferAttribute(F(Uint8Array,a.si,B0),4)); g.setAttribute('skinWeight',new THREE.BufferAttribute(evenWeights(F(Uint8Array,a.sw,B0)),4,true)); a.groups.forEach(([s,c],i) => g.addGroup(s,c,i));
    // part du buste dans chaque point (0 = bras) : sert à fondre l'épaule quand la caméra est à la place des yeux
    const arm = a.joints.map(i => /_(UpperArm|Forearm|Hand|Finger\w*)$/.test(a.bones[i][0])), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, t = new Float32Array(si.count).fill(1); for (let i=0;i<t.length;i++) for (let k=0;k<4;k++) if (arm[si.getComponent(i,k)]) t[i] -= sw.getComponent(i,k); g.setAttribute('torso',new THREE.BufferAttribute(t,1)); }
  const bones = a.bones.map(([n,,p,q,s]) => { const b = new THREE.Bone(); b.name = n; b.position.fromArray(p); b.quaternion.fromArray(q); b.scale.fromArray(s); return b; }), top = new THREE.Group(), arm = new THREE.Group(); a.bones.forEach(([,p],i) => (p<0?arm:bones[p]).add(bones[i])); new THREE.Matrix4().fromArray(a.root).decompose(arm.position,arm.quaternion,arm.scale); top.add(arm);
  const inv = F(Float32Array,a.inv,B0), sk = new THREE.Skeleton(a.joints.map(i => bones[i]), a.joints.map((_,i) => new THREE.Matrix4().fromArray(inv,i*16)));
  const mats = (who==='m04' ? baseMats() : personMats(who)).map(x => x.clone()); skinny(mats[1]); outward(mats[2]);
  const m = new THREE.SkinnedMesh(g,mats); new THREE.Matrix4().fromArray(a.mesh).decompose(m.position,m.quaternion,m.scale); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; top.add(m); m.updateMatrixWorld(true); m.bind(sk, new THREE.Matrix4().fromArray(a.bind));
  if (!C.clips) { const src = J.avatar.clips, tall = a.bones[0][2][1]/J.avatar.bones[0][2][1]; C.clips = {}; // hauteur de hanches propre à chaque corps
    for (const k in src) { const c = src[k]; C.clips[k] = new THREE.AnimationClip(k, c.d, c.tr.filter(([b]) => !/lip$/i.test(b)).map(([b,t,d,n]) => { const tm = Float32Array.from({length:n},(_,i) => i/Math.max(1,n-1)*c.d);
      if (t==='p') { const v = Float32Array.from(F(Float32Array,d)); if (b==='Bip01') { const dx = v[n*3-3]-v[0], dz = v[n*3-1]-v[2]; for (let i=0;i<n;i++) { v[i*3] -= dx*i/(n-1); v[i*3+2] -= dz*i/(n-1); } } for (let i=0;i<v.length;i++) v[i] *= tall; return new THREE.VectorKeyframeTrack(b+'.position',tm,v); } // sur place : l'avancée de la capture (1,5 m par cycle) appartient au jeu, pas au squelette
      const s = F(Int16Array,d), v = new Float32Array(s.length); for (let i=0;i<v.length;i++) v[i] = s[i]/32767; return new THREE.QuaternionKeyframeTrack(b+'.quaternion',tm,v); })); } }
  return { full:g, top, mats, mesh:m, bones:Object.fromEntries(bones.map(b => [b.name,b])), clips:C.clips };
}
// Retire un objet de la scène et rend sa place dans la carte graphique (une forme partagée se recharge toute seule)
export const scrap = o => { o?.removeFromParent(); o?.traverse(x => x.geometry?.dispose()); };
