// Panneau de la radio : marche/arrêt, stations, volume. Écrit dans state.radio.
import { STATIONS } from '../core/radio.js';
import { sfx } from '../core/audio.js';

const dialX = f => (6 + (f-88)/20*88).toFixed(1);
export class RadioPanel {
  constructor(g) { this.g = g; this.el = null; this.shown = false; this.timer = 0; }
  get isOpen() { return this.shown; }
  get s() { return this.g.state.radio ||= { on:false, st:0, vol:.6 }; }

  build() {
    const el = this.el = document.createElement('div'); el.id = 'radio'; el.hidden = true;
    const x = dialX;
    el.innerHTML = `<div class="rad glass pop" role="dialog" aria-modal="true" aria-label="Radio">
      <header><h2>Radio</h2><button type="button" class="x" data-a="close" aria-label="Fermer la radio">Fermer</button></header>
      <div class="radDial" aria-hidden="true">${[88,92,96,100,104,108].map(f => `<span style="left:${x(f)}%">${f}</span>`).join('')}${STATIONS.map(s => `<b style="left:${x(s.freq)}%"></b>`).join('')}<i></i></div>
      <p class="radNow" aria-live="polite"></p>
      <ul class="radList">${STATIONS.map((s,i) => `<li><button type="button" data-st="${i}"><span class="radFreq">${s.freq.toFixed(1).replace('.',',')}</span><span class="radTxt"><b>${s.name}</b><em>${s.style}. ${s.line}</em></span><span class="radEq" aria-hidden="true"><i></i><i></i><i></i></span></button></li>`).join('')}</ul>
      <footer><button type="button" class="radPow" data-a="pow"></button>
        <label class="radVol"><span>Volume</span><input type="range" min="0" max="1" step="0.05" aria-label="Volume de la radio"></label></footer></div>`;
    document.body.append(el);
    // « à côté » : le clic doit aussi avoir commencé à côté, sinon un curseur de volume lâché hors de la fenêtre la fermait
    let from = null; el.addEventListener('pointerdown', e => from = e.target);
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) { if (e.target === el && from === el) this.close(); return; }
      const s = this.s; if (b.dataset.a === 'close') return this.close();
      sfx.knob(); if (b.dataset.a === 'pow') s.on = !s.on; else { s.st = +b.dataset.st; s.on = true; }
      this.apply(true);
    });
    const r = this.range = el.querySelector('input');
    r.addEventListener('input', () => { this.s.vol = +r.value; this.apply(false); });
    r.addEventListener('change', () => this.g.saveNow());
    r.addEventListener('keydown', e => { if (e.code === 'Escape') this.close(); }); // le jeu ignore les touches d'un curseur
  }
  apply(save) { const s = this.s; this.g.radio.set(s.on, s.st, s.vol); if (save) this.g.saveNow(); this.draw(); }
  draw() {
    const s = this.s, el = this.el, st = STATIONS[s.st] || STATIONS[0];
    el.classList.toggle('on', s.on);
    el.querySelectorAll('[data-st]').forEach(b => { const sel = +b.dataset.st === s.st; b.classList.toggle('sel', sel); b.setAttribute('aria-pressed', sel && s.on); });
    el.querySelector('.radDial i').style.left = dialX(st.freq) + '%';
    const pow = el.querySelector('.radPow'); pow.textContent = s.on ? 'Éteindre' : 'Allumer'; pow.classList.toggle('main', !s.on);
    this.range.value = s.vol; this.range.style.setProperty('--v', s.vol*100 + '%');
    this.now();
  }
  now() { const p = this.el.querySelector('.radNow'), t = !this.s.on ? 'La radio est éteinte.' : this.g.radio.title || STATIONS[this.s.st].name; if (p.textContent !== t) p.textContent = t; }
  open() {
    if (!this.el) this.build(); if (this.shown) return;
    this.shown = true; const g = this.g; g.panel(); this.el.hidden = false; this.draw();
    const p = g.player; if (p.view==='tp') { this.back = 'tp'; p.setView('fp'); } // de dos, le personnage cachait le poste : on passe par ses yeux, le temps du panneau
    g.talkPitch ??= p.pitch; p.busy = true; p.gaze = g.facing = g.radio3d.position.clone().setY(g.radio3d.position.y+.08); // on regarde le poste, son aiguille bouge à côté du panneau
    this.timer = setInterval(() => this.now(), 500);
    this.el.querySelector('.radPow').focus({ preventScroll:true });
  }
  close() {
    if (!this.shown) return; this.shown = false; // drapeau d'abord : closePanel peut rappeler close()
    clearInterval(this.timer); this.el.hidden = true; document.activeElement?.blur?.(); if (this.back) { this.g.player.setView(this.back); this.back = null; } this.g.closePanel();
  }
}
