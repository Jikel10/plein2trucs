// Chamboule-Cartes (versus) : jeu de cartes où l'on se débarrasse de sa main le premier. Cartes, règles et dessins originaux.
// Tout l'état de la main vit dans S.u ; l'hôte arbitre (action), les joueurs envoient des demandes (jouer, piocher, passer, coucou, pris).
import { E } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $, echap, melange } from "../core/outils.js";
import { ligne, chrono, rebours, pion, nom, style } from "../core/joueurs.js";
import { jouer as son, SONS, note, souffle } from "../core/son.js";
import { secouer } from "../core/anim.js";

const TOUR = 25, TOUR_ABSENT = 5, GLOBAL = 420, MAIN = 7, MANCHES = 2;

/* ---------- Les cartes ----------
   Une carte = 2 caractères. Couleur : C Corail, S Soleil, M Menthe, L Lagon (X = joker). Valeur : 0-9, r demi-tour, b bloqué, p pioche 2 ; jokers Xj (caméléon) et X4 (chamboule +4). */
const COUL = { C: { n: "Corail", c: "#ef5b5b", s: "♥" }, S: { n: "Soleil", c: "#f7c531", s: "★" }, M: { n: "Menthe", c: "#34b27b", s: "♣" }, L: { n: "Lagon", c: "#4b86e8", s: "◆" } };
const ORDRE = "CSML";
const GLYPHE = { r: "⇄", b: "⊘", p: "+2" };
const NOMV = { r: "Demi-tour", b: "Bloqué", p: "Pioche 2" };
const paquet = () => {
  const p = [];
  for (const c of ORDRE) { p.push(c + "0"); for (let v = 1; v <= 9; v++) p.push(c + v, c + v); for (const a of "rbp") p.push(c + a, c + a); }
  for (let i = 0; i < 4; i++) p.push("Xj", "X4");
  return p;                                                       // 108 cartes
};
export const valeur = c => (c[0] === "X" ? 50 : "rbp".includes(c[1]) ? 20 : Number(c[1]));
const nomCarte = c => (c === "Xj" ? "Joker caméléon" : c === "X4" ? "Chamboule +4" : (NOMV[c[1]] || c[1]) + " " + COUL[c[0]].n);
const present = (S, id) => { const j = S.joueurs[id]; return !!j && j.la && !j.parti; };

/* ---------- Règles (côté hôte) ---------- */
/** Peut-on poser cette carte ? Après une pioche, seule la carte piochée est permise. */
const jouable = (u, c) => (u.pc ? c === u.pc : c[0] === "X" || c[0] === u.couleur || c[1] === u.topv);
const suivant = (S, id, pas = 1) => { const o = S.u.ordre, n = o.length; return o[(((o.indexOf(id) + S.u.sens * pas) % n) + n) % n]; };
const evt = (S, e) => { S.u.ev = { ...e, n: S.u.ev.n + 1 }; };
const fintour = S => { S.u.nc++; E.fin = Date.now() + TOUR * 1000; };
function tirer(S, id, n) {
  const u = S.u, m = u.mains[id]; let k = 0;
  for (; k < n; k++) {
    if (!u.pioche.length) { const top = u.defausse.pop(); u.pioche = melange(u.defausse); u.defausse = [top]; if (!u.pioche.length) break; }
    m.push(u.pioche.pop());
  }
  if (m.length > 2) u.cri[id] = false;
  return k;
}
const pts = (S, id) => S.u.mains[id].reduce((s, c) => s + valeur(c), 0);
const meilleure = m => { const n = { C: 0, S: 0, M: 0, L: 0 }; m.forEach(c => { if (c[0] !== "X") n[c[0]]++; }); return ORDRE.split("").sort((a, b) => n[b] - n[a] + (Math.random() - .5) * .1)[0]; };

function poser(S, id, carte, col) {
  const u = S.u, main = u.mains[id], i = main.indexOf(carte);
  if (i < 0 || !jouable(u, carte)) return false;
  if (carte[0] === "X" && !ORDRE.includes(col)) return false;
  main.splice(i, 1); u.defausse.push(carte); u.top = carte; u.pc = null;
  u.topv = carte[0] === "X" ? null : carte[1]; u.couleur = carte[0] === "X" ? col : carte[0];
  const e = { k: "jouer", a: id, c: carte, col: u.couleur };
  let proch = suivant(S, id);
  if (carte[1] === "r") { u.sens *= -1; if (u.ordre.length === 2) { e.b = proch; proch = id; } else proch = suivant(S, id); }
  else if (carte[1] === "b") { e.b = proch; proch = suivant(S, proch); }
  else if (carte[1] === "p") { e.b = proch; e.x = tirer(S, proch, 2); proch = suivant(S, proch); }
  else if (carte === "X4") { e.b = proch; e.x = tirer(S, proch, 4); proch = suivant(S, proch); }
  evt(S, e);
  if (!main.length) { u.gagnant = id; u.raison = "vide"; S.fini = true; u.nc++; return true; }
  fintour(S);
  u.expose = main.length === 1 && !u.cri[id] ? { id, n: u.nc } : null;      // une seule carte et pas de COUCOU : on peut le prendre en flagrant délit
  u.tour = proch;
  return true;
}
function piocher(S, id) {
  const u = S.u; if (u.pc) return false;
  tirer(S, id, 1); const c = u.mains[id][u.mains[id].length - 1];
  if (c && jouable(u, c)) { u.pc = c; u.nc++; E.fin = Date.now() + 15000; evt(S, { k: "pioche", a: id, c, j: 1 }); }
  else { evt(S, { k: "pioche", a: id, c }); u.tour = suivant(S, id); fintour(S); }
  u.expose = null;
  return true;
}
function passer(S, id) {
  const u = S.u; if (!u.pc) return false;
  u.pc = null; evt(S, { k: "passe", a: id }); u.tour = suivant(S, id); fintour(S); return true;
}
/** Le joueur dont c'est le tour est absent ou trop lent : l'hôte joue une carte valable, sinon pioche. */
function auto(S) {
  const u = S.u, id = u.tour, m = u.mains[id];
  if (u.pc) return poser(S, id, u.pc, meilleure(m));
  const c = m.find(x => jouable(u, x) && x[0] !== "X") || m.find(x => jouable(u, x));
  if (c) return poser(S, id, c, meilleure(m));
  piocher(S, id);
  if (!S.fini && u.tour === id && u.pc) poser(S, id, u.pc, meilleure(m));
  return true;
}
const moinsDePoints = S => S.u.ordre.slice().sort((a, b) => pts(S, a) - pts(S, b))[0];

const chamboule = {
  id: "chamboule", nom: "Chamboule-Cartes", resume: "Pose toutes tes cartes avant les autres !", mode: "versus", manches: MANCHES, css: "css/jeux/chamboule.css", sansSuspense: true,
  conseil: "🤫 Cache ton écran en présentiel et ne dis pas ce que tu as en main. En appel vocal, tu peux bluffer à volonté.",
  aide: `<li>De 2 à 5 joueurs, <b>2 mains</b> par partie. Chacun reçoit 7 cartes. Le but : <b>être le premier à n'avoir plus aucune carte</b>.</li>
<li><b>À ton tour</b>, pose une carte de la <b>même couleur</b> ou du <b>même symbole</b> que la carte du dessus. Les cartes jouables sont soulevées : touche-en une pour la poser. Rien à jouer ? Touche la <b>pioche</b>.</li>
<li>Quatre couleurs, reconnaissables aussi à leur signe : Corail ♥, Soleil ★, Menthe ♣, Lagon ◆.</li>
<li><b>⇄ Demi-tour</b> : le sens du jeu s'inverse (à deux, tu rejoues). <b>⊘ Bloqué</b> : le joueur suivant passe son tour. <b>+2</b> : le joueur suivant pioche 2 cartes et passe son tour.</li>
<li><b>✦ Joker caméléon</b> : tu choisis la couleur, quand tu veux. <b>+4 Chamboule</b> : tu choisis la couleur et le suivant pioche 4 cartes et passe son tour.</li>
<li>Si tu pioches une carte jouable, tu peux la poser tout de suite, ou « Passer ».</li>
<li><b>COUCOU !</b> Quand il te reste une seule carte, appuie sur COUCOU ! Si un autre joueur te touche (« Pris ! ») avant que le suivant ne joue, tu pioches 2 cartes.</li>
<li>Tu as 25 secondes par tour, sinon une carte est jouée à ta place.</li>
<li>Points de la main : le gagnant marque la valeur des cartes restantes des autres (chiffre = sa valeur, spéciales = 20, jokers = 50). Le plus haut total gagne la partie (1 point pour la série).</li>`,

  preparer() { return [0, 1]; },
  duree() { return TOUR; },
  nouvelleManche(S) {
    const ids = Object.entries(S.joueurs).filter(([, j]) => j.joue).sort((a, b) => a[1].ordre - b[1].ordre).map(([id]) => id);
    const u = S.u = { ordre: ids, mains: {}, pioche: melange(paquet()), defausse: [], sens: 1, nc: 0, ev: { n: 0, k: "debut" }, cri: {}, expose: null, afk: {}, pc: null, gagnant: null, raison: "", limite: Date.now() + GLOBAL * 1000 };
    ids.forEach(id => { u.mains[id] = []; u.cri[id] = false; });
    for (let k = 0; k < MAIN; k++) ids.forEach(id => tirer(S, id, 1));
    let c = u.pioche.pop();
    while (!/^[CSML][0-9]$/.test(c)) { u.pioche.unshift(c); c = u.pioche.pop(); }       // la première carte est toujours un chiffre
    u.defausse = [c]; u.top = c; u.topv = c[1]; u.couleur = c[0]; u.tour = ids[S.i % ids.length];
    E.fin = Date.now() + TOUR * 1000;
  },
  tic(S, t) {
    const u = S.u; if (!u || S.fini) return false;
    if (t > u.limite) { u.gagnant = moinsDePoints(S); u.raison = "temps"; S.fini = true; return true; }
    if (!present(S, u.tour) || t > E.fin) {
      const id = u.tour, n = (u.afk[id] || 0) + 1;
      auto(S); u.afk[id] = n;
      if (!S.fini) { const p = u.tour; if (!present(S, p)) E.fin = Date.now() + 1200; else if ((u.afk[p] || 0) >= 2) E.fin = Date.now() + TOUR_ABSENT * 1000; }
      return true;
    }
    return false;
  },
  action(S, j, m) {
    const u = S.u; if (!u || S.fini || !u.mains[m.id]) return false;
    const mien = m.id === u.tour;
    if (m.action === "jouer") { if (!mien || typeof m.carte !== "string") return false; u.afk[m.id] = 0; return poser(S, m.id, m.carte, m.col); }
    if (m.action === "piocher") { if (!mien) return false; u.afk[m.id] = 0; return piocher(S, m.id); }
    if (m.action === "passer") { if (!mien) return false; u.afk[m.id] = 0; return passer(S, m.id); }
    if (m.action === "cri") {
      if (u.mains[m.id].length > 2 || u.cri[m.id]) return false;
      u.cri[m.id] = true; if (u.expose && u.expose.id === m.id) u.expose = null;
      evt(S, { k: "cri", a: m.id }); return true;
    }
    if (m.action === "pris") {
      const c = m.cible;
      if (!u.expose || u.expose.id !== c || u.expose.n !== u.nc || c === m.id || u.mains[c].length !== 1 || u.cri[c]) return false;
      tirer(S, c, 2); u.expose = null; evt(S, { k: "pris", a: m.id, b: c }); return true;
    }
    return false;
  },
  reveler(S) {
    const u = S.u;
    if (!u.gagnant) { u.gagnant = moinsDePoints(S); u.raison = "temps"; }
    const g = u.gagnant;
    const gain = u.raison === "temps" ? 10 : u.ordre.reduce((s, id) => s + (id === g ? 0 : pts(S, id)), 0);
    if (S.joueurs[g]) S.joueurs[g].score += gain;
    S.revele = { g, gain, raison: u.raison, mains: Object.fromEntries(u.ordre.map(id => [id, [...u.mains[id]]])) };
  },
  effets(S) {
    const cl = Object.entries(S.joueurs).filter(([, p]) => p.joue), sc = cl.map(([, p]) => p.score), haut = Math.max(...sc), bas = Math.min(...sc);
    if (haut === bas) return [];
    const de = v => cl.filter(([, p]) => p.score === v).map(([id]) => id);
    return [{ type: "recompense", titre: "Couronne en Carton", texte: "tu portes (ou tu mimes) une couronne jusqu'à la fin de la prochaine partie", ids: de(haut) },
            { type: "gage", titre: "Valet de Cartes", texte: "tu appelles tout le monde « Majesté » jusqu'à la fin de la prochaine partie", ids: de(bas) }];
  },

  /* ---------- Écrans ---------- */
  vueQuestion({ S, j, reste }) {
    const u = S.u, moi = E.moi.id;
    if (!u || !u.mains[moi]) return `<h2>Main en cours</h2><p>Tu joueras à la prochaine.</p>`;
    const main = u.mains[moi].slice().sort(trier), tonTour = u.tour === moi;
    if (loc.wild && (!tonTour || !main.includes(loc.wild))) loc.wild = null;
    const ok = c => tonTour && jouable(u, c), nbOk = main.filter(ok).length;
    const dispo = Math.min(innerWidth, 560) - 44, rangs = main.length > 9 ? [main.slice(0, Math.ceil(main.length / 2)), main.slice(Math.ceil(main.length / 2))] : [main];
    const cw = rangs.length > 1 ? 46 : 56, rec = r => (r.length > 1 ? Math.max(0, Math.min(36, Math.ceil((r.length * cw - dispo) / (r.length - 1)))) : 0);
    const adv = u.ordre.filter(id => id !== moi).map(id => {
      const p = S.joueurs[id], n = u.mains[id].length, t = u.tour === id, flag = u.expose && u.expose.id === id && u.expose.n === u.nc;
      return `<div class="ch-puce${t ? " tour" : ""}" data-id="${id}" ${style(p.c)}><span class="ch-nom">${t ? "▶ " : ""}${pion(p.c)}${echap(p.nom)}</span>
        <span class="ch-n"><i class="ch-mini"></i><b>${n}</b></span>${n === 1 && u.cri[id] ? `<em class="ch-cou">COUCOU !</em>` : ""}${flag ? `<button class="ch-pris" data-pris="${id}">Pris !</button>` : ""}</div>`;
    }).join("");
    const msg = tonTour
      ? (u.pc ? `Tu as pioché : <b>${nomCarte(u.pc)}</b>. Pose-la ou passe.` : nbOk ? `À toi ! Touche une carte soulevée.` : `Rien à jouer : touche la pioche.`)
      : `Tour de <b>${echap(S.joueurs[u.tour].nom)}</b>…`;
    const c = COUL[u.couleur], tilt = (u.nc * 37) % 17 - 8;
    const flagMoi = u.mains[moi].length === 1 && !u.cri[moi];
    const veut = u.mains[moi].length <= 2 && !u.cri[moi];
    return `<div class="ch-ecran">
  <div class="haut"><span>Main ${S.i + 1} sur ${MANCHES}</span><span>${j.score} point(s)</span></div>${chrono(reste)}
  <div class="ch-adv">${adv}</div>
  <div class="ch-table">
    <button class="ch-pioche" id="ch-pioche" aria-label="Piocher une carte" ${tonTour && !u.pc ? "" : "disabled"}>${dos()}<small>Piocher · ${u.pioche.length}</small></button>
    <div class="ch-centre">
      <div class="ch-top" id="ch-top" style="--tilt:${tilt}deg;--c:${c.c}">${face(u.top)}</div>
      <div class="ch-coul" style="--c:${c.c}"><span>${c.s} ${c.n}</span><span class="ch-sens" title="Sens du jeu">${u.sens > 0 ? "↻" : "↺"}</span></div>
    </div>
  </div>
  <p class="ch-ev" id="ch-ev">${texteEv(S)}</p>
  <p class="ch-msg ${tonTour ? "moi" : ""}">${msg}</p>
  <div class="ch-actions">${veut ? `<button class="ch-coucou${flagMoi ? " urgent" : ""}" id="ch-coucou">COUCOU !</button>` : ""}${tonTour && u.pc ? `<button id="ch-passer">Passer</button>` : ""}</div>
  <div class="ch-mains">${rangs.map(r => `<div class="ch-main" style="--rec:${rec(r)};--w:${cw}px">${r.map(c => `<button class="ch-carte ${ok(c) ? "ok" : "non"}" data-c="${c}" aria-label="${nomCarte(c)}">${face(c)}</button>`).join("")}</div>`).join("")}</div>
  ${loc.wild ? `<div class="ch-voile"><div class="ch-choix"><p>Quelle couleur ?</p><div>${ORDRE.split("").map(k => `<button data-col="${k}" style="--c:${COUL[k].c}"><span>${COUL[k].s}</span>${COUL[k].n}</button>`).join("")}</div><button id="ch-annule">Annuler</button></div></div>` : ""}
</div>`;
  },
  vueReveal({ S, reste, hote }) {
    const r = S.revele, p = S.joueurs[r.g], u = S.u;
    return `<h1>${r.raison === "temps" ? "Temps écoulé !" : p ? echap(p.nom) + " a posé sa dernière carte !" : "Main terminée"}</h1>
    <p>${p ? pion(p.c) : ""}${r.raison === "temps" ? "Il avait le moins de points en main" : "Il gagne la main"} : <b>+${r.gain} point${r.gain > 1 ? "s" : ""}</b></p>
    ${u.ordre.map(id => { const q = S.joueurs[id]; if (!q) return ""; const m = r.mains[id], tot = m.reduce((s, c) => s + valeur(c), 0);
      return `<div class="ch-reste">${ligne(nom(id, q) + (id === r.g ? " 🏆" : ""), m.length ? `${m.length} carte${m.length > 1 ? "s" : ""} · ${tot}` : "main vide", "", q.c)}${m.length ? `<div class="ch-minis">${m.slice().sort(trier).map(c => `<span class="ch-pm">${face(c)}</span>`).join("")}</div>` : ""}</div>`; }).join("")}
    ${hote ? `<button class="fort" id="suite">${S.i + 1 < MANCHES ? "Main suivante" : "Voir le classement"}</button>` : ""}
    <p>Suite automatique dans ${rebours(reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    const cl = tous.filter(([, p]) => p.joue).sort((a, b) => b[1].score - a[1].score), haut = cl.length ? cl[0][1].score : 0, bas = cl.length ? cl[cl.length - 1][1].score : 0;
    return `<h1>${S.abandon ? "Partie interrompue" : "Les cartes sont comptées"}</h1>
    ${cl.map(([id, p]) => ligne((p.score === haut && haut !== bas && !S.abandon ? '<span class="couronne" aria-hidden="true">♛</span> ' : "") + nom(id, p), `${p.score} point(s)`, "", p.c)).join("")}
    ${S.abandon ? "" : haut === bas ? "<p class='fluo'>Égalité parfaite : personne ne marque le point de la série.</p>" : "<p>Le point de la série va au plus haut score.</p>"}`;
  },

  lier() {
    const app = $("app"), S = E.S, u = S && S.u, moi = E.moi.id;
    if (!u || !u.mains[moi]) return;
    app.querySelectorAll("[data-c]").forEach(b => {
      b.onclick = () => {
        const c = b.dataset.c;
        if (E.S.u.tour !== moi || !jouable(E.S.u, c)) { son("tic"); b.animate([{ transform: "translateX(-5px)" }, { transform: "translateX(5px)" }, { transform: "none" }], { duration: 200 }); return; }
        if (c[0] === "X") { loc.wild = c; E.rendre(); } else signe({ action: "jouer", carte: c });
      };
    });
    app.querySelectorAll("[data-col]").forEach(b => { b.onclick = () => { const c = loc.wild; loc.wild = null; if (c) signe({ action: "jouer", carte: c, col: b.dataset.col }); E.rendre(); }; });
    const an = $("ch-annule"); if (an) an.onclick = () => { loc.wild = null; E.rendre(); };
    const pi = $("ch-pioche"); if (pi) pi.onclick = () => signe({ action: "piocher" });
    const pa = $("ch-passer"); if (pa) pa.onclick = () => signe({ action: "passer" });
    const cou = $("ch-coucou"); if (cou) cou.onclick = () => signe({ action: "cri" });
    app.querySelectorAll("[data-pris]").forEach(b => { b.onclick = () => signe({ action: "pris", cible: b.dataset.pris }); });
  },
  /** Sons, animations et vibration quand quelque chose se passe. */
  surRendu(S) {
    const u = S.u;
    if (S.jeu !== "chamboule" || S.phase !== "question" || !u) { memo.n = undefined; return; }
    const moi = E.moi.id;
    if (memo.n === undefined) { memo.n = u.ev.n; memo.tour = u.tour; return; }
    if (u.ev.n > memo.n) {
      const e = u.ev; memo.n = e.n;
      const lieu = id => id === moi ? document.querySelector(".ch-mains") : document.querySelector(`.ch-puce[data-id="${id}"]`);
      const pioche = $("ch-pioche"), top = $("ch-top");
      let attente = 0;
      if (e.k === "jouer") {
        son("carte"); attente = 230;
        voler(face(e.c), lieu(e.a), top, { t: 230, rot: (Math.random() * 30 - 15) });
        if (top) top.animate([{ transform: `rotate(var(--tilt)) scale(1.18)`, opacity: .0 }, { transform: `rotate(var(--tilt)) scale(1.18)`, opacity: 1, offset: .01 }, { transform: "rotate(var(--tilt))" }], { duration: 260, delay: 215, fill: "backwards", easing: "ease-out" });
        const c = e.c[1];
        if (c === "r") setTimeout(() => { son("demi"); const sens = document.querySelector(".ch-sens"); if (sens) sens.animate([{ transform: "rotate(0)" }, { transform: `rotate(${(u.sens > 0 ? 1 : -1) * 360}deg)` }], { duration: 500, easing: "ease-in-out" }); }, 200);
        if (c === "b" && e.b) setTimeout(() => { son("bloque"); const l = lieu(e.b); if (l) l.animate([{ transform: "rotate(0)" }, { transform: "rotate(-4deg)" }, { transform: "rotate(4deg)" }, { transform: "none" }], { duration: 350 }); }, 220);
        if (e.x && e.b) { for (let k = 0; k < Math.min(e.x, 4); k++) setTimeout(() => { son("pioche"); voler(dos(), pioche, lieu(e.b), { t: 320, petit: true }); }, 260 + k * 110); if (e.b === moi) setTimeout(() => { son("pris"); secouer(); }, 300); }
      } else if (e.k === "pioche") { son("pioche"); voler(e.a === moi ? face(e.c) : dos(), pioche, lieu(e.a), { t: 320 }); }
      else if (e.k === "cri") { son("coucou"); const l = lieu(e.a); if (l) l.animate([{ transform: "scale(1.15)" }, { transform: "none" }], { duration: 350, easing: "ease-out" }); }
      else if (e.k === "pris") { son("pris"); if (e.b === moi) secouer(); for (let k = 0; k < 2; k++) setTimeout(() => voler(dos(), pioche, lieu(e.b), { t: 320, petit: true }), k * 120); }
      const ev = $("ch-ev"); if (ev) ev.animate([{ transform: "scale(1.12)", background: "#FFE266" }, { transform: "none" }], { duration: 400 });
    }
    if (u.tour !== memo.tour) { memo.tour = u.tour; if (u.tour === moi) { son("ding"); if (navigator.vibrate) navigator.vibrate(40); } }
  },
  sonReveal(S, moi) { return S.revele.g === moi.id ? "gagne" : "triste"; },
  sonFin(S, moi) {
    const cl = Object.values(S.joueurs).filter(p => p.joue), me = S.joueurs[moi.id];
    const haut = Math.max(...cl.map(p => p.score)), bas = Math.min(...cl.map(p => p.score));
    if (S.abandon) return { son: "triste" };
    if (haut === bas) return { son: "gagne" };
    if (me.score === haut) return { son: "fanfare", pluie: ["♥", "★", "♣", "◆"] };
    return { son: me.score === bas ? "triste" : "gagne" };
  }
};

/* ---------- Affichage ---------- */
/** Une carte qui vole d'un endroit à un autre (élément fixe temporaire, animé par transform : fluide). */
function voler(html, de, vers, { t = 300, rot = 0, petit = false } = {}) {
  if (!de || !vers || !de.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = de.getBoundingClientRect(), b = vers.getBoundingClientRect(), w = petit ? 44 : 64;
  const x0 = a.left + a.width / 2 - w / 2, y0 = a.top + a.height / 2 - w * .73, x1 = b.left + b.width / 2 - w / 2, y1 = b.top + b.height / 2 - w * .73;
  const el = document.createElement("div");
  el.className = "ch-vol"; el.setAttribute("aria-hidden", "true"); el.style.cssText = `--w:${w}px;left:${x0}px;top:${y0}px`; el.innerHTML = html;
  document.body.append(el);
  const an = el.animate([{ transform: "translate(0,0) rotate(0) scale(1)", opacity: 1 }, { transform: `translate(${(x1 - x0) / 2}px,${(y1 - y0) / 2 - 24}px) rotate(${rot / 2}deg) scale(1.15)`, offset: .5 }, { transform: `translate(${x1 - x0}px,${y1 - y0}px) rotate(${rot}deg) scale(.95)`, opacity: .9 }], { duration: t, easing: "cubic-bezier(.3,.7,.4,1)", fill: "forwards" });
  an.onfinish = () => el.remove(); setTimeout(() => el.remove(), t + 400);
}
const loc = { wild: null };
const memo = {};
const trier = (a, b) => (a[0] === "X" ? 9 : ORDRE.indexOf(a[0])) - (b[0] === "X" ? 9 : ORDRE.indexOf(b[0])) || String(a[1]).localeCompare(b[1]);
const dos = () => `<span class="ch-c ch-dos"><i>Cham<br>boule</i></span>`;
function face(c) {
  const joker = c[0] === "X", col = joker ? "#fff" : COUL[c[0]].c, s = joker ? "" : COUL[c[0]].s;
  const g = joker ? (c[1] === "4" ? "+4" : "✦") : GLYPHE[c[1]] || c[1], coin = g;
  return `<span class="ch-c${joker ? " joker" : ""}${c[1] === "4" ? " plus4" : ""}" style="--c:${col}"><i class="co">${coin}<small>${s}</small></i><b class="mi">${g}</b><i class="cb">${coin}<small>${s}</small></i></span>`;
}
function texteEv(S) {
  const u = S.u, e = u.ev, nm = id => (S.joueurs[id] ? echap(S.joueurs[id].nom) : "?");
  if (e.k === "debut") return `La main commence : ${nm(u.tour)} joue en premier.`;
  if (e.k === "jouer") {
    const c = e.c, a = nm(e.a);
    if (c === "X4") return `${a} chamboule tout : ${nm(e.b)} pioche ${e.x} cartes (couleur ${COUL[e.col].n}) !`;
    if (c === "Xj") return `${a} choisit la couleur ${COUL[e.col].n}.`;
    if (c[1] === "p") return `${a} joue +2 : ${nm(e.b)} pioche ${e.x} cartes.`;
    if (c[1] === "b") return `${a} joue Bloqué : ${nm(e.b)} passe son tour.`;
    if (c[1] === "r") return `${a} change le sens du jeu${e.b ? " et rejoue" : ""}.`;
    return `${a} pose ${nomCarte(c)}.`;
  }
  if (e.k === "pioche") return `${nm(e.a)} pioche${e.j ? " une carte jouable" : ""}.`;
  if (e.k === "passe") return `${nm(e.a)} garde sa carte et passe.`;
  if (e.k === "cri") return `${nm(e.a)} : COUCOU ! Plus qu'une carte.`;
  if (e.k === "pris") return `${nm(e.a)} prend ${nm(e.b)} en flagrant délit : +2 cartes !`;
  return "";
}
Object.assign(SONS, {
  carte: () => { souffle(0, 0.07, 3200, 900, 0.22); note(180, 0, 0.05, { type: "triangle", vol: 0.1 }); },
  pioche: () => { souffle(0, 0.09, 1800, 2600, 0.16); },
  coucou: () => { note(784, 0, 0.1, { type: "triangle", vol: 0.12 }); note(988, 0.11, 0.18, { type: "triangle", vol: 0.12 }); },
  pris: () => { note(200, 0, 0.12, { type: "sawtooth", vol: 0.1, vers: 110 }); note(150, 0.12, 0.18, { type: "sawtooth", vol: 0.1, vers: 80 }); },
  demi: () => note(300, 0, 0.25, { type: "triangle", vol: 0.12, vers: 900 }),
  bloque: () => { note(160, 0, 0.14, { type: "square", vol: 0.1, vers: 90 }); },
  ding: () => { note(1047, 0, 0.12, { type: "sine", vol: 0.1 }); }
});

export default chamboule;
