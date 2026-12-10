// Effets visuels ponctuels (les animations « de décor » sont dans css/animations.css).
import { COULEURS } from "./joueurs.js";
import { $ } from "./outils.js";

export const reduit = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

/** Pluie de symboles (confettis) qui tombe pendant quelques secondes. */
export function pluie(symboles, n = 36) {
  if (reduit()) return;
  const c = document.createElement("div");
  c.className = "pluie"; c.setAttribute("aria-hidden", "true");
  for (let i = 0; i < n; i++) {
    const s = document.createElement("span");
    s.textContent = symboles[i % symboles.length];
    s.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 1.2).toFixed(2)}s;--t:${(2.2 + Math.random() * 1.6).toFixed(2)}s;--r:${Math.floor(Math.random() * 720 - 360)}deg;color:${COULEURS[i % COULEURS.length][0]}`;
    c.append(s);
  }
  document.body.append(c);
  setTimeout(() => c.remove(), 5200);
}

/** Petite secousse de l'écran (mauvaise réponse). */
export function secouer() {
  const a = $("app");
  a.classList.remove("secoue"); void a.offsetWidth; a.classList.add("secoue");
  setTimeout(() => a.classList.remove("secoue"), 500);
}

/** Gros tampon qui s'écrase au milieu de l'écran (PERDU, BRAVO...). Disparaît tout seul. */
export function tampon(texte, bon = false) {
  const t = document.createElement("div");
  t.className = "tampon" + (bon ? " bon" : ""); t.textContent = texte; t.setAttribute("aria-hidden", "true");
  document.body.append(t);
  setTimeout(() => t.remove(), 2800);
}

/** Éclair rouge sur tout l'écran (argent perdu). */
export function eclair() {
  if (reduit()) return;
  const e = document.createElement("div");
  e.className = "eclair"; e.setAttribute("aria-hidden", "true");
  document.body.append(e);
  setTimeout(() => e.remove(), 900);
}

/** Billets qui tombent dans le trou : l'argent perdu. */
export function chuteBillets(n = 16) {
  if (reduit()) return;
  const c = document.createElement("div");
  c.className = "pluie perte"; c.setAttribute("aria-hidden", "true");
  for (let i = 0; i < n; i++) {
    const s = document.createElement("span");
    s.textContent = "€";
    s.style.cssText = `left:${(8 + Math.random() * 84).toFixed(1)}%;--d:${(Math.random() * 0.9).toFixed(2)}s;--t:${(1.3 + Math.random() * 1.1).toFixed(2)}s;--r:${Math.floor(Math.random() * 540 - 270)}deg`;
    c.append(s);
  }
  document.body.append(c);
  setTimeout(() => c.remove(), 3500);
}
