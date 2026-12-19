// On juge ? : jeu en équipe. Tout le monde vote pour la pire bêtise ; il faut voter pareil.
import { E } from "../core/etat.js";
import { signe, basculer } from "../core/salon.js";
import { $, echap, melange } from "../core/outils.js";
import { ligne, chrono, rebours, pastilles, pion, nom } from "../core/joueurs.js";

const juge = {
  id: "juge", nom: "On juge ?", resume: "Trouvez ensemble la même pire bêtise.", mode: "equipe", manches: 10, seuil: 5,
  donnees: "data/juge.json", css: "css/jeux/juge.css", D: [],
  conseil: "🗣️ Jeu fait pour parler : en appel vocal ou en présentiel, discutez à voix haute pour vous mettre d'accord !",
  aide: `<li>Jeu en <b>équipe</b>, de 2 à 5 joueurs.</li>
<li>2 ou 3 personnages ont fait une bêtise. Chacun vote en secret pour <b>la pire</b>, en 20 secondes.</li>
<li>Touche une carte puis <b>Valider</b>. Tu peux changer tant que la manche n'est pas finie.</li>
<li><b>Tous la même carte</b> : manche réussie. Sinon, ou si un joueur connecté n'a pas voté : ratée.</li>
<li>5 manches réussies sur 10 : l'équipe gagne la partie. Sinon, nez de clown pour tout le monde.</li>`,

  preparer(S) {
    S.reussites = 0;
    const paquet = melange(juge.D.length);
    return Array.from({ length: juge.manches }, (_, m) => paquet.splice(0, m % 3 === 2 ? 2 : 3));
  },
  duree() { return 20; },
  reveler(S) {
    const votes = Object.entries(S.joueurs).filter(([, j]) => j.joue && j.la).map(([id, j]) => ({ id, c: j.c, nom: j.nom, rep: j.rep }));
    const reussi = votes.length >= 2 && votes[0].rep !== "" && votes.every(v => v.rep === votes[0].rep);
    if (reussi) S.reussites++;
    S.revele = { votes, reussi };
  },

  vueQuestion({ S, tous, reste }) {
    const b = E.brouillon;
    return `<div class="haut"><span>Manche ${S.i + 1} sur ${juge.manches}</span><span>${S.reussites} réussie(s)</span></div>
    ${chrono(reste)}<h2>Quelle est la pire ?</h2>
    ${S.ids[S.i].map((c, k) => `<button class="choix" data-v="${k}" aria-pressed="${b.rep === String(k)}" ${b.ok ? "disabled" : ""}>${juge.D[c]}</button>`).join("")}
    <button class="fort" id="ok" data-son="valide" ${b.rep === "" ? "disabled" : ""}>${b.ok ? "Changer mon vote" : "Valider"}</button>
    ${pastilles(tous)}`;
  },
  vueReveal({ S, reste, hote }) {
    const V = S.revele.votes;
    return `<h1 class="${S.revele.reussi ? "fluo" : ""}">${S.revele.reussi ? "Complices !" : "Pas d'accord !"}</h1>
    <p>${S.revele.reussi ? "Le marteau couine de joie." : "Puni pour manque de complicité."}</p>
    ${S.ids[S.i].map((c, k) => `<div class="carte"><p>${juge.D[c]}</p>${V.filter(v => v.rep === String(k)).map(v => ligne(pion(v.c) + echap(v.nom) + (v.id === E.moi.id ? " (toi)" : ""), "a voté ici", "", v.c)).join("")}</div>`).join("")}
    ${V.filter(v => v.rep === "").map(v => ligne(pion(v.c) + echap(v.nom), "pas de vote", "", v.c)).join("")}
    <p>${S.reussites} manche(s) réussie(s) sur ${S.i + 1}</p>
    ${hote ? `<button class="fort" id="suite">${S.i + 1 < juge.manches ? "Manche suivante" : "Voir le verdict"}</button>` : ""}
    <p>Suite automatique dans ${rebours(reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    const equipe = tous.filter(([, p]) => p.joue), gagne = S.reussites >= juge.seuil;
    return `<h1>${S.abandon ? "Partie interrompue" : gagne ? "Victoire !" : "Oups, c'est raté !"}</h1>
    <p>${S.reussites} manche(s) réussie(s)</p>
    ${equipe.map(([id, p]) => ligne(nom(id, p), S.abandon ? "" : gagne ? "★ tamponné" : 'nez de clown<i class="nez" aria-hidden="true"></i>', "", p.c)).join("")}`;
  },
  gagne: S => S.reussites >= juge.seuil,
  effets(S) {
    const ids = Object.entries(S.joueurs).filter(([, p]) => p.joue).map(([id]) => id);
    return S.reussites >= juge.seuil
      ? [{ type: "recompense", titre: "Cerveau Collectif", texte: "un tampon doré pour chacun", ids }]
      : [{ type: "gage", titre: "Nez de clown pour tous", texte: "un nez rouge (même imaginaire) jusqu'à la fin de la prochaine partie", ids }];
  },

  lier() { $("app").querySelectorAll("[data-v]").forEach(b => { b.onclick = () => voter(b.dataset.v); }); },
  surTouche(e) { if (e.key === "Enter") { e.preventDefault(); basculer(); } },
  sonReveal(S) { return S.revele.reussi ? "gagne" : "rate"; },
  sonFin(S) {
    if (!S.abandon && S.reussites >= juge.seuil) return { son: "fanfare", pluie: ["★", "♥", "●", "▲", "◆"] };
    return { son: "triste" };
  }
};

function voter(k) {
  const S = E.S;
  if (!S || S.phase !== "question" || S.pause || S.attente || E.brouillon.ok) return;
  E.brouillon.rep = k; signe(); E.rendre();
}

export default juge;
