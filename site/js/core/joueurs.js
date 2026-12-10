// Couleurs, symboles et petits morceaux d'écran réutilisés par tous les jeux.
import { echap } from "./outils.js";
import { E } from "./etat.js";

// Une couleur ET un symbole par place (lisible même sans distinguer les couleurs).
export const COULEURS = [["#1D4ED8", "●", "bleu"], ["#D97000", "▲", "orange"], ["#15803D", "■", "vert"], ["#DB2777", "◆", "rose"], ["#7C3AED", "♥", "violet"]];
export const teinte = c => COULEURS[c] || COULEURS[0];
export const style = c => `style="--c:${teinte(c)[0]}"`;
export const pion = c => `<span class="pion" ${style(c)} aria-label="${teinte(c)[2]}">${teinte(c)[1]}</span> `;
/** Première couleur encore libre dans le salon. */
export const libre = (S, sauf) => {
  const prises = Object.entries(S.joueurs).filter(([id, j]) => id !== sauf && !j.parti).map(([, j]) => j.c);
  return COULEURS.findIndex((_, i) => !prises.includes(i));
};
/** « ● Nom (toi) » */
export const nom = (id, p) => pion(p.c) + echap(p.nom) + (id === E.moi.id ? " (toi)" : "");
/** Une ligne « gauche / droite », entourée de la couleur du joueur si on la donne. */
export const ligne = (a, b, c = "", coul = null) =>
  `<div class="ligne ${c}${coul === null ? "" : " j"}" ${coul === null ? "" : style(coul)}><span>${a}</span><span>${b}</span></div>`;
/** Le chrono et le compte à rebours sont mis à jour sans tout redessiner (voir ui.js). */
export const chrono = r => `<h2 id="temps">${r} s</h2>`;
export const rebours = r => `<b class="rebours">${r}</b>`;
/** Qui a validé : ● ✓ ou ● … */
export const pastilles = tous =>
  `<p>${tous.filter(([, p]) => p.joue && p.la).map(([, p]) => `<span class="pion" ${style(p.c)}>${teinte(p.c)[1]}${p.ok ? "✓" : "…"}</span>`).join(" &nbsp; ")}</p>`;
