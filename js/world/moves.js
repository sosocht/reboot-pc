// Trajets d'un objet tenu à deux mains : le sortir d'un meuble, l'y poser. Sert au patron, aux clients et aux employés.
import * as THREE from 'three';
import { ease } from '../core/tween.js';
const u = x => ease.body(Math.max(0,Math.min(1,x)));
// Pose : d'abord à la bonne hauteur devant le meuble, puis on avance, puis on descend de 3 cm. inside : il y a une planche au-dessus
// tend : mètres d'avance pendant la montée, bras tendus ; sans elle le PC montait contre le visage
export function putPath(o, P0, Q0, P1, Q1, f, inside, k, tend=0) {
  const D = P1.clone().sub(P0), sd = new THREE.Vector3(f.z,0,-f.x), up = u(k/(inside?.5:.8)), g0 = tend ? Math.min(.9,tend/Math.max(.01,D.dot(f)))*u(k/.3) : 0, go = inside ? g0+(1-g0)*u((k-.26)/.62) : u(k/.86);
  o.position.copy(P0).addScaledVector(f,D.dot(f)*go).addScaledVector(sd,D.dot(sd)*go); o.position.y = P0.y+(P1.y+.028-P0.y)*up-.028*u((k-.84)/.16); o.quaternion.slerpQuaternions(Q0,Q1,go);
}
// Prise : il se soulève de 2 cm, sort droit vers soi, et ne change de hauteur qu'une fois dehors. H, Qh : où sont les bras maintenant
// bord : posé sur un comptoir ou un établi plus haut que les bras ; il recule d'abord, il descend une fois passé le bord
export function takePath(o, P0, Q0, H, Qh, f, inside, k, bord=false) {
  const D = H.clone().sub(P0), sd = new THREE.Vector3(f.z,0,-f.x), go = u(k/(inside?.74:bord?.58:.95)), up = inside ? u((k-.52)/.48) : bord ? u((k-.48)/.5) : u(k/.95);
  o.position.copy(P0).addScaledVector(f,D.dot(f)*go).addScaledVector(sd,D.dot(sd)*go); o.position.y = P0.y+D.y*up+.022*u(k/.16)*(1-up); o.quaternion.slerpQuaternions(Q0,Qh,go);
}
