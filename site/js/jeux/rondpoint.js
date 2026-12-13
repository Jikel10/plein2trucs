// Rond-point panique (coop) : chacun tient une entrée du rond-point et envoie les voitures une par une, au bon moment.
// L'hôte fait avancer la simulation (rondpoint-moteur.js, un pas toutes les 500 ms) ; tout le monde dessine (rondpoint-dessin.js).
import { E } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $ } from "../core/outils.js";
import { chrono, rebours, nom, ligne, style, teinte } from "../core/joueurs.js";
import { jouer, SONS, note } from "../core/son.js";
import { tampon, eclair, pluie } from "../core/anim.js";
import { TIC, NOM_BRAS, CARTES, creer, envoyer, tic, danger, bientot } from "./rondpoint-moteur.js";
import { dessiner } from "./rondpoint-dessin.js";

Object.assign(SONS, {
  klaxon: () => { note(330, 0, 0.18, { type: "square", vol: 0.09 }); note(415, 0, 0.18, { type: "square", vol: 0.09 }); },
  sirene: () => { note(660, 0, 0.18, { type: "triangle", vol: 0.1 }); note(880, 0.18, 0.18, { type: "triangle", vol: 0.1 }); },
  poule: () => { note(900, 0, 0.06, { type: "square", vol: 0.06 }); note(760, 0.08, 0.06, { type: "square", vol: 0.06 }); note(900, 0.16, 0.06, { type: "square", vol: 0.06 }); },
  ouf: () => { note(500, 0, 0.1, { type: "triangle", vol: 0.1 }); note(700, 0.1, 0.18, { type: "triangle", vol: 0.1 }); }
});

const MANCHES = 3, DUREE = 60, FLECHES = ["↑", "←", "↓", "→"];
const actif = j => j && j.joue && j.la && !j.parti;
const visage = a => (a < 30 ? "🙂" : a < 55 ? "😐" : a < 80 ? "😠" : "🤬");
const niveau = a => (a < 30 ? "calme" : a < 55 ? "tendu" : a < 80 ? "furieux" : "explose");

/** Si le propriétaire d'une entrée est parti, un autre joueur présent (le moins chargé) la reprend. */
function reaffecter(S, cx) {
  const presents = Object.entries(S.joueurs).filter(([, j]) => actif(j)).map(([id]) => id);
  if (!presents.length) return false;
  let change = false;
  for (let a = 0; a < 4; a++) {
    if (presents.includes(cx.prop[a])) continue;
    const charge = id => cx.prop.filter(p => p === id).length;
    cx.prop[a] = presents.slice().sort((x, y) => charge(x) - charge(y))[0]; change = true;
  }
  return change;
}

const rondpoint = {
  id: "rondpoint", nom: "Rond-point panique", mode: "equipe", manches: MANCHES, css: "css/jeux/rondpoint.css",
  resume: "Vous tenez les entrées du rond-point. Envoyez les voitures sans carambolage !",
  aide: `<li>Chacun tient <b>une entrée</b> du rond-point (ton nom est dans sa couleur). Les voitures y font la queue.</li>
<li>Touche ton bouton pour <b>envoyer une voiture</b> sur le rond-point. Une seule à chaque appui.</li>
<li>Regarde le <b>feu de ton entrée</b> : <b>vert</b> = tu peux y aller, <b>orange</b> = une voiture arrive, <b>rouge</b> = une voiture est juste avant ton entrée, <b>n'envoie pas</b> ! Sinon : carambolage, ton entrée est bloquée un moment et la colère monte.</li>
<li>Les voitures qui attendent trop font monter la <b>jauge d'énervement</b>. Si elle atteint le maximum, c'est l'embouteillage : carte perdue.</li>
<li>Les <b>urgences</b> (gyrophare) passent devant toute la file : envoie-les vite !</li>
<li>Une poule traverse ? L'entrée est bloquée un instant.</li>
<li>3 cartes de plus en plus dures, 60 secondes chacune. Il faut <b>réussir 2 cartes sur 3</b>. Clavier : les flèches correspondent aux entrées.</li>`,

  preparer(S) { S.reussites = 0; S.total = 0; return [0, 1, 2]; },
  duree() { return DUREE; },
  nouvelleManche(S) {
    const ordre = Object.entries(S.joueurs).filter(([, j]) => j.joue && !j.parti).sort((a, b) => a[1].ordre - b[1].ordre).map(([id]) => id);
    S.cx = creer(S.ids[S.i], ordre); S.cx.dernier = Date.now(); S.fini = false; S.stats = {};
  },
  /** Appelé par l'hôte ~5 fois par seconde : fait avancer la simulation par pas fixes de 500 ms. */
  tic(S, t) {
    const cx = S.cx;
    if (!cx || cx.fin) return false;
    let change = reaffecter(S, cx);
    if (!cx.dernier || t - cx.dernier > 3 * TIC) cx.dernier = t - TIC;
    let n = 0;
    while (t - cx.dernier >= TIC && n < 3) { tic(cx); cx.dernier += TIC; n++; change = true; if (cx.fin) { S.fini = true; break; } }
    return change;
  },
  action(S, j, m) {
    const cx = S.cx;
    if (!cx || cx.fin || m.action !== "go") return false;
    const a = +m.a;
    if (!(a >= 0 && a < 4) || !cx.prop[a]) return false;
    if (cx.prop[a] !== m.id && cx.prop.includes(m.id)) return false;     // seul le propriétaire (ou un renfort sans entrée) a la main
    const ok = envoyer(cx, a);
    if (ok) { const s = S.stats[m.id] || (S.stats[m.id] = { go: 0, casse: 0 }); s.go++; if (cx.ev.some(e => e.k === "casse")) s.casse++; }
    return ok;
  },
  reveler(S) {
    const cx = S.cx, ok = !cx.fin;
    if (ok) S.reussites++;
    S.total += cx.passes;
    Object.values(S.joueurs).forEach(j => { if (j.joue) j.score = S.total; });
    S.revele = { ok, carte: cx.carte, passes: cx.passes, pic: Math.round(cx.pic), t: cx.t, crashs: cx.crashs, stats: S.stats };
  },
  gagne: S => S.reussites >= 2,
  effets(S) {
    const ids = Object.entries(S.joueurs).filter(([, p]) => p.joue).map(([id]) => id);
    return rondpoint.gagne(S)
      ? [{ type: "recompense", titre: "Sifflet d'Or", texte: "chacun a le droit de diriger la circulation de la pièce avec un grand bras, jusqu'à la fin de la prochaine partie", ids }]
      : [{ type: "gage", titre: "Permis Retiré", texte: "chacun doit faire « tut-tut » avant de répondre à une question, jusqu'à la fin de la prochaine partie", ids }];
  },

  /* ---------- Écrans (le HTML ne change jamais pendant la manche : la boucle met le DOM à jour) ---------- */
  vueQuestion(c) {
    const { S } = c, cx = S.cx, carte = CARTES[cx.carte];
    const miens = [0, 1, 2, 3].filter(a => cx.prop[a] === E.moi.id), mes = miens.length ? miens : [0, 1, 2, 3];
    return `<div class="rp-ecran plein-ecran">
  <div class="haut"><span class="rp-nom">Carte ${S.i + 1}/${MANCHES} · ${carte.nom}</span>${chrono(c.reste)}</div>
  <div class="rp-jauge calme" id="rpj"><span class="rp-visage" id="rpv" aria-hidden="true">🙂</span><div class="rp-barre"><i id="rpr"></i><span>énervement</span></div><b id="rpn">0 %</b></div>
  <div class="rp-scene" id="rps"><canvas id="rp" role="img" aria-label="Le rond-point vu d'en haut"></canvas><div class="rp-bulle" id="rpb" aria-live="polite"></div></div>
  ${miens.length ? "" : `<p class="rp-renfort">Tu es en renfort : tu aides sur toutes les entrées !</p>`}
  <div class="rp-cmd n${mes.length}">${mes.map(a => { const p = S.joueurs[cx.prop[a]]; return `<button class="rp-go vert" data-go="${a}" id="bg${a}" ${p ? style(p.c) : ""}><span class="rp-fl">${FLECHES[a]}</span><b>${NOM_BRAS[a]}</b><em id="bq${a}">0</em></button>`; }).join("")}</div>
</div>`;
  },
  vueReveal(c) {
    const { S } = c, r = S.revele, carte = CARTES[r.carte];
    return `<h1>${r.ok ? "Rond-point sauvé !" : "Embouteillage !"}</h1>
<div class="carte rp-bilan ${r.ok ? "ok" : "ko"}"><p><b>${carte.nom}</b></p>
<p>${r.ok ? `${r.passes} voitures passées, énervement maximum : ${r.pic} %.` : `Le klaxon collectif a gagné au bout de ${Math.round(r.t * TIC / 1000)} s (${r.passes} voitures passées).`}</p>
<p>${r.crashs ? `${r.crashs} carambolage(s).` : "Aucun carambolage, bravo !"}</p>${palmares(S, r.stats)}</div>
<p>Cartes réussies : ${S.reussites} sur ${S.i + 1} · il en faut 2.</p>
${c.hote ? `<button class="fort" id="suite">${S.i + 1 < MANCHES ? "Carte suivante" : "Voir le verdict"}</button>` : ""}<p>Suite automatique dans ${rebours(c.reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    const gagne = rondpoint.gagne(S);
    return `<h1>${S.abandon ? "Partie interrompue" : gagne ? "Circulation fluide !" : "Tout le monde est coincé..."}</h1>
${S.abandon ? "" : `<p>${gagne ? `${S.reussites} cartes sur ${MANCHES} sauvées, ${S.total} voitures passées. Chapeau, agents !` : `Seulement ${S.reussites} carte(s) sauvée(s) sur ${MANCHES}. Les klaxons résonnent encore.`}</p>`}
${tous.filter(([, p]) => p.joue).map(([id, p]) => ligne(nom(id, p), "", "", p.c)).join("")}`;
  },

  lier() {
    $("app").querySelectorAll("[data-go]").forEach(b => { b.onpointerdown = e => { e.preventDefault(); jouer("clic"); signe({ action: "go", a: +b.dataset.go }); }; });
    demarrer();
  },
  surTouche(e) {
    const S = E.S, cx = S && S.cx;
    if (!cx || S.phase !== "question" || !S.joueurs[E.moi.id]) return;
    const a = { ArrowUp: 0, ArrowLeft: 1, ArrowDown: 2, ArrowRight: 3 }[e.key];
    if (a === undefined) return;
    e.preventDefault(); signe({ action: "go", a });
  },
  effetReveal(S) { if (S.revele.ok) pluie(["🚗", "🚌", "★"], 14); else { eclair(); tampon("EMBOUTEILLAGE !"); } },
  sonReveal: S => (S.revele.ok ? "gagne" : "klaxon"),
  sonFin(S) { return rondpoint.gagne(S) && !S.abandon ? { son: "fanfare", pluie: ["🚦", "🚗", "★", "🚑"] } : { son: "triste" }; }
};

/** Petit palmarès rigolo (qui a envoyé le plus de voitures, qui a fait le plus de carambolages). */
function palmares(S, st) {
  const ids = Object.keys(st || {}).filter(id => S.joueurs[id]);
  if (!ids.length) return "";
  const top = k => ids.slice().sort((a, b) => st[b][k] - st[a][k])[0], f = top("go"), c = top("casse"), lg = [];
  if (st[f].go > 0) lg.push(ligne(nom(f, S.joueurs[f]), `Doigt d'or · ${st[f].go} voitures`, "", S.joueurs[f].c));
  if (st[c].casse > 0) lg.push(ligne(nom(c, S.joueurs[c]), `Roi du carambolage · ${st[c].casse}`, "", S.joueurs[c].c));
  return lg.join("");
}

/* ---------- Boucle d'affichage (canvas + jauge + boutons), sans jamais réécrire le HTML ---------- */
let boucle = 0, memo = {}, vu = {};

function demarrer() {
  cancelAnimationFrame(boucle); memo = { voit: new Map() }; vu = {};
  const image = ms => {
    const cv = $("rp"), S = E.S;
    if (!cv || !S || !S.cx || S.phase !== "question") { boucle = 0; return; }
    boucle = requestAnimationFrame(image);
    const cx = S.cx, dt = Math.min(0.1, (ms - (memo.ms || ms)) / 1000); memo.ms = ms;
    if (memo.t !== cx.t || memo.carte !== cx.carte) { if (memo.carte === cx.carte && memo.t !== undefined) evenements(cx, ms); memo.t = cx.t; memo.carte = cx.carte; }
    const px = taille(cv), joueurs = {};
    Object.entries(S.joueurs).forEach(([id, j]) => { joueurs[id] = { couleur: teinte(j.c)[0] }; });
    dessiner(cv.getContext("2d"), px, cx, ms, dt, memo, joueurs, E.moi.id);
    maj(cx);
  };
  boucle = requestAnimationFrame(image);
}

/** Le canvas est carré : il prend la plus grande place possible, en netteté écran. Renvoie sa taille en pixels. */
function taille(cv) {
  const z = $("rps"), cote = Math.max(120, Math.floor(Math.min(z.clientWidth, z.clientHeight))), px = Math.round(cote * Math.min(2, window.devicePixelRatio || 1));
  if (cv.width !== px) { cv.width = cv.height = px; cv.style.width = cv.style.height = cote + "px"; }
  return px;
}
function dire(txt) { const b = $("rpb"); if (!b) return; b.textContent = txt; b.classList.remove("vu"); void b.offsetWidth; b.classList.add("vu"); }

/** Sons et bulle quand quelque chose se passe. */
function evenements(cx, ms) {
  let dit = "";
  for (const e of cx.ev) {
    const bras = NOM_BRAS[e.a];
    if (e.k === "urgence") { jouer("sirene"); dit = dit || `🚨 Urgence côté ${bras} !`; }
    else if (e.k === "casse") { jouer("klaxon"); memo.boum = { a: e.a, t: ms }; dit = dit || `💥 Carambolage côté ${bras} !`; }
    else if (e.k === "poule") { jouer("poule"); dit = dit || `🐔 Une poule traverse côté ${bras}`; }
    else if (e.k === "urgence-ok") jouer("ouf");
    else if (e.k === "urgence-tard") { jouer("klaxon"); dit = dit || `😤 L'urgence a trop attendu (${bras})`; }
  }
  if (dit) dire(dit);
  if (cx.ang >= 80 && !vu.alerte) { vu.alerte = 1; dire("📣 Ça klaxonne de partout !"); jouer("klaxon"); }
  if (cx.ang < 60) vu.alerte = 0;
}

/** Jauge et boutons : on modifie le DOM existant (les touchers ne sont jamais perdus). */
function maj(cx) {
  const ang = Math.round(cx.ang);
  if (vu.ang !== ang) { vu.ang = ang; $("rpr").style.width = ang + "%"; $("rpn").textContent = ang + " %"; $("rpv").textContent = visage(ang); $("rpj").className = "rp-jauge " + niveau(cx.ang); }
  for (let a = 0; a < 4; a++) {
    const b = $("bg" + a); if (!b) continue;
    const n = cx.q[a].length, etat = cx.bloc[a] > 0 ? "bloc" : !n ? "vide" : danger(cx, a) ? "rouge" : bientot(cx, a) ? "orange" : "vert";
    if (vu["e" + a] !== etat) { vu["e" + a] = etat; b.className = "rp-go " + etat; }
    const q = $("bq" + a), txt = cx.bk[a] === "poule" && cx.bloc[a] > 0 ? "🐔" : cx.bloc[a] > 0 ? "💥" : String(n);
    if (vu["q" + a] !== txt) { vu["q" + a] = txt; q.textContent = txt; }
  }
}

export default rondpoint;
