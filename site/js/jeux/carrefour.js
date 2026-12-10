// Le carrefour infernal (coop) : chaque joueur tient les feux d'un ou deux bras du carrefour.
// L'hôte fait avancer la simulation (carrefour-moteur.js, un pas toutes les 500 ms) ; tout le monde dessine (carrefour-dessin.js).
import { E } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $, melange } from "../core/outils.js";
import { chrono, rebours, nom, ligne, style, teinte } from "../core/joueurs.js";
import { jouer, SONS, note, souffle } from "../core/son.js";
import { tampon, eclair, pluie } from "../core/anim.js";
import { TIC, CARTES, NOM_BRAS, creer, basculer, depasser, tic } from "./carrefour-moteur.js";
import { dessiner } from "./carrefour-dessin.js";

// Les sons du jeu sont déclarés ici : un jeu n'oblige jamais à modifier le cœur du site.
Object.assign(SONS, {
  klaxon: () => { note(330, 0, 0.18, { type: "square", vol: 0.09 }); note(415, 0, 0.18, { type: "square", vol: 0.09 }); },
  sirene: () => { note(660, 0, 0.18, { type: "triangle", vol: 0.1 }); note(880, 0.18, 0.18, { type: "triangle", vol: 0.1 }); },
  panne: () => { note(220, 0, 0.35, { type: "sawtooth", vol: 0.09, vers: 80 }); souffle(0.05, 0.3, 1200, 300, 0.12); },
  feu: () => note(1200, 0, 0.04, { type: "triangle", vol: 0.06 }),
  ouf: () => { note(500, 0, 0.1, { type: "triangle", vol: 0.1 }); note(700, 0.1, 0.18, { type: "triangle", vol: 0.1 }); }
});

const MANCHES = 3, DUREE = 60;
const ouverts = cx => [0, 1, 2, 3].filter(a => cx.prop[a]);
const actif = j => j && j.joue && j.la && !j.parti;
const visage = a => (a < 30 ? "🙂" : a < 55 ? "😐" : a < 80 ? "😠" : "🤬");
const niveau = a => (a < 30 ? "calme" : a < 55 ? "tendu" : a < 80 ? "furieux" : "explose");

/** Si le propriétaire d'un bras est parti, un autre joueur présent (le moins chargé) en prend les feux. */
function reaffecter(S, cx) {
  let change = false;
  const presents = Object.entries(S.joueurs).filter(([, j]) => actif(j)).map(([id]) => id);
  if (!presents.length) return false;
  for (const a of ouverts(cx)) {
    if (presents.includes(cx.prop[a])) continue;
    const charge = id => cx.prop.filter(p => p === id).length;
    cx.prop[a] = presents.slice().sort((x, y) => charge(x) - charge(y))[0];
    change = true;
  }
  return change;
}

const stats = (S, id) => (S.stats[id] || (S.stats[id] = { feux: 0, dep: 0 }));

const carrefour = {
  id: "carrefour",
  nom: "Le carrefour infernal",
  resume: "Vous tenez les feux. Les klaxons montent. Ne laissez pas la colère exploser !",
  mode: "equipe",
  manches: MANCHES,
  css: "css/jeux/carrefour.css",
  aide: `<li>Chacun tient <b>les feux de son bras</b> du carrefour (sa couleur est sur le feu). Touche ton bouton pour demander le vert, retouche-le pour passer au rouge.</li>
<li>Les deux axes ne peuvent <b>jamais être verts en même temps</b> : le carrefour fait le ménage tout seul, il faut juste se coordonner à voix haute !</li>
<li>Toute voiture à l'arrêt fait monter la <b>jauge d'énervement</b>. Si elle atteint le maximum, c'est l'embouteillage : manche perdue.</li>
<li>Ambulances, pompiers et police passent <b>en priorité</b> : donne-leur vite le vert.</li>
<li>Une voiture en panne bloque la file ? Touche <b>Dépasser</b> : la voiture juste derrière passe par la voie d'en face (ça énerve un peu, et il faut attendre avant de recommencer).</li>
<li>Attention à mamie et aux canards sur le passage piéton : tout s'arrête pendant qu'ils traversent.</li>
<li>Il y a 3 cartes, et il faut <b>réussir 2 cartes sur 3</b> pour gagner la partie. Clavier : flèches = feux, Maj + flèche = dépasser.</li>`,

  /* ---------- Règles ---------- */
  preparer(S) { S.reussites = 0; S.total = 0; return melange(CARTES.length).slice(0, MANCHES); },
  duree() { return DUREE; },
  nouvelleManche(S) {
    const ordre = Object.entries(S.joueurs).filter(([, j]) => j.joue && !j.parti).sort((a, b) => a[1].ordre - b[1].ordre).map(([id]) => id);
    S.cx = creer(S.ids[S.i], ordre);
    S.cx.dernier = Date.now();
    S.fini = false; S.stats = {};
  },
  /** Appelé par l'hôte ~5 fois par seconde : fait avancer la simulation par pas fixes de 500 ms. */
  tic(S, t) {
    const cx = S.cx;
    if (!cx || cx.fin) return false;
    let change = reaffecter(S, cx);
    if (!cx.dernier || t - cx.dernier > 3 * TIC) cx.dernier = t - TIC; // pause, relais d'hôte : on ne rattrape pas
    let n = 0;
    while (t - cx.dernier >= TIC && n < 3) {
      tic(cx); cx.dernier += TIC; n++; change = true;
      if (cx.fin) { S.fini = true; break; }
    }
    return change;
  },
  action(S, j, m) {
    const cx = S.cx;
    if (!cx || cx.fin || (m.action !== "feu" && m.action !== "depasse")) return false;
    const a = +m.a;
    if (!(a >= 0 && a < 4) || !cx.prop[a]) return false;
    if (cx.prop[a] !== m.id && cx.prop.includes(m.id)) return false; // seul le propriétaire du bras (ou un renfort sans bras) a la main
    const ok = m.action === "feu" ? basculer(cx, a) : depasser(cx, a);
    if (ok) { const s = stats(S, m.id); if (m.action === "feu") s.feux++; else s.dep++; }
    return ok;
  },
  reveler(S) {
    const cx = S.cx, ok = !cx.fin;
    if (ok) S.reussites++;
    S.total += cx.passes;
    Object.values(S.joueurs).forEach(j => { if (j.joue) j.score = S.total; });
    S.revele = { ok, carte: cx.carte, passes: cx.passes, pic: Math.round(cx.pic), t: cx.t, stats: S.stats };
  },
  gagne: S => S.reussites >= 2,
  effets(S) {
    const ids = Object.entries(S.joueurs).filter(([, p]) => p.joue).map(([id]) => id);
    return carrefour.gagne(S)
      ? [{ type: "recompense", titre: "Sifflet d'Or", texte: "chacun a le droit de diriger la circulation de la pièce avec un grand bras, jusqu'à la fin de la prochaine partie", ids }]
      : [{ type: "gage", titre: "Permis Retiré", texte: "chacun doit faire « tut-tut » avant de répondre à une question, jusqu'à la fin de la prochaine partie", ids }];
  },

  /* ---------- Écrans ---------- */
  vueQuestion(c) {
    const { S, j } = c, cx = S.cx, carte = CARTES[cx.carte];
    const miens = ouverts(cx).filter(a => cx.prop[a] === E.moi.id), mes = miens.length ? miens : ouverts(cx);
    const renfort = !miens.length;
    return `<div class="cx-ecran plein-ecran">
  <div class="haut"><span class="cx-nom">Carte ${S.i + 1}/${MANCHES} · ${carte.nom}</span>${chrono(c.reste)}</div>
  <div class="cx-jauge calme" id="cxj"><span class="cx-visage" id="cxv" aria-hidden="true">🙂</span><div class="cx-barre"><i id="cxr"></i><span>énervement</span></div><b id="cxn">0 %</b></div>
  <div class="cx-scene" id="cxs"><canvas id="cx" role="img" aria-label="Le carrefour vu d'en haut"></canvas><div class="cx-bulle" id="cxb" aria-live="polite"></div></div>
  ${renfort ? `<p class="cx-renfort">Tu es en renfort : tu aides sur tous les bras !</p>` : ""}
  <div class="cx-cmd n${mes.length}">${mes.map(a => { const p = S.joueurs[cx.prop[a]]; return `<div class="cx-bras" ${p ? style(p.c) : ""}>
    <button class="cx-feu rouge" data-feu="${a}" id="bf${a}"><i class="cx-led"></i>${NOM_BRAS[a]}</button>
    <button class="cx-dep" data-dep="${a}" id="bd${a}" disabled aria-label="Dépasser la panne, bras ${NOM_BRAS[a]}">↷</button></div>`; }).join("")}</div>
</div>`;
  },
  vueReveal(c) {
    const { S } = c, r = S.revele, carte = CARTES[r.carte];
    return `<h1>${r.ok ? "Carrefour sauvé !" : "Embouteillage !"}</h1>
<div class="carte cx-bilan ${r.ok ? "ok" : "ko"}"><p><b>${carte.nom}</b></p>
<p>${r.ok ? `${r.passes} voitures passées, énervement maximum : ${r.pic} %.` : `Le klaxon collectif a gagné au bout de ${Math.round(r.t * TIC / 1000)} s (${r.passes} voitures passées).`}</p>
${palmares(S, r.stats)}</div>
<p>Cartes réussies : ${S.reussites} sur ${S.i + 1} · il en faut 2.</p>
${c.hote ? `<button class="fort" id="suite">Carte suivante</button>` : ""}<p>Suite automatique dans ${rebours(c.reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    const gagne = carrefour.gagne(S);
    return `<h1>${S.abandon ? "Partie interrompue" : gagne ? "Circulation fluide !" : "Tout le monde est coincé..."}</h1>
${S.abandon ? "" : `<p>${gagne ? `${S.reussites} cartes sur ${MANCHES} sauvées, ${S.total} voitures passées. Chapeau, agents !` : `Seulement ${S.reussites} carte(s) sauvée(s) sur ${MANCHES}. Les klaxons résonnent encore.`}</p>`}
${tous.filter(([, p]) => p.joue).map(([id, p]) => ligne(nom(id, p), "", "", p.c)).join("")}`;
  },

  /* ---------- Interaction et dessin ---------- */
  lier() {
    $("app").querySelectorAll("[data-feu]").forEach(b => { b.onclick = () => { jouer("clic"); signe({ action: "feu", a: +b.dataset.feu }); }; });
    $("app").querySelectorAll("[data-dep]").forEach(b => { b.onclick = () => signe({ action: "depasse", a: +b.dataset.dep }); });
    demarrer();
  },
  surTouche(e) {
    const S = E.S, cx = S && S.cx;
    if (!cx || S.phase !== "question" || !S.joueurs[E.moi.id]) return;
    const a = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }[e.key];
    if (a === undefined || !cx.prop[a]) return;
    e.preventDefault();
    signe({ action: e.shiftKey ? "depasse" : "feu", a });
  },
  effetReveal(S) {
    if (S.revele.ok) pluie(["🚗", "🚌", "★"], 14);
    else { eclair(); tampon("EMBOUTEILLAGE !"); }
  },
  sonReveal: S => (S.revele.ok ? "gagne" : "klaxon"),
  sonFin(S) {
    return carrefour.gagne(S) && !S.abandon ? { son: "fanfare", pluie: ["🚦", "🚗", "★", "🚑"] } : { son: "triste" };
  }
};

/** Petit palmarès rigolo par joueur (qui a le plus touché les feux, qui a le plus dépassé). */
function palmares(S, st) {
  const ids = Object.keys(st || {});
  if (!ids.length) return "";
  const meilleur = k => ids.slice().sort((a, b) => st[b][k] - st[a][k])[0];
  const f = meilleur("feux"), d = meilleur("dep"), lg = [];
  if (st[f].feux > 0 && S.joueurs[f]) lg.push(ligne(nom(f, S.joueurs[f]), `Doigt de feu · ${st[f].feux} appuis`, "", S.joueurs[f].c));
  if (st[d].dep > 0 && S.joueurs[d]) lg.push(ligne(nom(d, S.joueurs[d]), `Roi du dépassement · ${st[d].dep}`, "", S.joueurs[d].c));
  return lg.join("");
}

/* ---------- Boucle d'affichage (canvas + jauge + boutons), sans jamais réécrire le HTML ---------- */
let boucle = 0, memo = {}, vu = {};

function demarrer() {
  cancelAnimationFrame(boucle); memo = {}; vu = {};
  const image = ms => {
    const cv = $("cx"), S = E.S;
    if (!cv || !S || !S.cx || S.phase !== "question") { boucle = 0; return; }
    boucle = requestAnimationFrame(image);
    const cx = S.cx;
    if (memo.t !== cx.t || memo.carte !== cx.carte) { if (memo.carte === cx.carte && memo.t !== undefined) evenements(S, cx); memo.t = cx.t; memo.carte = cx.carte; memo.t0 = ms; }
    taille(cv);
    const f = Math.min(1, (ms - memo.t0) / TIC);
    dessiner(cv.getContext("2d"), cv.width, cx, f, ms, memo, S.joueurs);
    maj(S, cx);
  };
  boucle = requestAnimationFrame(image);
}

/** Le canvas est carré, il prend la plus grande place possible dans sa zone, en netteté écran. */
function taille(cv) {
  const z = $("cxs"), cote = Math.max(120, Math.floor(Math.min(z.clientWidth, z.clientHeight)));
  const px = Math.round(cote * Math.min(2, window.devicePixelRatio || 1));
  if (cv.width !== px) { cv.width = cv.height = px; cv.style.width = cv.style.height = cote + "px"; }
}

function dire(txt) {
  const b = $("cxb");
  if (!b) return;
  b.textContent = txt; b.classList.remove("vu"); void b.offsetWidth; b.classList.add("vu");
}

/** Sons et bulle quand quelque chose se passe au carrefour. */
function evenements(S, cx) {
  const dits = [];
  for (const e of cx.ev) {
    const bras = NOM_BRAS[e.a];
    if (e.k === "prio") { jouer("sirene"); dits.push(`${["🚑 Ambulance", "🚓 Police", "🚒 Pompiers"][e.s] || "🚑 Urgence"} côté ${bras} !`); }
    else if (e.k === "panne") { jouer("panne"); dits.push(`💨 Panne côté ${bras} ! Dépasse !`); }
    else if (e.k === "depasse") { jouer("klaxon"); dits.push(`↷ Dépassement côté ${bras}`); }
    else if (e.k === "piet") dits.push(e.s ? `🦆 Les canards traversent (${bras})` : `👵 Mamie traverse (${bras})`);
    else if (e.k === "prio-ok") jouer("ouf");
    else if (e.k === "prio-tard") { jouer("klaxon"); dits.push(`😤 L'urgence a trop attendu (${bras})`); }
    else if (e.k === "vert") jouer("feu");
  }
  if (dits.length) dire(dits[0]);
  if (cx.ang >= 80 && !vu.alerte) { vu.alerte = 1; dire("📣 Ça klaxonne de partout !"); jouer("klaxon"); }
  if (cx.ang < 60) vu.alerte = 0;
}

/** Jauge et boutons : on modifie le DOM existant (les touchers ne sont jamais perdus). */
function maj(S, cx) {
  const ang = Math.round(cx.ang), niv = niveau(cx.ang);
  if (vu.ang !== ang) {
    vu.ang = ang; $("cxr").style.width = ang + "%"; $("cxn").textContent = ang + " %"; $("cxv").textContent = visage(ang);
    const j = $("cxj"); if (j) j.className = "cx-jauge " + niv;
  }
  for (let a = 0; a < 4; a++) {
    const bf = $("bf" + a); if (!bf) continue;
    const etat = cx.feu[a] === 1 ? "vert" : cx.feu[a] === 2 ? "orange" : cx.veut[a] ? "veut" : "rouge";
    if (vu["f" + a] !== etat) { vu["f" + a] = etat; bf.className = "cx-feu " + etat; }
    const bd = $("bd" + a);
    const panne = cx.cars.some(c => c.a === a && c.x > 0 && c.p >= 0), pret = panne && cx.cool[a] <= 0;
    const dd = pret ? "1" : cx.cool[a] > 0 ? "c" : "0";
    if (vu["d" + a] !== dd) { vu["d" + a] = dd; bd.disabled = !pret; bd.className = "cx-dep" + (pret ? " pret" : ""); }
  }
}

export default carrefour;
