// Nucleo (versus) : bataille navale version quartier. Chacun cache 5 maisons de tailles différentes sur sa grille 9 x 9.
// À son tour, on choisit un adversaire (s'ils sont plus de deux) puis une case à viser. Touché : on rejoue. Raté : au suivant.
import { E } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $, echap } from "../core/outils.js";
import { ligne, chrono, rebours, pion, nom, teinte } from "../core/joueurs.js";
import { jouer } from "../core/son.js";
import { secouer, eclair } from "../core/anim.js";

const N = 9, TOUR = 20, PLANS = 90, GLOBAL = 480;      // taille de la grille, secondes par tour, pour placer, durée max de la bataille
const FLOTTE = [["Château", 3, 2], ["Villa", 4, 1], ["Pavillon", 2, 2], ["Chalet", 3, 1], ["Cabane", 2, 1]];
const LETTRES = "ABCDEFGHI";
const coord = k => LETTRES[Math.floor(k / N)] + (k % N + 1);
const loc = { tour: null, vue: null, sel: null, cleP: "", plan: null, hs: 0 };       // choix du joueur sur cet appareil
const memo = {};

/* ---------- Plan du quartier : maisons posées au hasard, sans se toucher (il y a des rues). ---------- */
const voisins = c => { const r = Math.floor(c / N), q = c % N, v = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const y = r + a, x = q + b; if ((a || b) && y >= 0 && y < N && x >= 0 && x < N) v.push(y * N + x); } return v; };
function plan() {
  let res = [];
  for (let essai = 0; essai < 400; essai++) {
    const strict = essai < 300, occ = new Set(); res = []; let ok = true;
    for (const [i, [, w0, h0]] of FLOTTE.entries()) {
      let pose = false;
      for (let k = 0; k < 80 && !pose; k++) {
        const t = Math.random() < 0.5, w = t ? h0 : w0, h = t ? w0 : h0;
        const x = Math.floor(Math.random() * (N - w + 1)), y = Math.floor(Math.random() * (N - h + 1)), cases = [];
        for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) cases.push((y + dy) * N + x + dx);
        if (cases.every(c => !occ.has(c) && (!strict || voisins(c).every(v => !occ.has(v))))) { cases.forEach(c => occ.add(c)); res.push([i, cases]); pose = true; }
      }
      if (!pose) { ok = false; break; }
    }
    if (ok) return res;
  }
  return res;
}

/** Un plan est valide si les 5 maisons ont la bonne taille (tournées ou non), tiennent dans la grille et ne se touchent pas. */
function valide(p) {
  if (!Array.isArray(p) || p.length !== FLOTTE.length) return false;
  const vus = new Set(), owner = new Map();
  for (const h of p) {
    if (!Array.isArray(h) || h.length !== 2) return false;
    const [i, cases] = h;
    if (!Number.isInteger(i) || i < 0 || i >= FLOTTE.length || vus.has(i) || !Array.isArray(cases)) return false;
    vus.add(i);
    const [, w0, h0] = FLOTTE[i];
    if (cases.length !== w0 * h0 || new Set(cases).size !== cases.length || !cases.every(k => Number.isInteger(k) && k >= 0 && k < N * N)) return false;
    const xs = cases.map(k => k % N), ys = cases.map(k => Math.floor(k / N)), w = Math.max(...xs) - Math.min(...xs) + 1, hh = Math.max(...ys) - Math.min(...ys) + 1;
    if (!((w === w0 && hh === h0) || (w === h0 && hh === w0)) || w * hh !== cases.length) return false;
    cases.forEach(k => owner.set(k, i));
  }
  for (const [k, i] of owner) for (const v of voisins(k)) if (owner.has(v) && owner.get(v) !== i) return false;
  return true;
}
/** Les maisons d'un plan qui en touchent une autre (pour les colorer en rouge pendant le placement). */
function conflits(plan) {
  const owner = new Map(), mal = new Set();
  plan.forEach(([i, cases]) => cases.forEach(k => owner.set(k, i)));
  for (const [k, i] of owner) for (const v of voisins(k)) if (owner.has(v) && owner.get(v) !== i) mal.add(i);
  return mal;
}
const boite = cases => { const xs = cases.map(k => k % N), ys = cases.map(k => Math.floor(k / N)); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 }; };
const rect = (x, y, w, h) => { const c = []; for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) c.push((y + dy) * N + x + dx); return c; };
/** Déplace la maison hs pour que son coin haut-gauche soit en k (ou la tourne), sans sortir de la grille. */
function poser(plan, hs, { k = null, tourner = false }) {
  return plan.map(([i, cases]) => {
    if (i !== hs) return [i, cases];
    const b = boite(cases); let { x, y, w, h } = b;
    if (tourner) [w, h] = [h, w];
    if (k !== null) { x = k % N; y = Math.floor(k / N); }
    x = Math.max(0, Math.min(N - w, x)); y = Math.max(0, Math.min(N - h, y));
    return [i, rect(x, y, w, h)];
  });
}

/* ---------- État ---------- */
const detruite = (S, id, h) => h[1].every(k => S.t[id][k] === "x");
const vivant = (S, id) => !!S.m[id] && S.m[id].some(h => !detruite(S, id, h));
const vivants = S => S.ordre.filter(id => vivant(S, id));
const present = (S, id) => { const j = S.joueurs[id]; return !!j && j.la && !j.parti; };
const suivant = (S, id) => { const v = S.ordre; for (let k = 1; k <= v.length; k++) { const c = v[(v.indexOf(id) + k) % v.length]; if (vivant(S, c)) return c; } return id; };
const journal = (S, e) => { S.j = [...S.j, e].slice(-6); S.nj++; };
const mmss = s => { s = Math.max(0, Math.ceil(s / 5) * 5); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

function demarrer(S) {
  S.ordre.forEach(id => { if (!S.prets[id]) S.prets[id] = 1; });
  S.etape = "bataille"; S.tour = S.ordre[Math.floor(Math.random() * S.ordre.length)];
  E.fin = Date.now() + TOUR * 1000; memo.t = undefined; S.glob = GLOBAL;
}
function passer(S, k) { journal(S, { a: S.tour, k }); S.tour = suivant(S, S.tour); E.fin = Date.now() + TOUR * 1000; }

const nucleo = {
  id: "nucleo", nom: "Nucleo", resume: "Bataille navale de quartier : trouve les maisons cachées.", mode: "versus", manches: 1,
  css: "css/jeux/nucleo.css",
  conseil: "🤫 Ne dis jamais où sont tes maisons et cache ton écran en présentiel. En appel vocal, tu peux chambrer, mais sans indices !",
  aide: `<li>De 2 à 5 joueurs. Chacun a un <b>quartier secret</b> de 9 x 9 cases avec 5 maisons : Château (6 cases), Villa (4), Pavillon (4), Chalet (3), Cabane (2). Elles ne se touchent pas.</li>
<li><b>Avant la bataille</b> (90 s) : place tes maisons à la main (choisis une maison, touche une case pour la poser, « Tourner » pour la pivoter) ou touche « Au hasard », puis « Prêt ! ».</li>
<li><b>À ton tour</b> : choisis l'adversaire à viser (à plus de 2 joueurs), touche une case, puis « Feu ! ». Tu as 20 secondes.</li>
<li><b>Touché</b> : 💥 la maison prend feu et tu rejoues (tu peux changer d'adversaire). <b>Raté</b> : une grosse croix rouge, ou temps écoulé : c'est au joueur suivant.</li>
<li>Points : <b>1 par case touchée</b>, <b>+3</b> quand une maison est entièrement détruite, <b>+5</b> au dernier quartier debout.</li>
<li>Un joueur dont toutes les maisons sont détruites est éliminé mais regarde la suite. La bataille s'arrête quand il ne reste qu'un quartier, ou après 8 minutes.</li>
<li>Le plus haut score gagne la partie (1 point pour la série).</li>`,

  preparer() { return [0]; },
  duree() { return PLANS; },
  nouvelleManche(S) {
    const ids = Object.entries(S.joueurs).filter(([, j]) => j.joue).sort((a, b) => a[1].ordre - b[1].ordre).map(([id]) => id);
    S.ordre = ids; S.m = {}; S.t = {}; S.prets = {}; S.j = []; S.nj = 0; S.tour = null; S.der = null; S.glob = GLOBAL; S.fini = false; S.etape = "plans";
    ids.forEach(id => { S.m[id] = plan(); S.t[id] = ".".repeat(N * N); });
  },
  /** L'hôte : fin de la préparation, temps des tours, temps total. */
  tic(S, t) {
    if (S.etape === "plans") {
      if (S.ordre.every(id => S.prets[id] || !present(S, id)) || t > E.fin) { demarrer(S); return true; }
      return false;
    }
    if (S.etape !== "bataille") return false;
    const dt = Math.min(1000, t - (memo.t ?? t)); memo.t = t;
    const avant = Math.floor(S.glob / 5); S.glob -= dt / 1000;
    let ch = Math.floor(S.glob / 5) !== avant;
    if (S.glob <= 0) { S.fini = true; return true; }
    if (t > E.fin || !present(S, S.tour)) { passer(S, "p"); ch = true; }
    return ch;
  },
  action(S, j, m) {
    if (m.action === "melange") { if (S.etape !== "plans" || S.prets[m.id] || !S.m[m.id]) return false; S.m[m.id] = plan(); return true; }
    if (m.action === "plan") { if (S.etape !== "plans" || S.prets[m.id] || !S.m[m.id] || !valide(m.plan)) return false; S.m[m.id] = m.plan; return true; }
    if (m.action === "pret") { if (S.etape !== "plans" || S.prets[m.id] || !S.m[m.id]) return false; S.prets[m.id] = 1; return true; }
    if (m.action !== "feu" || S.etape !== "bataille" || m.id !== S.tour) return false;
    const c = m.cible, k = Number(m.k);
    if (c === m.id || !S.m[c] || !vivant(S, c) || !Number.isInteger(k) || k < 0 || k >= N * N || S.t[c][k] !== ".") return false;
    const maison = S.m[c].find(h => h[1].includes(k));
    S.t[c] = S.t[c].slice(0, k) + (maison ? "x" : "o") + S.t[c].slice(k + 1);
    S.der = c;
    if (!maison) { journal(S, { a: m.id, c, k: "o", i: k }); S.tour = suivant(S, m.id); }
    else {
      j.score++;
      if (detruite(S, c, maison)) { j.score += 3; journal(S, { a: m.id, c, k: vivant(S, c) ? "d" : "e", h: FLOTTE[maison[0]][0], i: k }); }
      else journal(S, { a: m.id, c, k: "x", h: FLOTTE[maison[0]][0], i: k });
      if (vivants(S).length <= 1) S.fini = true;
    }
    E.fin = Date.now() + TOUR * 1000;
    return true;
  },
  reveler(S) {
    const v = vivants(S);
    if (v.length === 1 && S.joueurs[v[0]]) S.joueurs[v[0]].score += 5;
    S.revele = { raison: v.length <= 1 ? "ko" : "temps", debout: v };
  },

  /* ---------- Écrans ---------- */
  vueQuestion({ S, j, reste }) {
    const moi = E.moi.id;
    if (!S.m[moi]) return `<h2>Bataille en cours</h2><p>Tu joueras à la prochaine.</p>`;
    if (S.etape === "plans") {
      const pret = !!S.prets[moi], nb = S.ordre.filter(id => S.prets[id]).length, cle = S.serie.n + "-" + S.i;
      if (loc.cleP !== cle || !loc.plan) { loc.cleP = cle; loc.plan = S.m[moi].map(([i, c]) => [i, [...c]]); loc.hs = 0; }
      const mal = conflits(loc.plan);
      const puces = FLOTTE.map(([nm, w, h], i) => `<button class="nu-puce nu-maison ${mal.has(i) ? "mal" : ""}" data-h="${i}" aria-pressed="${loc.hs === i}" ${pret ? "disabled" : ""}>${nm} ${w * h}</button>`).join("");
      return `<div class="haut"><span>Construis ton quartier</span><span>${j.score} point(s)</span></div>${chrono(reste)}
      <p class="nu-aide">${pret ? "Quartier prêt ! On attend les autres." : "Choisis une maison, puis touche une case pour la poser (coin en haut à gauche)."}</p>
      <div class="nu-puces">${puces}</div>
      ${grille(S, moi, { chez: true, plan: loc.plan, pose: !pret, mal, hs: loc.hs })}
      ${mal.size ? "<p class='nu-alerte'>Les maisons en rouge se touchent : laisse une rue entre elles !</p>" : ""}
      <div class="duo"><button id="nu-rot" ${pret ? "disabled" : ""}>↻ Tourner</button><button id="nu-melange" ${pret ? "disabled" : ""}>🎲 Au hasard</button></div>
      <button class="fort" id="nu-pret" data-son="valide" ${pret || mal.size ? "disabled" : ""}>${pret ? "Prêt ✓" : "Prêt !"}</button>
      <p>${nb} sur ${S.ordre.length} prêts</p>`;
    }
    const monTour = S.tour === moi && vivant(S, moi);
    soigner(S, moi);
    const adv = vivants(S).filter(id => id !== moi), chez = loc.vue === moi;
    const dt = dernierTir(S);
    const puces = (monTour ? adv : [moi, ...adv]).map(id => `<button class="nu-puce" data-vue="${id}" style="--c:${teinte(S.joueurs[id].c)[0]}" aria-pressed="${loc.vue === id}">${teinte(S.joueurs[id].c)[1]} ${id === moi ? "Chez moi" : echap(S.joueurs[id].nom)}${dt && dt.c === id ? '<span class="cible">🎯</span>' : ""}</button>`).join("");
    const qui = S.joueurs[S.tour], dj = dt && S.joueurs[dt.a], dc = dt && S.joueurs[dt.c];
    const info = dt && dj && dc ? `<p class="nu-vise-info">🎯 Dernier tir : ${pion(dj.c)}${echap(dj.nom)} a visé ${coord(dt.i)} chez ${pion(dc.c)}${dt.c === moi ? "toi" : echap(dc.nom)} (${dt.k === "o" ? "raté" : "touché"})</p>` : "";
    return `<div class="haut"><span>${monTour ? "<b>À toi de jouer !</b>" : `Tour de ${qui ? pion(qui.c) + echap(qui.nom) : "?"}`}</span><span>${j.score} point(s)</span></div>
    ${chrono(reste)}
    ${info}
    <div class="nu-puces">${puces}</div>
    ${vivant(S, moi) ? "" : "<p class='fluo'>Tes maisons sont détruites : tu regardes la suite.</p>"}
    ${loc.vue ? grille(S, loc.vue, { chez, tir: monTour && !chez }) : ""}
    ${monTour && !chez ? `<button class="fort" id="nu-feu" ${loc.sel === null ? "disabled" : ""}>${loc.sel === null ? "Touche une case" : `🔥 Feu en ${coord(loc.sel)} !`}</button>` : ""}
    <p class="nu-glob">Fin de la bataille dans ${mmss(S.glob)}</p>
    <div class="nu-journal" aria-live="polite">${S.j.slice().reverse().map(e => `<p>${texte(S, e)}</p>`).join("")}</div>`;
  },
  vueReveal({ S, reste, hote, tous }) {
    return `<h1>${S.revele.raison === "ko" ? "Quartier rasé !" : "Le temps est écoulé"}</h1>
    ${classement(S, tous)}
    <div class="nu-minis">${S.ordre.map(id => `<div class="nu-mini-bloc">${grille(S, id, { chez: true, mini: true })}<p>${pion(S.joueurs[id].c)}${vivant(S, id) ? "debout" : "rasé"}</p></div>`).join("")}</div>
    ${hote ? `<button class="fort" id="suite">Voir le classement</button>` : ""}
    <p>Suite automatique dans ${rebours(reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    return `<h1>${S.abandon ? "Partie interrompue" : "Le verdict du quartier"}</h1>${classement(S, tous)}${verdictFin(S, tous)}`;
  },
  effets(S) {
    const cl = Object.entries(S.joueurs).filter(([, p]) => p.joue), sc = cl.map(([, p]) => p.score), haut = Math.max(...sc), bas = Math.min(...sc);
    if (haut === bas) return [];
    const de = v => cl.filter(([, p]) => p.score === v).map(([id]) => id);
    return [{ type: "recompense", titre: "Écharpe de Maire", texte: "tu as le droit de dire « c'est mon quartier ici » une fois par partie", ids: de(haut) },
            { type: "gage", titre: "Mal-Logé", texte: "parle depuis un coin de la pièce (ou de l'écran) jusqu'à la fin de la prochaine partie", ids: de(bas) }];
  },

  lier() {
    const S = E.S, app = $("app");
    app.querySelectorAll("[data-vue]").forEach(b => { b.onclick = () => { loc.vue = b.dataset.vue; loc.sel = null; E.rendre(); }; });
    app.querySelectorAll("[data-k]").forEach(b => { b.onclick = () => { loc.sel = Number(b.dataset.k); E.rendre(); }; });
    const feu = $("nu-feu");
    if (feu) feu.onclick = () => { if (loc.sel === null || !loc.vue) return; signe({ action: "feu", cible: loc.vue, k: loc.sel }); feu.disabled = true; };
    const envoyerPlan = () => { if (loc.plan && !conflits(loc.plan).size) signe({ action: "plan", plan: loc.plan }); };
    app.querySelectorAll("[data-h]").forEach(b => { b.onclick = () => { loc.hs = Number(b.dataset.h); E.rendre(); }; });
    app.querySelectorAll("[data-p]").forEach(b => {
      b.onclick = () => {
        const k = Number(b.dataset.p), h = loc.plan.find(([, c]) => c.includes(k));
        if (h && h[0] !== loc.hs) loc.hs = h[0];                          // on touche une autre maison : on la prend en main
        else if (!h) { loc.plan = poser(loc.plan, loc.hs, { k }); envoyerPlan(); }
        E.rendre();
      };
    });
    const rot = $("nu-rot"), mel = $("nu-melange"), pret = $("nu-pret");
    if (rot) rot.onclick = () => { loc.plan = poser(loc.plan, loc.hs, { tourner: true }); envoyerPlan(); E.rendre(); };
    if (mel) mel.onclick = () => { loc.plan = plan(); envoyerPlan(); E.rendre(); };
    if (pret) pret.onclick = () => { if (loc.plan && !conflits(loc.plan).size) { signe({ action: "plan", plan: loc.plan }); signe({ action: "pret" }); } };
  },
  /** Sons et secousses quand il se passe quelque chose pendant la bataille. */
  surRendu(S) {
    if (S.jeu !== "nucleo" || S.phase !== "question" || S.etape !== "bataille") { memo.nj = undefined; return; }
    if (memo.nj === undefined) memo.nj = S.nj;
    if (S.nj > memo.nj) {
      const e = S.j[S.j.length - 1], moi = E.moi.id;
      if (e) {
        if (e.k === "d" || e.k === "e") { jouer("boom"); if (e.c === moi) { eclair(); secouer(); } }
        else if (e.k === "x") { jouer(e.a === moi ? "gagne" : "tic"); if (e.c === moi) secouer(); }
        else if (e.k === "o" && (e.a === moi || e.c === moi)) jouer("atchoum");
      }
      memo.nj = S.nj;
    }
  },
  sonReveal(S, moi) { return S.revele.debout.includes(moi.id) ? "gagne" : "triste"; },
  sonFin(S, moi) {
    const cl = Object.values(S.joueurs).filter(p => p.joue), me = S.joueurs[moi.id];
    const haut = Math.max(...cl.map(p => p.score)), bas = Math.min(...cl.map(p => p.score));
    if (S.abandon) return { son: "triste" };
    if (haut === bas) return { son: "gagne" };
    if (me.score === haut) return { son: "fanfare", pluie: ["★", "♛", "🏠", "🔥"] };
    return { son: me.score === bas ? "triste" : "gagne" };
  }
};

/** Garde des choix cohérents : qui je regarde, quelle case je vise. */
function soigner(S, moi) {
  if (loc.tour !== S.tour) { loc.tour = S.tour; loc.sel = null; loc.vue = null; }
  const adv = vivants(S).filter(id => id !== moi);
  if (S.tour === moi && vivant(S, moi)) { if (!loc.vue || loc.vue === moi || !vivant(S, loc.vue)) loc.vue = S.der && adv.includes(S.der) ? S.der : adv[0] || null; }
  else if (!loc.vue || !S.m[loc.vue]) loc.vue = moi;
  if (loc.sel !== null && (!loc.vue || S.t[loc.vue][loc.sel] !== ".")) loc.sel = null;
}

/** Le dernier vrai tir (même si des tours ont été passés depuis). */
function dernierTir(S) { for (let k = (S.j || []).length - 1; k >= 0; k--) if (S.j[k].c && S.j[k].i !== undefined) return S.j[k]; return null; }

/** Une grille. chez : on voit les maisons (mon quartier, ou la fin de la partie). tir : les cases libres sont cliquables. pose : placement des maisons. */
function grille(S, id, { chez = false, tir = false, mini = false, plan: pl = null, pose = false, mal = null, hs = -1 } = {}) {
  const t = S.t[id], maisons = pl || S.m[id], par = new Map();
  maisons.forEach(([i, cs], hi) => cs.forEach(k => par.set(k, hi)));
  const der = dernierTir(S);
  let cases = "";
  for (let k = 0; k < N * N; k++) {
    const e = t[k], hi = par.get(k), h = hi === undefined ? null : maisons[hi], ruine = !!h && !pl && detruite(S, id, h);
    const cls = ["nu-case"];
    if (h && (chez || e === "x")) {
      cls.push("maison");
      const meme = k2 => par.get(k2) === hi;
      if (!(k >= N && meme(k - N))) cls.push("ht");
      if (!(k < N * (N - 1) && meme(k + N))) cls.push("hb");
      if (!(k % N > 0 && meme(k - 1))) cls.push("hl");
      if (!(k % N < N - 1 && meme(k + 1))) cls.push("hr");
      if (pose && h[0] === hs) cls.push("choisie");
      if (pose && mal && mal.has(h[0])) cls.push("mal");
    }
    if (e === "x") cls.push("touche"); if (e === "o") cls.push("rate"); if (ruine) cls.push("ruine");
    if (loc.sel === k && tir) cls.push("viseur");
    if (der && !mini && der.c === id && der.i === k) cls.push("dernier");
    const dedans = mini ? "" : e === "x" ? (ruine ? "🔥" : "💥") : "";
    const lib = `${coord(k)}${e === "x" ? " touché" : e === "o" ? " raté" : ""}`;
    cases += pose ? `<button class="${cls.join(" ")}" data-p="${k}" aria-label="${lib}"></button>`
      : tir && e === "." ? `<button class="${cls.join(" ")}" data-k="${k}" aria-label="Viser ${coord(k)}"></button>`
      : `<div class="${cls.join(" ")}" aria-label="${lib}">${dedans}</div>`;
  }
  return `<div class="nu-grille${mini ? " mini" : ""}${chez ? " chez" : ""}" role="group" aria-label="Quartier">${cases}</div>`;
}

function texte(S, e) {
  const a = S.joueurs[e.a], c = e.c && S.joueurs[e.c], A = a ? pion(a.c) + echap(a.nom) : "?", C = c ? pion(c.c) + echap(c.nom) : "?";
  if (e.k === "x") return `${A} a touché un(e) ${e.h} chez ${C} !`;
  if (e.k === "d") return `${A} a détruit le/la ${e.h} de ${C} !`;
  if (e.k === "e") return `${A} a rasé le dernier(e) ${e.h} de ${C} : éliminé !`;
  if (e.k === "o") return `${A} a tiré chez ${C} : dans l'herbe.`;
  return `${A} a laissé passer son tour.`;
}

const classement = (S, tous) => `<div>${tous.filter(([, p]) => p.joue).map(([id, p]) => ligne((vivant(S, id) && S.revele && S.revele.debout.length === 1 ? "🏠 " : "") + nom(id, p), `${p.score} point(s)`, "", p.c)).join("")}</div>`;
function verdictFin(S, tous) {
  const sc = tous.filter(([, p]) => p.joue).map(([, p]) => p.score), haut = Math.max(...sc), bas = Math.min(...sc);
  return S.abandon ? "" : haut === bas ? "<p class='fluo'>Égalité parfaite : personne ne marque le point de la série.</p>" : "<p>Le point de la série va au plus haut score.</p>";
}

export default nucleo;
