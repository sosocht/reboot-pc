// Chemins des personnages : grille de 20 cm + recherche A*, puis lignes droites quand la voie est libre.
const S = .2, X0 = -11.2, Z0 = -3.6, W = 80, H = 37, R = .25, R2 = .45, R1 = .36; // R : jamais plus près · R1 : seulement si le passage est étroit (coudes) · R2 : évité quand il y a la place (mains, PC porté)
export class Nav {
  constructor(cols) { this.cols = cols; this.extra = []; this.refresh(); }
  refresh() { this.g = new Uint8Array(W*H); this.soft = new Uint8Array(W*H); for (const c of [...this.cols,...this.extra]) { this.mark(c); this.mark(c,R2,this.soft); this.mark(c,R1,this.soft,2); } }
  mark(c, r=R, g=this.g, n=1) { if (c.off || c.min.y > 1.2 || c.gate) return; const a = Math.max(0,Math.ceil((c.min.x-r-X0)/S)), b = Math.min(W-1,Math.floor((c.max.x+r-X0)/S)), d = Math.max(0,Math.ceil((c.min.z-r-Z0)/S)), e = Math.min(H-1,Math.floor((c.max.z+r-Z0)/S)); for (let j=d;j<=e;j++) for (let i=a;i<=b;i++) if (g[j*W+i] < n) g[j*W+i] = n; }
  cell(x,z) { return [Math.max(0,Math.min(W-1,Math.round((x-X0)/S))), Math.max(0,Math.min(H-1,Math.round((z-Z0)/S)))]; }
  free(x,z) { const [i,j] = this.cell(x,z); return !this.g[j*W+i]; }
  near(x,z) { const [i,j] = this.cell(x,z); if (!this.g[j*W+i]) return [i,j]; for (let r=1;r<9;r++) { let best = null, bd = 1e9; for (let b=-r;b<=r;b++) for (let a=-r;a<=r;a++) { const u = i+a, v = j+b; if (u<0||v<0||u>=W||v>=H||this.g[v*W+u]) continue; const d = a*a+b*b; if (d<bd) { bd = d; best = [u,v]; } } if (best) return best; } return null; }
  tight(x,z) { const [i,j] = this.cell(x,z); return this.soft[j*W+i]; }
  line(a,b,max=2) { const n = Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.08); for (let i=0;i<=n;i++) { const x = a[0]+(b[0]-a[0])*i/n, z = a[1]+(b[1]-a[1])*i/n; if (!this.free(x,z) || this.tight(x,z) > max) return false; } return true; }
  // Renvoie une liste de points [x,z], ou null s'il n'y a pas de passage.
  // avoid : obstacles en plus, le temps de ce calcul (des gens arrêtés) · closest : sans passage, on va au plus près
  path(x0,z0,x1,z1,{ avoid, closest }={}) { if (!avoid) return this.find(x0,z0,x1,z1,closest); const g = this.g; this.g = g.slice(); avoid.forEach(c => this.mark(c)); const out = this.find(x0,z0,x1,z1,closest); this.g = g; return out; }
  find(x0,z0,x1,z1,closest) {
    const A = this.near(x0,z0), B = this.near(x1,z1) || closest && this.cell(x1,z1); if (!A || !B) return null; const s = A[1]*W+A[0], t = B[1]*W+B[0], G = new Float32Array(W*H).fill(1e9), P = new Int32Array(W*H).fill(-1), open = [[0,s]], h = q => Math.hypot(q%W-B[0],(q/W|0)-B[1]); G[s] = 0; let end = t, eh = h(s);
    while (open.length) { let k = 0; for (let i=1;i<open.length;i++) if (open[i][0]<open[k][0]) k = i; const q = open.splice(k,1)[0][1]; if (q===t) break; if (h(q) < eh) { eh = h(q); end = q; } const i = q%W, j = q/W|0; for (let b=-1;b<=1;b++) for (let a=-1;a<=1;a++) { const u = i+a, v = j+b; if ((!a&&!b)||u<0||v<0||u>=W||v>=H) continue; const n = v*W+u; if (this.g[n] || (a&&b&&(this.g[j*W+u]||this.g[v*W+i]))) continue; const c = G[q]+(a&&b?1.414:1)*(1+1.2*this.soft[n]); if (c<G[n]-1e-4) { G[n] = c; P[n] = q; open.push([c+h(n),n]); } } }
    const lost = s!==t && P[t]<0; if (lost && !closest) return null; if (!lost) end = t; else if (h(s) === eh) end = s; const L = []; for (let q=end;q>=0;q=P[q]) { L.unshift([X0+(q%W)*S,Z0+(q/W|0)*S]); if (q===s) break; } if (!lost && this.free(x1,z1)) L[L.length-1] = [x1,z1]; const out = [[x0,z0]]; if (!this.free(x0,z0) && L.length>1) out.push(L[0]); /* parti du bord d'un meuble : on s'en dégage avant de couper droit */ let i = 0; while (i<L.length-1) { let j = L.length-1; while (j>i+1 && !this.line(L[i],L[j],Math.max(...L.slice(i,j+1).map(q => this.tight(...q))))) j--; /* un raccourci ne doit pas frôler ce que le chemin évitait */ out.push(L[j]); i = j; } if (out.length<2) out.push(L.at(-1)); return out.slice(1);
  }
}
