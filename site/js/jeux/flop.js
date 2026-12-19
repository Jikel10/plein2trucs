// Money Flop : jeu en équipe. On répartit des liasses sur les réponses ; seule la bonne réponse garde l'argent.
import { E } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $, echap, melange, euros } from "../core/outils.js";
import { chrono, rebours, pastilles, nom, ligne, style, teinte } from "../core/joueurs.js";
import { jouer } from "../core/son.js";
import { tampon, eclair, chuteBillets, pluie } from "../core/anim.js";

const LIASSE = 10000;
/** Question en cours : la question normale, ou la question de la dernière chance. */
export const tour = S => (S.chance ? S.secours : S.ids[S.i]);
let revVue = null; // pour entendre les liasses posées par les autres

const flop = {
  id: "flop", nom: "Money Flop", resume: "Misez ensemble. La trappe a faim.", mode: "equipe", manches: 8,
  donnees: "data/flop.json", css: "css/jeux/flop.css", D: [],
  conseil: "🗣️ Discutez à voix haute pour décider ensemble : appel vocal ou même pièce, c'est le meilleur mode. La trappe, elle, n'écoute pas.",
  aide: `<li>Jeu en <b>équipe</b> : 10 liasses de 10 000 faux euros, 8 questions de 60 secondes.</li>
<li><b>+</b> pose une liasse sur une réponse, <b>−</b> la reprend. La couleur montre qui l'a posée.</li>
<li>Au moins une réponse doit rester <b>vide</b>. Une liasse non posée à la fin est perdue.</li>
<li>Quand tout est posé, chacun <b>valide</b>. Si une liasse bouge, il faut revalider.</li>
<li>Seul l'argent sur la bonne réponse est gardé.</li>
<li>Plus rien ? Une seule <b>dernière chance</b> : réussie, vous repartez avec 10 000 €.</li>
<li>De l'argent après la 8e question : partie gagnée !</li>`,

  /** Choisit les questions ; o = ordre des réponses (0 = la bonne). Plus on avance, moins il y a de réponses. */
  preparer(S) {
    const reponses = n => melange([0, ...melange(3).slice(0, n - 1).map(x => x + 1)]);
    const p = melange(flop.D.length);
    S.secours = { q: p[8], o: reponses(2) };
    S.argent = 10 * LIASSE; S.chance = false; S.chanceUsed = false;
    return Array.from({ length: flop.manches }, (_, m) => ({ q: p[m], o: reponses(m < 4 ? 4 : m < 7 ? 3 : 2) }));
  },
  duree() { return 60; },
  nouvelleManche(S) {
    S.mises = Array.from({ length: S.chance ? 1 : S.argent / LIASSE }, () => ({ p: -1, c: null }));
    S.rev = 0;
  },
  /** Messages des joueurs : poser/retirer une liasse, ou valider. */
  action(S, j, m) {
    if (m.action === "mise") return miser(S, m.id, m.k, m.sens > 0 ? 1 : -1);
    if (m.action) return false;
    const ok = !!m.ok && m.rep === String(S.rev) && S.mises.every(b => b.p >= 0);
    if (j.ok === ok) return false;
    j.ok = ok; return true;
  },
  reveler(S) {
    const t = tour(S), bon = t.o.indexOf(0), garde = S.mises.filter(b => b.p === bon).length, avant = S.chance ? 0 : S.argent;
    S.argent = garde * LIASSE;
    S.revele = { bon, avant, mises: S.mises, perdu: S.chance ? (garde ? 0 : LIASSE) : avant - garde * LIASSE };
  },
  suivante(S) {
    if (!S.argent) {
      if (!S.chanceUsed) { S.chance = S.chanceUsed = true; return "manche"; }
      return "fin";
    }
    S.chance = false;
    if (S.i + 1 < flop.manches) { S.i++; return "manche"; }
    return "fin";
  },

  vueQuestion: c => vueManche(c, true),
  vueReveal: c => vueManche(c, false),
  vueFin({ S, tous }) {
    const gagne = S.argent > 0;
    return `<h1>${S.abandon ? "Partie interrompue" : gagne ? "Victoire !" : "Oups, c'est raté !"}</h1>
    ${S.abandon ? "" : `<p>${gagne ? `Pluie de faux billets : ${euros(S.argent)} !` : "Des toiles d'araignée dans la cagnotte."}</p>`}
    ${tous.filter(([, p]) => p.joue).map(([id, p]) => ligne(nom(id, p), "", "", p.c)).join("")}`;
  },
  gagne: S => S.argent > 0,
  effets(S) {
    const ids = Object.entries(S.joueurs).filter(([, p]) => p.joue).map(([id]) => id);
    return S.argent > 0
      ? [{ type: "recompense", titre: "Coffres-Forts Humains", texte: "bombe le torse, vous êtes riches (en faux euros)", ids }]
      : [{ type: "gage", titre: "Paniers Percés", texte: "chacun dit « je suis fauché » avant de parler, jusqu'à la fin de la prochaine partie", ids }];
  },

  lier() {
    $("app").querySelectorAll("[data-m]").forEach(b => { b.onclick = () => signe({ action: "mise", k: +b.dataset.m, sens: +b.dataset.s }); });
    const okf = $("okf");
    if (okf) okf.onclick = () => {
      const S = E.S;
      E.brouillon.ok = !S.joueurs[E.moi.id].ok; E.brouillon.rep = String(S.rev);
      signe(); E.rendre();
    };
  },
  surRendu(S) {
    if (S.phase === "question") {
      if (revVue !== null && S.rev !== revVue && S.rev > 0) jouer("billet");
      revVue = S.rev;
    } else revVue = null;
  },
  /** Argent perdu : éclair rouge, billets qui tombent dans le trou, tampon si tout est perdu. Sinon, petite pluie d'euros. */
  effetReveal(S) {
    const r = S.revele;
    if (r.perdu > 0) {
      eclair(); chuteBillets(Math.min(30, 6 + (r.perdu / LIASSE) * 3));
      if (!S.argent) tampon("PERDU !");
    } else if (S.argent) pluie(["€", "€", "★"], 16);
  },
  sonReveal(S) {
    if (!S.argent) return "trappe";
    return S.argent < S.revele.avant ? "rate" : "gagne";
  },
  sonFin(S) {
    if (!S.abandon && S.argent > 0) return { son: "fanfare", pluie: ["€", "€", "10k", "€"] };
    return { son: "triste" };
  }
};

/** Pose (sens > 0) ou retire une liasse. Une réponse au moins doit rester vide. Toute modification annule les validations. */
function miser(S, id, k, sens) {
  const t = tour(S), c = S.joueurs[id].c;
  if (!(k >= 0 && k < t.o.length)) return false;
  if (sens > 0) {
    const l = S.mises.find(b => b.p === -1);
    if (!l) return false;
    const pleines = new Set(S.mises.filter(b => b.p >= 0).map(b => b.p));
    pleines.add(k);
    if (pleines.size >= t.o.length) return false;
    l.p = k; l.c = c;
  } else {
    const ici = S.mises.filter(b => b.p === k), l = ici.find(b => b.c === c) || ici[0];
    if (!l) return false;
    l.p = -1; l.c = c;
  }
  S.rev++;
  Object.values(S.joueurs).forEach(j => { j.ok = false; });
  return true;
}

/** Une liasse qui ressemble à un billet : fond vert, pièce €, bordure de la couleur du joueur qui l'a posée. */
const liasse = (c, i = 0) => `<span class="billet" style="--c:${c === null ? "#2f5d27" : teinte(c)[0]};--i:${i}"><i class="eu">€</i><b>10k</b></span>`;
/** Chevauche les liasses pour qu'elles tiennent toujours sur une ligne (n liasses dans une largeur de l px). */
const pile = (l, largeur) => {
  const n = l.length, m = n < 2 ? 0 : Math.min(4, (largeur - 54) / (n - 1) - 54);
  return `<div class="billets" style="--m:${m.toFixed(1)}px">${n ? l.map((b, i) => liasse(b.c, i)).join("") : "<span class='vide'>vide</span>"}</div>`;
};

/** Tout tient sur un seul écran, sans défilement : question, caisse, 2 à 4 réponses, bouton. */
function vueManche({ S, j, tous, reste, hote }, question) {
  const t = tour(S), q = flop.D[t.q], mises = question ? S.mises : S.revele.mises, n = t.o.length;
  const libres = mises.filter(b => b.p < 0), large = n === 4 ? 150 : 215;
  const cartes = t.o.map((a, k) => {
    const sur = mises.filter(b => b.p === k), bon = !question && k === S.revele.bon;
    return `<div class="carte rep${question ? "" : bon ? " bonne" : " trappe"}"><b>${echap(q[a + 1])}</b>${pile(sur, large)}
    ${question ? `<div class="duo"><button data-m="${k}" data-s="-1" aria-label="Retirer une liasse de ${echap(q[a + 1])}">−</button><button data-m="${k}" data-s="1" aria-label="Poser une liasse sur ${echap(q[a + 1])}">+</button></div>`
      : `<p>${bon ? "Bonne réponse ✓" : sur.length ? "Perdu !" : "Trappe"}</p>`}</div>`;
  }).join("");
  return `<div class="flop-ecran plein-ecran n${n}">
  <div class="haut"><span>${S.chance ? "Dernière chance !" : `Question ${S.i + 1}/${flop.manches}`}</span>${question ? chrono(reste) : ""}<span class="cagnotte">${euros(S.chance && question ? 0 : S.argent)}</span></div>
  <h2 class="q">${echap(q[0])}</h2>
  ${question ? `<div class="caisse"><span>${libres.length} à poser</span>${pile(libres.map(() => ({ c: null })), 190)}</div>`
    : `<p class="bilan ${S.revele.perdu > 0 ? "perdu" : "gagne"}">${S.argent ? (S.revele.perdu > 0 ? `− ${euros(S.revele.perdu)} · il reste ${euros(S.argent)}` : `Bravo ! Il vous reste ${euros(S.argent)}`) : "Tout est tombé dans la trappe !"}</p>`}
  <div class="reponses">${cartes}</div>
  ${question
    ? `<button class="fort" id="okf" data-son="valide" ${libres.length ? "disabled" : ""}>${j.ok ? "Annuler ma validation" : "Valider"}</button>${pastilles(tous)}`
    : `${hote ? `<button class="fort" id="suite">Continuer</button>` : ""}<p>Suite automatique dans ${rebours(reste)} s</p>`}
  </div>`;
}

export default flop;
