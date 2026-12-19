// Cher guide (coop) : un joueur (l'élu) traverse un damier piégé en aveugle, les autres (les guides) gagnent des indices
// en réussissant de petits mini-jeux. Des crocodiles remontent derrière l'élu : plus il y a de guides, plus ils vont vite.
import { E, hote } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $, echap, melange } from "../core/outils.js";
import { chrono, rebours, pion, nom, ligne as ligneJ, teinte } from "../core/joueurs.js";
import { jouer, SONS, note, souffle } from "../core/son.js";
import { secouer, eclair, tampon, pluie } from "../core/anim.js";
import { DEFIS, graineRnd, hash } from "./cherguide-defis.js";
import { W, nomCase, ligne, plateau, dessiner } from "./cherguide-scene.js";

Object.assign(SONS, {
  indice: () => { note(660, 0, 0.1, { type: "triangle", vol: 0.12 }); note(880, 0.1, 0.1, { type: "triangle", vol: 0.12 }); note(1320, 0.2, 0.2, { type: "triangle", vol: 0.12 }); },
  croc: () => { note(140, 0, 0.12, { type: "sawtooth", vol: 0.1, vers: 70 }); souffle(0.02, 0.1, 2500, 900, 0.18); }
});

const M = 7, VIES = 3, V0 = 0.036, GEL = 1500, CAP = 330;      // mini-jeux par guide, vies, vitesse des crocs par guide (lignes/s), pause après une chute, durée max (s)
const T = {};                                                   // horloge de l'hôte
const joueursDe = S => Object.entries(S.joueurs).filter(([, j]) => j.joue);
const present = (S, id) => { const j = S.joueurs[id]; return !!j && j.la && !j.parti; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** 3 nouvelles cases sûres : la suite du chemin (devant l'élu ou sur sa ligne), puis des cases sûres proches. */
function indice(S) {
  const vu = new Set(S.vu), out = [];
  for (const k of S.chemin) { if (out.length >= 3) break; if (!vu.has(k) && ligne(k) >= S.py) out.push(k); }
  if (out.length < 3) {
    const extra = [];
    for (let k = W; k < W * (S.R - 1); k++) if (S.piege[k] === "0" && !vu.has(k) && !out.includes(k) && ligne(k) >= S.py && ligne(k) <= S.py + 6) extra.push(k);
    melange(extra).forEach(k => { if (out.length < 3) out.push(k); });
  }
  return out;
}
function terminer(S, gagne, raison) { S.fini = true; S.gagne = gagne; S.raison = raison; }

const cherguide = {
  id: "cherguide", nom: "Cher guide", resume: "Un joueur avance à l'aveugle, les autres lui dévoilent le chemin.", mode: "equipe", manches: 1,
  css: "css/jeux/cherguide.css",
  conseil: "🗣️ Les guides peuvent parler librement (appel vocal ou même pièce), mais celui qui avance à l'aveugle ne regarde que son propre écran.",
  aide: `<li>Jeu en <b>équipe</b>, de 2 à 5 joueurs. À chaque partie, un joueur est <b>l'élu</b>, les autres sont <b>ses guides</b> (l'élu change à chaque partie).</li>
<li><b>L'élu</b> est sur un damier de cases qui se ressemblent toutes. Certaines sont des <b>trappes</b>. Il avance avec les flèches (ou les boutons, ou un glissement du doigt). Les <b>crocodiles</b> remontent derrière lui : il faut se dépêcher !</li>
<li>Atteins la <b>ligne d'arrivée</b> (en haut) pour gagner. Tomber dans une trappe coûte une vie (3 vies) et ramène à la dernière case sûre.</li>
<li><b>Les guides</b> jouent à 7 petits mini-jeux, de plus en plus durs. Chaque mini-jeu réussi donne <b>3 cases sûres</b> à l'élu, notées comme aux échecs (par exemple B3, C3, C4).</li>
<li>Un mini-jeu raté ne donne rien. Plus il y a de guides, plus il y a d'indices, et plus les crocodiles vont vite.</li>
<li>Parlez-vous : le chat vocal est fait pour ça !</li>`,

  preparer() { return [0]; },
  duree() { return CAP; },
  nouvelleManche(S) {
    const ids = joueursDe(S).sort((a, b) => a[1].ordre - b[1].ordre).map(([id]) => id);
    const elu = ids[S.serie.n % ids.length], guides = ids.filter(id => id !== elu), G = Math.max(1, guides.length);
    const p = plateau(G);
    Object.assign(S, { elu, guides, R: p.R, piege: p.piege, chemin: p.chemin, graine: Math.floor(Math.random() * 1e9), vu: [], ouv: [], nind: 0, dernier: null, nc: 0, chute: -1,
      px: p.dep, py: 0, sx: p.dep, sy: 0, sq: 0, vies: VIES, gel: 0, absent: 0, fini: false, gagne: false, raison: "", cv: V0 * G });
    S.croc = -Math.max(3, 70 * S.cv);
    S.g = Object.fromEntries(guides.map(id => [id, { s: 0, ok: 0 }]));
    T.t = undefined;
  },
  /** L'hôte : avance des crocodiles, victoire des crocs, élu parti. */
  tic(S, t) {
    if (S.fini || !S.elu) return false;
    const dt = Math.min(1000, t - (T.t ?? t)); T.t = t;
    S.croc += S.cv * dt / 1000; S.gel = Math.max(0, S.gel - dt);
    S.absent = present(S, S.elu) ? 0 : S.absent + dt;
    if (S.absent > 8000) { terminer(S, false, "parti"); return true; }
    if (S.croc >= S.py + 0.55) { terminer(S, false, "croques"); return true; }
    return false;
  },
  action(S, j, m) {
    if (S.fini) return false;
    if (m.action === "dir") {
      if (m.id !== S.elu) return false;
      S.sq = Math.max(S.sq, Number(m.sq) | 0);                         // accusé de réception : le client recolle à la position de l'hôte
      const d = [[0, 1], [1, 0], [0, -1], [-1, 0]][m.d];
      if (!d || S.gel > 0) return true;
      const nx = S.px + d[0], ny = S.py + d[1];
      if (nx < 0 || nx >= W || ny < 0 || ny >= S.R) return true;
      const k = ny * W + nx;
      if (S.piege[k] === "1") {                                         // trappe !
        S.vies--; S.nc++; S.chute = k; S.ouv = [...S.ouv, k]; S.px = S.sx; S.py = S.sy; S.gel = GEL; S.croc += 1;
        if (S.vies <= 0) terminer(S, false, "chutes");
      } else {
        S.px = nx; S.py = ny; S.sx = nx; S.sy = ny;
        if (ny > 0 && ny < S.R - 1 && !S.vu.includes(k)) S.vu = [...S.vu, k];   // une case sûre où l'on pose le pied devient connue
        if (ny === S.R - 1) terminer(S, true, "arrive");
      }
      return true;
    }
    if (m.action === "fait") {
      const g = S.g[m.id], s = Number(m.s);
      if (!g || s !== g.s || s >= M) return false;
      g.s++;
      if (m.ok) { g.ok++; const c = indice(S); S.vu = [...S.vu, ...c]; S.nind++; S.dernier = { n: S.nind, c }; }
      return true;
    }
    return false;
  },
  reveler(S) {
    if (!S.fini) terminer(S, false, "temps");
    S.revele = { gagne: S.gagne, raison: S.raison, ligne: S.py + 1, lignes: S.R, chutes: VIES - S.vies, indices: S.nind, g: S.g };
  },
  gagne: S => S.gagne,
  effets(S) {
    const ids = joueursDe(S).map(([id]) => id);
    return S.gagne
      ? [{ type: "recompense", titre: "Boussole d'Or", texte: "tu as le droit de dire « c'est par là ! » une fois, et tout le monde doit te suivre", ids }]
      : [{ type: "gage", titre: "Mâchoires de Croco", texte: "claque des dents (ou de la main) avant chaque phrase, jusqu'à la fin de la prochaine partie", ids }];
  },

  /* ---------- Écrans (le HTML ne change pas pendant la partie : tout le reste est mis à jour par la boucle) ---------- */
  vueQuestion({ S, reste }) {
    const moi = E.moi.id, elu = S.joueurs[S.elu];
    if (moi === S.elu) return `<div class="cg-ecran plein-ecran">
  <div class="haut"><span id="cgv" class="cg-vies"></span><span id="cgd" class="cg-dist"></span>${chrono(reste)}</div>
  <div class="cg-scene" id="cgs"><canvas id="cgc" role="img" aria-label="Le damier piégé"></canvas><div class="cg-bulle" id="cgb" aria-live="polite"></div></div>
  <div class="cg-pad">${[[3, "◀"], [0, "▲"], [2, "▼"], [1, "▶"]].map(([d, t]) => `<button class="cg-fleche" data-d="${d}" aria-label="${["Haut", "Droite", "Bas", "Gauche"][d]}">${t}</button>`).join("")}</div>
</div>`;
    return `<div class="cg-ecran">
  <div class="haut"><span>Guide de ${elu ? pion(elu.c) + echap(elu.nom) : "l'élu"}</span>${chrono(reste)}</div>
  <div class="cg-piste" aria-hidden="true"><i class="cg-pc" id="cgpc">🐊</i><i class="cg-pm" id="cgpm">🧍</i><b>🏁</b></div>
  <p class="cg-info" id="cgi"></p>
  <div id="cg-jeu"></div>
</div>`;
  },
  vueReveal({ S, reste, hote: h }) {
    const r = S.revele, elu = S.joueurs[S.elu];
    const titre = r.gagne ? "Arrivés à bon port !" : { chutes: "Tombé de trop haut !", croques: "Croqués !", temps: "Les crocos ont faim...", parti: "L'élu est parti..." }[r.raison] || "Raté !";
    return `<h1 class="${r.gagne ? "fluo" : ""}">${titre}</h1>
    <div class="carte"><p>${elu ? pion(elu.c) + echap(elu.nom) : "L'élu"} a atteint la ligne ${r.ligne} sur ${r.lignes}.</p>
    <p>${r.chutes} chute(s) · ${r.indices} indice(s) envoyé(s)</p>
    ${Object.entries(r.g).map(([id, g]) => S.joueurs[id] ? `<p>${pion(S.joueurs[id].c)}${echap(S.joueurs[id].nom)} : ${g.ok} mini-jeu(x) réussi(s) sur ${M}</p>` : "").join("")}</div>
    ${h ? `<button class="fort" id="suite">Voir le verdict</button>` : ""}
    <p>Suite automatique dans ${rebours(reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    return `<h1>${S.abandon ? "Partie interrompue" : S.gagne ? "Tous sains et saufs !" : "Les crocos se régalent..."}</h1>
    ${S.abandon ? "" : `<p>${S.gagne ? "L'élu a traversé le damier grâce à ses guides." : "L'élu n'a pas atteint l'arrivée."}</p>`}
    ${tous.filter(([, p]) => p.joue).map(([id, p]) => `<div class="ligne j" style="--c:${teinte(p.c)[0]}"><span>${nom(id, p)}</span><span>${id === S.elu ? "l'élu" : "guide"}</span></div>`).join("")}`;
  },

  lier(c) {
    reinit(c.S);
    const app = $("app");
    app.querySelectorAll("[data-d]").forEach(b => {
      const d = Number(b.dataset.d);
      b.onpointerdown = e => { e.preventDefault(); mover(d); clearInterval(V.rep); V.rep = setInterval(() => mover(d), 150); };
      ["onpointerup", "onpointerleave", "onpointercancel"].forEach(k => { b[k] = () => clearInterval(V.rep); });
    });
    const cv = $("cgc");
    if (cv) {                                                           // glisser le doigt sur le damier
      let p0 = null;
      cv.onpointerdown = e => { p0 = [e.clientX, e.clientY]; };
      cv.onpointerup = e => { if (!p0) return; const dx = e.clientX - p0[0], dy = e.clientY - p0[1]; p0 = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; mover(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0)); };
    }
    demarrer();
  },
  surTouche(e) {
    const d = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, z: 0, d: 1, s: 2, q: 3, a: 3 }[e.key];
    if (d === undefined || !E.S || E.S.elu !== E.moi.id) return;
    e.preventDefault(); mover(d);
  },
  effetReveal(S) { if (S.revele.gagne) pluie(["🐊", "★", "🏁", "🧍"], 18); else { eclair(); tampon("CROQUÉS !"); } },
  sonReveal: S => (S.revele.gagne ? "gagne" : "triste"),
  sonFin(S) { return S.gagne && !S.abandon ? { son: "fanfare", pluie: ["🏁", "★", "🧍", "🐊"] } : { son: "triste" }; }
};

/* ---------- Côté joueur : l'élu ---------- */
let V = {}, raf = 0;
function reinit(S) {
  const cle = S.serie.n + "-" + S.i;
  if (V.cle !== cle) { clearInterval(V.rep); V = { cle, seq: 0, x: S.px, y: S.py, cible: { x: S.px, y: S.py }, nc: S.nc, nind: S.nind, cam: null, mg: null, alerteT: 0, vuRef: null }; }
}
const crocMaintenant = S => S.croc + S.cv * clamp((Date.now() - (hote() ? T.t || Date.now() : E.recu)) / 1000, 0, 4);

function mover(d) {
  const S = E.S;
  if (!S || S.jeu !== "cherguide" || S.phase !== "question" || S.pause || S.attente || S.fini || S.elu !== E.moi.id || V.chute) return;
  const now = performance.now(); if (now - (V.dernier || 0) < 120) return;
  const dd = [[0, 1], [1, 0], [0, -1], [-1, 0]][d], nx = V.cible.x + dd[0], ny = V.cible.y + dd[1];
  if (nx < 0 || nx >= W || ny < 0 || ny >= S.R) return;
  V.dernier = now; V.cible = { x: nx, y: ny }; V.seq++;
  signe({ action: "dir", d, sq: V.seq });
}

function dire(txt) {
  const b = $("cgb"); if (!b) return;
  b.textContent = txt; b.classList.remove("vu"); void b.offsetWidth; b.classList.add("vu");
}

function demarrer() {
  cancelAnimationFrame(raf);
  const f = ms => {
    const S = E.S;
    if (!S || S.jeu !== "cherguide" || S.phase !== "question" || (!$("cgc") && !$("cg-jeu"))) { raf = 0; return; }
    raf = requestAnimationFrame(f);
    const dt = Math.min(0.1, (ms - (V.ms || ms)) / 1000); V.ms = ms;
    if ($("cgc")) imageElu(S, ms, dt); else imageGuide(S, ms, dt);
  };
  raf = requestAnimationFrame(f);
}

function imageElu(S, ms, dt) {
  const cv = $("cgc"), z = $("cgs"), crocNow = crocMaintenant(S);
  // coup de théâtre : indice reçu, chute
  if (S.nind > V.nind) {
    V.nind = S.nind; jouer("indice"); V.neufs = new Set(S.dernier.c); V.neufT = ms;
    dire(S.dernier.c.length ? "Indice : " + S.dernier.c.map(nomCase).join(" · ") : "Indice reçu !");
  }
  if (S.nc > V.nc) { V.nc = S.nc; V.chute = { k: S.chute, t0: ms }; jouer("trappe"); secouer(); }
  if (V.chute) {
    const p = (ms - V.chute.t0) / 1300;
    if (p >= 1) { V.chute = null; V.x = S.px; V.y = S.py; V.cible = { x: S.px, y: S.py }; }
  } else {
    if (V.seq <= S.sq && (V.cible.x !== S.px || V.cible.y !== S.py)) V.cible = { x: S.px, y: S.py };   // tout est accusé : on recolle à l'hôte
    const k = 1 - Math.exp(-dt * 14); V.x += (V.cible.x - V.x) * k; V.y += (V.cible.y - V.y) * k;
  }
  const dist = S.py - crocNow;
  if (dist < 2.5 && ms - V.alerteT > 1600 && !S.fini) { V.alerteT = ms; jouer("croc"); }
  // taille du canvas
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(120, Math.min(z.clientWidth, 460)), h = Math.max(120, z.clientHeight);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + "px"; cv.style.height = h + "px"; }
  const vis = cv.height / (cv.width / W), cible = clamp(V.y - vis * 0.3, -1.5, Math.max(-1.5, S.R - vis));
  V.cam = V.cam === null ? cible : V.cam + (cible - V.cam) * (1 - Math.exp(-dt * 5));
  if (V.vuRef !== S.vu) { V.vuRef = S.vu; V.vu = new Set(S.vu); }
  if (V.ouvRef !== S.ouv) { V.ouvRef = S.ouv; V.ouv = new Set(S.ouv); }
  const moi = S.joueurs[E.moi.id], e = { cam: V.cam, x: V.x, y: V.y, croc: crocNow, couleur: teinte(moi ? moi.c : 0)[0], vu: V.vu, ouv: V.ouv, neufs: V.neufs, neufT: V.neufT || 0,
    chute: V.chute ? { k: V.chute.k, p: clamp((ms - V.chute.t0) / 1300, 0, 1) } : null, mv: clamp(Math.hypot(V.cible.x - V.x, V.cible.y - V.y) * 2.5, 0, 1), danger: clamp((3 - dist) / 3, 0, 1) };
  dessiner(cv.getContext("2d"), cv.width, cv.height, S, e, ms);
  const vies = "♥".repeat(Math.max(0, S.vies)) + "♡".repeat(Math.max(0, VIES - S.vies)), d = `🐊 à ${Math.max(0, Math.floor(dist))} case${Math.floor(dist) > 1 ? "s" : ""}`;
  if (V.tv !== vies) { V.tv = vies; $("cgv").textContent = vies; }
  if (V.td !== d) { V.td = d; const el = $("cgd"); el.textContent = d; el.classList.toggle("danger", dist < 3); }
}

/* ---------- Côté joueur : un guide et ses mini-jeux ---------- */
function monter(S, zone, mg) {
  zone.dataset.monte = "1";
  if (mg.etat === "fini") { zone.innerHTML = `<div class="cg-resultat ok"><h2>Tous tes indices sont donnés !</h2><p>Encourage l'élu à voix haute (le micro est là pour ça).</p></div>`; return; }
  if (mg.etat === "entre") { banniere(zone, mg.ok); return; }
  const moi = E.moi.id, gi = Math.max(0, S.guides.indexOf(moi)), type = (mg.s + gi) % DEFIS.length, d = DEFIS[type];
  zone.innerHTML = `<div class="cg-defi"><div class="cg-defi-tete"><b></b><span></span></div><div class="cg-barre"><i></i></div><p class="cg-consigne"></p><div class="cg-zone"></div></div>`;
  zone.querySelector("b").textContent = d.nom; zone.querySelector("span").textContent = `Indice ${mg.s + 1} sur ${M}`; zone.querySelector(".cg-consigne").textContent = d.consigne;
  mg.barre = zone.querySelector(".cg-barre i"); mg.total = mg.total || d.duree(mg.s);
  const s = mg.s, rnd = graineRnd(S.graine ^ hash(moi) ^ (s * 7919));
  d.monter(zone.querySelector(".cg-zone"), s, rnd, ok => { if (mg.etat === "jeu" && mg.s === s) fini(mg, zone, ok); });
}
function banniere(zone, ok) {
  zone.innerHTML = `<div class="cg-resultat ${ok ? "ok" : "ko"}"><h2>${ok ? "✔ Indice envoyé !" : "✘ Raté..."}</h2><p>${ok ? "L'élu reçoit 3 cases sûres." : "Pas d'indice pour celui-là."}</p></div>`;
}
function fini(mg, zone, ok) {
  mg.etat = "entre"; mg.ok = ok; mg.pause = 2; mg.res[mg.s] = ok; mg.fait = mg.s + 1;
  signe({ action: "fait", s: mg.s, ok }); jouer(ok ? "gagne" : "rate");
  banniere(zone, ok);
}
function imageGuide(S, ms, dt) {
  const moi = E.moi.id, zone = $("cg-jeu"), mg = V.mg || (V.mg = { s: 0, etat: "jeu", rest: 0, total: 0, res: {}, fait: 0, renvoi: 0, ok: false, pause: 0 });
  if (!S.guides.includes(moi)) return;
  if (!mg.rest) mg.rest = DEFIS[(0 + Math.max(0, S.guides.indexOf(moi))) % DEFIS.length].duree(0);
  if (!zone.dataset.monte) monter(S, zone, mg);
  if (!(S.pause || S.attente)) {
    if (mg.etat === "jeu") {
      mg.rest -= dt;
      if (mg.barre) mg.barre.style.width = clamp(mg.rest / mg.total, 0, 1) * 100 + "%";
      if (mg.rest <= 0) fini(mg, zone, false);
    } else if (mg.etat === "entre") {
      mg.pause -= dt;
      if (mg.pause <= 0) {
        mg.s++;
        if (mg.s >= M) { mg.etat = "fini"; } else { mg.etat = "jeu"; mg.total = 0; const type = (mg.s + Math.max(0, S.guides.indexOf(moi))) % DEFIS.length; mg.rest = DEFIS[type].duree(mg.s); mg.total = mg.rest; }
        zone.dataset.monte = ""; monter(S, zone, mg);
      }
    }
  }
  if (!mg.total && mg.etat === "jeu") mg.total = mg.rest;
  // renvoi des résultats si l'hôte ne les a pas reçus
  const h = S.g[moi];
  if (h && h.s < mg.fait && ms - mg.renvoi > 1500) { mg.renvoi = ms; for (let k = h.s; k < mg.fait; k++) signe({ action: "fait", s: k, ok: !!mg.res[k] }); if (h.s === mg.fait) mg.renvoi = 0; }
  // suivi de la traversée
  const crocNow = crocMaintenant(S), pm = clamp(S.py / (S.R - 1), 0, 1), pc = clamp(crocNow / (S.R - 1), 0, 1);
  const a = $("cgpm"), b = $("cgpc"), i = $("cgi"), vies = "♥".repeat(Math.max(0, S.vies)) + "♡".repeat(Math.max(0, VIES - S.vies));
  if (a) { a.style.left = pm * 100 + "%"; b.style.left = pc * 100 + "%"; }
  const txt = `${vies} · ligne ${S.py + 1} sur ${S.R} · 🐊 à ${Math.max(0, Math.floor(S.py - crocNow))} case(s)`;
  if (V.ti !== txt) { V.ti = txt; i.textContent = txt; }
  if (S.nc > V.nc) { V.nc = S.nc; jouer("tic"); }
  if (S.py - crocNow < 2.5 && ms - V.alerteT > 2200 && !S.fini) { V.alerteT = ms; jouer("croc"); }
}

export default cherguide;
