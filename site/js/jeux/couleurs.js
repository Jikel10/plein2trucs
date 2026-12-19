// Coucouleurs (coop) : un mot s'affiche, chacun choisit en secret la teinte qui lui correspond dans une grande palette.
// Même teinte pour tout le monde : manche réussie.
import { E } from "../core/etat.js";
import { signe, basculer } from "../core/salon.js";
import { $, echap, melange } from "../core/outils.js";
import { ligne, chrono, rebours, pastilles, pion, nom, teinte } from "../core/joueurs.js";

const COLS = 12, SEUIL = 4;
const TEINTES = ["rouge", "orange", "jaune", "vert pomme", "vert", "vert menthe", "cyan", "bleu ciel", "bleu", "violet", "magenta", "rose"];
const NUANCES = [92, 80, 68, 56, 44, 32, 20];                                   // luminosité des 7 rangées de couleurs
const ADJ = ["très pâle", "pâle", "clair", "vif", "soutenu", "foncé", "très foncé"];
const GRIS = ["blanc", "gris perle", "gris très clair", "gris clair", "gris souris", "gris moyen", "gris acier", "gris ardoise", "gris foncé", "gris anthracite", "presque noir", "noir"];
const LIGNES = NUANCES.length + 1, TOTAL = COLS * LIGNES;                       // la dernière rangée : les gris

const coul = k => {
  const r = Math.floor(k / COLS), c = k % COLS;
  return r < NUANCES.length ? `hsl(${c * 30} 82% ${NUANCES[r]}%)` : `hsl(0 0% ${96 - c * 8.4}%)`;
};
const appelle = k => {
  const r = Math.floor(k / COLS), c = k % COLS;
  return r < NUANCES.length ? `${TEINTES[c]} ${ADJ[r]}` : GRIS[c];
};
const grille = (choisi, bloque, marques) => `<div class="cc-grille" role="group" aria-label="Palette de ${TOTAL} teintes">${Array.from({ length: TOTAL }, (_, k) => {
  const m = marques && marques.filter(x => x.rep === String(k));
  return `<button class="cc-case${choisi === String(k) ? " choisie" : ""}" data-t="${k}" style="background:${coul(k)}" aria-label="${appelle(k)}" aria-pressed="${choisi === String(k)}" ${bloque ? "disabled" : ""}>${m && m.length ? `<span class="cc-marques">${m.map(v => `<i style="--c:${teinte(v.c)[0]}">${teinte(v.c)[1]}</i>`).join("")}</span>` : ""}</button>`;
}).join("")}</div>`;

const couleurs = {
  id: "couleurs", nom: "Coucouleurs", resume: "Quelle couleur pour ce mot ? Pensez pareil !", mode: "equipe", manches: 7,
  donnees: "data/couleurs.json", css: "css/jeux/couleurs.css", D: [],
  conseil: "🤫 Ne dis pas ta couleur avant de valider : sinon ce n'est plus de la télépathie. Parlez-en seulement après la révélation.",
  aide: `<li>Jeu en <b>équipe</b>, de 2 à 5 joueurs. 7 manches de 15 secondes.</li>
<li>Un <b>mot</b> s'affiche (ce n'est jamais un objet « de couleur » : « gourde », pas « banane »).</li>
<li>Chacun touche, en secret, <b>la teinte</b> qui lui semble la plus juste dans la palette, puis <b>Valider</b>. Tu peux changer tant que la manche n'est pas finie.</li>
<li><b>Exactement la même case pour tous</b> : manche réussie. Sinon, ou si un joueur connecté n'a rien choisi : ratée.</li>
<li>${SEUIL} manches réussies sur 7 : l'équipe gagne la partie. Sinon, gage pour tout le monde.</li>`,

  preparer(S) { S.reussites = 0; return melange(couleurs.D.length).slice(0, couleurs.manches); },
  duree() { return 15; },
  reveler(S) {
    const votes = Object.entries(S.joueurs).filter(([, j]) => j.joue && j.la).map(([id, j]) => ({ id, c: j.c, nom: j.nom, rep: j.rep }));
    const choix = votes.filter(v => v.rep !== "");
    const reussi = votes.length >= 2 && choix.length === votes.length && votes.every(v => v.rep === votes[0].rep);
    // L'écart entre les deux choix les plus éloignés, en cases (pour le « presque »).
    const pos = choix.map(v => [Math.floor(+v.rep / COLS), +v.rep % COLS]);
    let ecart = 0;
    pos.forEach(a => pos.forEach(b => { ecart = Math.max(ecart, Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))); }));
    if (reussi) S.reussites++;
    S.revele = { votes, reussi, ecart, mot: couleurs.D[S.ids[S.i]] };
  },

  vueQuestion({ S, tous, reste }) {
    const b = E.brouillon;
    return `<div class="haut"><span>Manche ${S.i + 1} sur ${couleurs.manches}</span><span>${S.reussites} réussie(s)</span></div>
    ${chrono(reste)}<div class="carte cc-mot"><p>Quelle teinte pour</p><h2>${echap(couleurs.D[S.ids[S.i]])}</h2></div>
    ${grille(b.rep, b.ok)}
    <button class="fort" id="ok" data-son="valide" ${b.rep === "" ? "disabled" : ""}>${b.ok ? "Changer mon choix" : "Valider"}</button>
    ${pastilles(tous)}`;
  },
  vueReveal({ S, reste, hote }) {
    const r = S.revele;
    const note = r.reussi ? "Même teinte pour tous !" : r.votes.some(v => v.rep === "") ? "Quelqu'un n'a pas choisi..." : r.ecart <= 1 ? "Si près !" : r.ecart <= 3 ? "Dans le même quartier" : "Chacun voit midi à sa porte";
    return `<h1 class="${r.reussi ? "fluo" : ""}">${r.reussi ? "Télépathes !" : "Pas la même teinte"}</h1>
    <p>« ${echap(r.mot)} » · ${note}${r.reussi || r.votes.some(v => v.rep === "") ? "" : ` (écart max : ${r.ecart} case${r.ecart > 1 ? "s" : ""})`}</p>
    ${grille("", true, r.votes)}
    ${r.votes.map(v => ligne(pion(v.c) + echap(v.nom) + (v.id === E.moi.id ? " (toi)" : ""), v.rep === "" ? "rien choisi" : appelle(+v.rep), "", v.c)).join("")}
    <p>${S.reussites} manche(s) réussie(s) sur ${S.i + 1}</p>
    ${hote ? `<button class="fort" id="suite">${S.i + 1 < couleurs.manches ? "Manche suivante" : "Voir le verdict"}</button>` : ""}
    <p>Suite automatique dans ${rebours(reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    const gagne = S.reussites >= SEUIL;
    return `<h1>${S.abandon ? "Partie interrompue" : gagne ? "Même longueur d'onde !" : "Daltoniens collectifs..."}</h1>
    <p>${S.reussites} manche(s) réussie(s) sur ${couleurs.manches}</p>
    ${tous.filter(([, p]) => p.joue).map(([id, p]) => ligne(nom(id, p), S.abandon ? "" : gagne ? "esprit de groupe ✓" : "pas la même planète", "", p.c)).join("")}`;
  },
  gagne: S => S.reussites >= SEUIL,
  effets(S) {
    const ids = Object.entries(S.joueurs).filter(([, p]) => p.joue).map(([id]) => id);
    return S.reussites >= SEUIL
      ? [{ type: "recompense", titre: "Palette Magique", texte: "vous avez le droit de dire « on pense pareil » une fois, sans que personne ne puisse protester", ids }]
      : [{ type: "gage", titre: "Œil de Taupe", texte: "chacun décrit ce qu'il voit en annonçant sa couleur d'abord, jusqu'à la fin de la prochaine partie", ids }];
  },

  lier() { $("app").querySelectorAll("[data-t]").forEach(b => { b.onclick = () => choisir(b.dataset.t); }); },
  surTouche(e) { if (e.key === "Enter") { e.preventDefault(); basculer(); } },
  sonReveal(S) { return S.revele.reussi ? "gagne" : "rate"; },
  sonFin(S) {
    if (!S.abandon && S.reussites >= SEUIL) return { son: "fanfare", pluie: ["★", "♥", "●", "▲", "◆", "■"] };
    return { son: "triste" };
  }
};

function choisir(k) {
  const S = E.S;
  if (!S || S.phase !== "question" || S.pause || S.attente || E.brouillon.ok) return;
  E.brouillon.rep = k; signe(); E.rendre();
}

export default couleurs;
