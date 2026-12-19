// Écrans de la série de parties d'un salon : salon, fin de partie, bilan final (victoire coop ou podium versus).
// La logique (comptage, points, gages et récompenses) est dans salon.js ; ici, seulement l'affichage.
import { E } from "./etat.js";
import { REGLES as R } from "./reglages.js";
import { echap } from "./outils.js";
import { pion, nom, ligne, teinte } from "./joueurs.js";
import { JEUX } from "../jeux/registre.js";

const qui = (S, l) => l.filter(id => S.joueurs[id]).map(id => pion(S.joueurs[id].c) + echap(S.joueurs[id].nom)).join(", ");
const nomJeu = id => (JEUX[id] || { nom: id }).nom;
export const regleTexte = S => (S.regle === "coop" ? "Salon coop : tous ensemble" : "Salon versus : chacun pour soi");

/** Une pastille par partie : à venir, en cours, gagnée ou perdue (coop), point marqué (versus). */
export function suivi(S) {
  const se = S.serie;
  const cases = Array.from({ length: se.total }, (_, k) => {
    const r = se.resultats[k];
    if (!r) return `<span class="case${k === se.n ? " en-cours" : ""}">${k + 1}</span>`;
    if (S.regle === "coop") return `<span class="case ${r.gagne ? "ok" : "ko"}">${r.gagne ? "✓" : "✗"}</span>`;
    const g = r.gagnants.length === 1 && S.joueurs[r.gagnants[0]];
    if (g) return `<span class="case vic" style="--c:${teinte(g.c)[0]}" title="Point pour ${echap(g.nom)}">${teinte(g.c)[1]}</span>`;
    return `<span class="case ega" title="égalité">=</span>`;
  }).join("");
  const v = se.resultats.filter(r => r.gagne).length;
  const detail = S.regle === "coop" ? `${v} victoire(s) sur ${R.VICTOIRES} nécessaires` : "1 point à chaque partie gagnée : le rond prend la couleur et le symbole du vainqueur (gris : égalité)";
  return `<div class="suivi">${cases}</div><p><small>${detail}</small></p>`;
}

/** Gages et récompenses gagnés depuis le début du salon (ou seulement ceux de la partie, avec filtre). */
export function souvenirs(S, titre, filtre = () => true) {
  const l = S.serie.effets.filter(filtre);
  if (!l.length) return "";
  return `<div class="carte souvenirs"><h2>${titre}</h2>${l.map(e => `<p class="effet"><span class="tag ${e.type}">${e.type === "gage" ? "Gage" : "Récompense"}</span> <b>${echap(e.titre)}</b> : ${echap(e.texte)}<br><small>Partie ${e.n} · ${qui(S, e.ids)}</small></p>`).join("")}</div>`;
}

/** Salon (avant chaque partie). */
export function vueSalon(S, tous, hote, g, choix) {
  const se = S.serie, vivants = tous.filter(([, p]) => p.la).length;
  return `<span class="regle ${S.regle}">${regleTexte(S)}</span>
  <p>Code du salon</p><h1 class="fluo">${echap(E.code)}</h1><button id="inviter">Inviter avec un lien</button><p>${tous.length} coussin(s) sur ${R.MAX}</p>
  ${tous.map(([id, p]) => ligne(nom(id, p), (!p.la ? "coupé" : id === S.hote ? "hôte" : "prêt") + (S.regle === "versus" ? ` · ${se.pts[id] || 0} pt` : ""), "", p.c)).join("")}
  ${Array(R.MAX - tous.length).fill(`<div class="ligne vide"><span>Coussin libre... zzz</span></div>`).join("")}
  <div class="carte"><p>Partie ${se.n + 1} sur ${se.total}</p>${suivi(S)}<h2>${g.nom}</h2><p>${g.resume}</p>${g.conseil ? `<p class="conseil">${echap(g.conseil)}</p>` : ""}${hote && choix.length > 1 ? `<button id="changer">Changer de jeu</button>` : ""}</div>
  ${souvenirs(S, "Gages et récompenses du salon")}
  ${hote ? `<button class="fort" id="go" ${vivants < 2 ? "disabled" : ""}>Lancer la partie ${se.n + 1}</button>${tous.length < 2 ? "<p>Il faut au moins 2 joueurs.</p>" : ""}` : "<p>L'hôte lance la partie.</p>"}
  <button id="sortir">Quitter le salon</button>`;
}

/** Ajouté sous l'écran de fin de chaque jeu : gages et récompenses de la partie, avancée de la série, boutons. */
export function blocFin(S, hote) {
  const se = S.serie, derniere = se.n >= se.total;
  if (S.abandon) return `<p>Partie interrompue : elle ne compte pas dans la série.</p>
    ${hote ? `<button class="fort" id="retour">Retour au salon</button>` : "<p>L'hôte peut relancer.</p>"}<button id="sortir">Quitter</button>`;
  return `${souvenirs(S, "Gages et récompenses", e => e.n === se.n)}
  <div class="carte"><p>Partie ${se.n} sur ${se.total} terminée</p>${suivi(S)}</div>
  ${hote ? `<button class="fort" id="retour">${derniere ? "Voir le bilan de la série" : "Partie suivante"}</button>` : "<p>L'hôte continue la série.</p>"}
  <button id="sortir">Quitter</button>`;
}

/** Résultat final : coop = victoires sur les parties ; versus = classement avec ex æquo (rang commun, rang suivant sauté). */
export function resultatSerie(S) {
  const se = S.serie;
  if (S.regle === "coop") { const v = se.resultats.filter(r => r.gagne).length; return { gagne: v >= R.VICTOIRES, victoires: v }; }
  const ids = Object.entries(S.joueurs).filter(([id, j]) => !j.parti || se.pts[id]).map(([id]) => id)
    .sort((a, b) => (se.pts[b] || 0) - (se.pts[a] || 0) || S.joueurs[a].ordre - S.joueurs[b].ordre);
  const groupes = [];
  ids.forEach((id, k) => {
    const p = se.pts[id] || 0, dernier = groupes[groupes.length - 1];
    if (dernier && dernier.pts === p) dernier.ids.push(id); else groupes.push({ pts: p, ids: [id], rang: k + 1 });
  });
  return { groupes };
}

export function sonSerie(S, moi) {
  const r = resultatSerie(S), fete = { son: "fanfare", pluie: ["★", "♛", "♥", "●", "▲", "◆"] };
  if (S.regle === "coop") return r.gagne ? fete : { son: "triste" };
  return r.groupes[0].ids.includes(moi.id) ? fete : { son: "gagne" };
}

const rang = g => (g.rang === 1 ? "1er" : g.rang + "e");
function podium(S, groupes) {
  const haut = groupes.slice(0, 3), ordre = haut.length === 3 ? [1, 0, 2] : haut.length === 2 ? [1, 0] : [0];
  const marches = ordre.map(k => {
    const g = haut[k];
    return `<div class="marche m${k + 1}" style="--k:${k}"><div class="qui">${g.ids.map(id => `<span>${pion(S.joueurs[id].c)}${echap(S.joueurs[id].nom)}</span>`).join("")}<small>${g.pts} pt</small></div>
    <div class="bloc">${g.rang === 1 ? "♛" : ""}<span>${rang(g)}</span>${g.ids.length > 1 ? "<small>ex æquo</small>" : ""}</div></div>`;
  }).join("");
  const reste = groupes.slice(3).map(g => ligne(`${rang(g)} · ${qui(S, g.ids)}`, `${g.pts} pt${g.ids.length > 1 ? " (ex æquo)" : ""}`)).join("");
  return `<div class="podium">${marches}</div>${reste}`;
}

/** Bilan de la série. */
export function vueSerie(S, hote) {
  const se = S.serie, r = resultatSerie(S);
  const parties = `<div class="carte"><h2>Les ${se.total} parties</h2>${se.resultats.map((p, k) => ligne(`${k + 1}. ${nomJeu(p.jeu)}`,
    S.regle === "coop" ? (p.gagne ? "✓ gagnée" : "✗ perdue") : p.gagnants.length ? qui(S, p.gagnants) : "égalité")).join("")}</div>`;
  const fin = `${souvenirs(S, "Gages et récompenses du salon")}
  ${hote ? `<button class="fort" id="rejouer">Nouvelle série (même salon)</button>` : "<p>L'hôte peut lancer une nouvelle série.</p>"}
  <button id="sortir">Quitter</button>`;
  if (S.regle === "coop") {
    return `<div class="scene"><div class="trophee ${r.gagne ? "" : "triste"}" aria-hidden="true">${r.gagne ? "♛" : "✗"}</div></div>
    <h1>${r.gagne ? "Série gagnée !" : "Série perdue..."}</h1>
    <p>${r.victoires} victoire(s) sur ${se.total} parties (il en fallait ${R.VICTOIRES}).</p>${parties}${fin}`;
  }
  const premiers = r.groupes[0];
  return `<h1>Le podium</h1>
  <p>${premiers.ids.length > 1 ? "Égalité en tête : on partage la couronne !" : `${qui(S, premiers.ids)} remporte la série.`}</p>
  ${podium(S, r.groupes)}${parties}${fin}`;
}
