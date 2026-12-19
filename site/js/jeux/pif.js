// Le Juste Pif : chacun devine un nombre, le plus proche marque un point.
import { E } from "../core/etat.js";
import { signe, basculer } from "../core/salon.js";
import { $, echap, melange } from "../core/outils.js";
import { ligne, chrono, rebours, pastilles, pion, teinte } from "../core/joueurs.js";

const pif = {
  id: "pif", nom: "Le Juste Pif", resume: "Devinez le nombre. Le plus proche gagne.", mode: "versus", manches: 10,
  donnees: "data/pif.json", css: "css/jeux/pif.css", D: [],
  conseil: "🤫 Garde ton chiffre secret jusqu'à la révélation : ne le dis pas à voix haute et ne montre pas ton écran. En appel ou en présentiel, on se chambre après la manche !",
  aide: `<li>De 2 à 5 joueurs. L'un crée un salon et donne le code aux autres.</li>
<li>Chaque joueur a sa <b>couleur et son symbole</b> dans le salon.</li>
<li>Chaque réponse est un <b>nombre</b>. Tape-le puis <b>Valider</b>. Tu peux le modifier tant que la manche n'est pas finie.</li>
<li>À la fin, toutes les réponses s'affichent. <b>Le plus proche gagne 1 point</b>. Ex æquo : chacun son point.</li>
<li>Après 10 manches : le plus haut score gagne la partie (1 point pour la série), couronne pour lui, gage pour le dernier. Égalité parfaite : personne ne marque.</li>`,

  preparer() { return melange(pif.D.length).slice(0, pif.manches); },
  duree(S) { return pif.D[S.ids[S.i]][2]; },
  reveler(S) {
    const bonne = pif.D[S.ids[S.i]][1];
    const lignes = Object.entries(S.joueurs).filter(([, j]) => j.joue && (j.la || j.rep !== ""))
      .map(([id, j]) => ({ id, c: j.c, nom: j.nom, rep: j.rep, d: j.rep === "" ? null : Math.abs(Number(j.rep) - bonne) }));
    const min = Math.min(...lignes.filter(l => l.d !== null).map(l => l.d));
    lignes.forEach(l => { l.gagne = l.d !== null && l.d === min; if (l.gagne) S.joueurs[l.id].score++; });
    lignes.sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9));
    S.revele = lignes;
  },

  vueQuestion({ S, j, tous, reste }) {
    const q = pif.D[S.ids[S.i]], b = E.brouillon;
    const prets = tous.filter(([, p]) => p.joue && p.ok).length, total = tous.filter(([, p]) => p.joue && p.la).length;
    return `<div class="haut"><span>Manche ${S.i + 1} sur ${pif.manches}</span><span>${j.score} point(s)</span></div>
    ${chrono(reste)}<div class="carte"><h2>${q[0]}</h2></div>
    <div id="saisie" style="border-color:${teinte(j.c)[0]}">${b.rep || "?"}</div>
    <div class="pave">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "Effacer", "0", "Corriger"].map(k => `<button data-k="${k}" ${b.ok ? "disabled" : ""}>${k}</button>`).join("")}</div>
    <button class="fort" id="ok" data-son="valide">${b.ok ? "Modifier ma réponse" : "Valider"}</button>
    ${pastilles(tous)}<p>${prets} sur ${total} ont validé</p>`;
  },
  vueReveal({ S, reste, hote }) {
    const q = pif.D[S.ids[S.i]];
    return `<h2>${q[0]}</h2><div class="carte"><p>La bonne réponse</p><h1>${q[1]}</h1></div>
    ${S.revele.map(l => ligne((l.gagne ? "★ " : "") + pion(l.c) + echap(l.nom) + (l.id === E.moi.id ? " (toi)" : ""),
      l.rep === "" ? "pas de réponse" : `${echap(l.rep)}${l.d ? ` (à ${l.d})` : " (exact !)"}`, l.gagne ? "fluo" : "", l.c)).join("")}
    <p>★ : le plus proche, +1 point</p>
    ${hote ? `<button class="fort" id="suite">${S.i + 1 < pif.manches ? "Question suivante" : "Voir le classement"}</button>` : ""}
    <p>Suite automatique dans ${rebours(reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    const classes = tous.filter(([, p]) => p.joue);
    const haut = Math.max(...classes.map(([, p]) => p.score)), bas = Math.min(...classes.map(([, p]) => p.score));
    return `<h1>${S.abandon ? "Partie interrompue" : "Le verdict du pif"}</h1>
    ${classes.map(([id, p]) => ligne((p.score === haut && haut !== bas && !S.abandon ? '<span class="couronne" aria-hidden="true">♛</span> ' : "") + pion(p.c) + echap(p.nom) + (id === E.moi.id ? " (toi)" : ""), `${p.score} point(s)`, "", p.c)).join("")}
    ${S.abandon ? "" : haut === bas ? "<p class='fluo'>Égalité parfaite : personne ne marque le point de la série.</p>" : "<p>Le point de la série va au plus haut score.</p>"}`;
  },
  /** Gages et récompenses gardés pendant toute la vie du salon. */
  effets(S) {
    const cl = Object.entries(S.joueurs).filter(([, p]) => p.joue), sc = cl.map(([, p]) => p.score), haut = Math.max(...sc), bas = Math.min(...sc);
    if (haut === bas) return [];
    const de = v => cl.filter(([, p]) => p.score === v).map(([id]) => id);
    return [{ type: "recompense", titre: "Pif en Or", texte: "la couronne bancale est à toi", ids: de(haut) },
            { type: "gage", titre: "Nez Bouché", texte: "parle en te pinçant le nez jusqu'à la fin de la prochaine partie", ids: de(bas) }];
  },

  lier() { $("app").querySelectorAll("[data-k]").forEach(b => { b.onclick = () => taper(b.dataset.k); }); },
  surTouche(e) {
    if (/^\d$/.test(e.key)) taper(e.key);
    else if (e.key === "Backspace") taper("Corriger");
    else if (e.key === "Enter") { e.preventDefault(); basculer(); }
  },
  sonReveal(S, moi) {
    const l = S.revele.find(x => x.id === moi.id);
    if (!l || l.rep === "") return "atchoum";
    return l.gagne ? "gagne" : "rate";
  },
  sonFin(S, moi) {
    const cl = Object.values(S.joueurs).filter(p => p.joue), me = S.joueurs[moi.id];
    const haut = Math.max(...cl.map(p => p.score)), bas = Math.min(...cl.map(p => p.score));
    if (S.abandon) return { son: "triste" };
    if (haut === bas) return { son: "gagne" };
    if (me.score === haut) return { son: "fanfare", pluie: ["★", "♛", "●", "▲", "■"] };
    return { son: me.score === bas ? "triste" : "gagne" };
  }
};

function taper(k) {
  const S = E.S, b = E.brouillon;
  if (!S || S.jeu !== "pif" || S.phase !== "question" || S.pause || S.attente || b.ok) return;
  if (k === "Effacer") b.rep = ""; else if (k === "Corriger") b.rep = b.rep.slice(0, -1); else if (b.rep.length < 6) b.rep += k;
  E.rendre();
}

export default pif;
