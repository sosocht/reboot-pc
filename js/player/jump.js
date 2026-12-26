// Saut d'un humain, calculé à partir de la hauteur du bassin : on plie, on pousse, on vole (9,81 m/s²), on amortit, on se redresse.
// h = bassin par rapport à la position debout. Le reste (genoux, talons, bras, dos) en découle.
const G = 9.81, UP = .07, mj = u => { u = Math.max(0,Math.min(1,u)); return u*u*u*(10-15*u+6*u*u); }, mix = (a,b,k) => a+(b-a)*k;
export class Jump {
  // speed : vitesse au sol ; held : les bras portent un PC
  constructor(speed, held) {
    const r = this.run = Math.max(0,Math.min(1,(speed-.9)/2)); this.held = held; this.v0 = held ? 1.7 : 2.55-.15*r; this.D = held ? .19 : mix(.26,.13,r); this.T1 = held ? .3 : mix(.27,.13,r);
    this.T2 = 2*(this.D+UP)/this.v0; const e = .05; this.T3 = (this.v0+Math.sqrt(this.v0*this.v0+2*G*(UP+e)))/G; this.vl = G*this.T3-this.v0; this.D2 = Math.min(held ? .24 : mix(.3,.19,r), e+this.vl*.12); this.T4 = 2*(this.D2-e)/this.vl; this.T5 = held ? .5 : mix(.46,.34,r);
    this.t = 0; this.ph = 0; this.h = this.y = this.cr = this.heel = this.lean = this.arm = this.dip = this.dv = 0; this.at = [0,0]; this.vh = 0; this.done = false; this.hit = false;
  }
  get air() { return this.ph === 2; }
  update(dt) {
    this.t += dt; this.hit = false; const D = [this.T1,this.T2,this.T3,this.T4,this.T5]; while (this.ph < 5 && this.t >= D[this.ph]) { this.t -= D[this.ph++]; if (this.ph === 3) this.hit = true; if (this.ph === 5) this.t = 0; }
    const t = this.t, u = this.ph < 5 ? t/D[this.ph] : 1, h0 = this.h, soft = 1-.55*this.run;
    if (this.ph === 0) { this.h = -this.D*mj(u); this.lean = .36*soft*mj(u); this.heel = 0; }
    else if (this.ph === 1) { this.h = -this.D+.5*this.v0*this.v0/(2*(this.D+UP))*t*t; this.lean = mix(.36*soft,.02,mj(u)); this.heel = mj((u-.35)/.65); }
    else if (this.ph === 2) { this.h = UP+this.v0*t-G/2*t*t; const s = Math.sin(Math.PI*u); this.cr = mix(-UP,.05,mj(u))+(this.held?.03:.07)*s*s; this.y = Math.max(0,this.h+this.cr); this.lean = mix(.02,.16,mj(u)); this.heel = mix(1,.42,mj(u*1.2)); }
    else if (this.ph === 3) { this.h = -.05-this.vl*t+.5*this.vl/this.T4*t*t; this.lean = mix(.16,.42*soft,mj(u)); this.heel = .42*(1-mj(u*1.7)); }
    else if (this.ph === 4) { this.h = -this.D2*(1-mj(u)); this.lean = .42*soft*(1-mj(u)); this.heel = 0; }
    else this.h = this.lean = this.heel = 0;
    // Les bras suivent comme un balancier : jamais de départ ni d'arrêt sec
    const goal = this.ph === 0 ? -1*soft : this.ph === 1 ? 1.45*soft : this.ph === 2 ? mix(1.45,.5,mj((u-.15)/.85))*soft : this.ph === 3 ? .2 : 0, w = this.ph < 3 ? 12 : 9; this.va = (this.va||0)+((goal-this.arm)*w*w-(this.va||0)*2*w)*dt; this.arm += this.va*dt;
    if (this.ph === 5 && Math.abs(this.arm) < .004 && Math.abs(this.dip) < .0008) this.done = true; // les bras finissent de se poser
    if (this.ph !== 2) { this.y = 0; this.cr = -this.h; }
    // Le PC est lourd : il descend un peu quand les jambes poussent et à l'atterrissage, les bras amortissent
    const v = (this.h-h0)/Math.max(dt,.001), a = Math.max(-30,Math.min(30,(v-this.vh)/Math.max(dt,.001))); this.vh = v; this.dv += (-this.dip*190-this.dv*21-a*.7)*dt; this.dip = Math.max(-.075,Math.min(.03,this.dip+this.dv*dt));
  }
}
