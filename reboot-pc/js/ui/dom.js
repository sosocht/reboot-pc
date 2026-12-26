// Petits outils communs à toute l’interface
import { mille } from '../data/money.js';
export const $ = id => document.getElementById(id), el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
export const show = (e, on) => { if (e.hidden === !!on) e.hidden = !on; }; // réécrire la même valeur recalculait les styles à chaque image
// Montants : l'espace avant « € » est insécable
export const eur = n => `${mille(n).replace('-','−')}\u00a0€`;
// Typographie française : « » ? ! : ne partent jamais seuls à la ligne
export const fr = t => String(t).replace(/« /g,'«\u00a0').replace(/ ([»?!:;])/g,'\u00a0$1');
// La même, avec le prix qui ne quitte pas son « € »
export const typo = t => fr(t).replace(/(\d) (?=€|(?:Go|To|W|mm)(?![\wÀ-ÿ]))/g,'$1\u00a0');
// Taille du texte de base (rem) : relue seulement quand la fenêtre change, pas à chaque image
let px = 0; globalThis.addEventListener?.('resize', () => { px = 0; });
export const rem = () => px ||= parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
// Une liste redessinée garde le focus sur la même ligne (data-id) et le même bouton
export const focusMark = box => { const a = document.activeElement; return a && a!==box && box.contains(a) ? { id:a.closest('[data-id]')?.dataset.id, label:a.getAttribute('aria-label') ?? a.textContent } : null; };
export function refocus(box, m) {
  const row = m.id ? [...box.querySelectorAll('[data-id]')].find(e => e.dataset.id===m.id) : null, all = [...(row||box).querySelectorAll('button,input,select')].filter(x => !x.disabled), name = x => x.getAttribute('aria-label') ?? x.textContent;
  // bouton disparu (« Ajouter » devenu − 1 +, ou l'inverse) : on reste sur la ligne, sur son action d'achat
  const t = all.find(x => name(x)===m.label) || row && (all.find(x => name(x).startsWith('En ajouter')) || all.find(x => x.classList.contains('add'))) || all[0];
  if (t) t.focus({ preventScroll:true }); else if (row) { row.tabIndex = -1; row.focus({ preventScroll:true }); }
}

// Menu du jeu à la place du menu gris du système. Le <select> reste en place, caché : sa valeur, son onchange et les essais ne changent pas
let open = null, nId = 0;
globalThis.addEventListener?.('keydown', e => open?.key(e), true); // posé au chargement, donc avant l’ordinateur et le jeu : Échap ferme le menu, pas la fenêtre
globalThis.addEventListener?.('pointerdown', e => { if (open && !open.box.contains(e.target)) open.close(); }, true);
globalThis.addEventListener?.('resize', () => open?.close());
export function gameSelect(s) {
  const box = el('span',`sel ${s.className}`), b = el('button','selBtn'), l = el('div','selList'), txt = el('span'), name = s.getAttribute('aria-label') ?? s.labels?.[0]?.textContent ?? '';
  b.type = 'button'; b.id = `selBtn${++nId}`; l.id = `selList${nId}`; l.hidden = true; l.popover = 'manual'; l.setAttribute('role','listbox'); l.setAttribute('aria-label',name); b.setAttribute('aria-haspopup','listbox'); b.setAttribute('aria-expanded','false'); b.setAttribute('aria-controls',l.id);
  if (s.labels?.[0]) s.labels[0].htmlFor = b.id;
  const sync = () => { const t = s.options[s.selectedIndex]?.textContent ?? ''; txt.textContent = t; b.setAttribute('aria-label',`${name} : ${t}`); };
  const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value'); Object.defineProperty(s,'value',{ configurable:true, get() { return set.get.call(this); }, set(v) { set.set.call(this,v); sync(); } });
  s.addEventListener('change', sync); s.hidden = true; s.replaceWith(box); b.append(txt); box.append(s,b,l);
  const me = { box, close(back) { if (open===me) open = null; try { l.hidePopover?.(); } catch {} /* déjà fermé ; un vieux navigateur ne connaît pas popover */ l.hidden = true; b.setAttribute('aria-expanded','false'); if (back) b.focus({ preventScroll:true }); },
    key(e) {
      if (!box.isConnected) { open = null; return; } if (e.code==='Tab') { me.close(true); return; }
      e.stopImmediatePropagation(); const all = [...l.children], i = all.indexOf(document.activeElement);
      const to = { ArrowDown:i+1, ArrowUp:i-1, Home:0, End:all.length-1 }[e.code];
      if (to!==undefined) { e.preventDefault(); all[Math.max(0,Math.min(all.length-1,to))].focus(); } else if (e.code==='Escape') { e.preventDefault(); me.close(true); }
    } };
  const unfold = () => {
    open?.close(); l.replaceChildren(...[...s.options].map(o => { const x = el('button','selOpt',o.textContent); x.type = 'button'; x.tabIndex = -1; x.setAttribute('role','option'); x.setAttribute('aria-selected',o.value===s.value); x.onclick = () => { me.close(true); if (s.value!==o.value) { s.value = o.value; s.dispatchEvent(new Event('change',{ bubbles:true })); } }; return x; }));
    l.hidden = false; l.showPopover?.(); b.setAttribute('aria-expanded','true'); open = me;
    // sous le bouton s’il y a la place, sinon au-dessus ; jamais hors de l’écran
    const r = b.getBoundingClientRect(), W = document.documentElement.clientWidth, H = document.documentElement.clientHeight, down = H-r.bottom, up = r.top; l.style.maxHeight = ''; l.style.minWidth = `${r.width}px`;
    const h = l.offsetHeight, below = down >= h+12 || down >= up, max = Math.max(120,(below ? down : up)-12), hh = Math.min(h,max); l.style.maxHeight = `${max}px`; l.style.left = `${Math.max(8,Math.min(r.left,W-l.offsetWidth-8))}px`; l.style.top = `${Math.max(8,Math.min(H-hh-8,below ? r.bottom+6 : r.top-hh-6))}px`;
    (l.querySelector('[aria-selected=true]') || l.firstChild)?.focus({ preventScroll:true });
  };
  b.onclick = () => open===me ? me.close(true) : unfold(); b.onkeydown = e => { if ((e.code==='ArrowDown'||e.code==='ArrowUp') && open!==me) { e.preventDefault(); e.stopPropagation(); unfold(); } };
  sync(); return box;
}
