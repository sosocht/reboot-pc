// Petits outils communs à toute l’interface
import { mille } from '../data/money.js';
export const $ = id => document.getElementById(id), el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
export const show = (e, on) => { e.hidden = !on; };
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
