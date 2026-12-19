// Penaltir (versus) : tirs au but. Un tireur et un gardien choisissent en secret l'une des 6 zones du but (gauche, centre, droite × haut, bas),
// chacune valant +1, +2 ou +3 (3 zones à +1, 2 à +2, 1 à +3, placées au hasard). Même zone : arrêt, le gardien prend les points. Sinon : but, le tireur les prend.
import { E } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $, echap, melange } from "../core/outils.js";
import { ligne, chrono, rebours, pion, nom, teinte } from "../core/joueurs.js";
import { SONS, note, souffle } from "../core/son.js";
import { jouer as son } from "../core/son.js";

const TEMPS = 12;
const COL = ["à gauche", "au centre", "à droite"], ROW = ["en haut", "en bas"];
const zoneNom = k => `${COL[k >> 1]}, ${ROW[k & 1]}`;
const cx = k => 15.3 + 69.3 * ((k >> 1) + .5) / 3, cy = k => 18.9 + 60 * ((k & 1) + .5) / 2;      // centre d'une zone, en % de la scène
const loc = { cle: "", sel: -1, anim: "" };
const present = (S, id) => { const j = S.joueurs[id]; return !!j && j.la && !j.parti; };

Object.assign(SONS, {
  sifflet: () => { note(2300, 0, 0.12, { type: "sine", vol: 0.1 }); note(2100, 0.13, 0.22, { type: "sine", vol: 0.1 }); },
  coup: () => { note(120, 0, 0.12, { type: "sine", vol: 0.4, vers: 50 }); souffle(0, 0.06, 2500, 800, 0.18); },
  filet: () => { souffle(0, 0.35, 4000, 900, 0.22); [523, 659, 784, 1046].forEach((f, i) => note(f, 0.05 + i * 0.07, 0.14, { type: "square", vol: 0.07 })); },
  arret: () => { note(160, 0, 0.1, { type: "square", vol: 0.14, vers: 90 }); souffle(0.03, 0.18, 1500, 400, 0.2); note(330, 0.18, 0.2, { type: "triangle", vol: 0.1 }); }
});

const valeurs = () => melange([1, 1, 1, 2, 2, 3]);

/** Le but vu de face : filet, poteaux, 6 zones, gardien et ballon. mode : choix | reveal. */
function scene(S, m, mode, r) {
  const moi = E.moi.id, pT = S.joueurs[m.t], pG = S.joueurs[m.g];
  const role = moi === m.t ? "t" : moi === m.g ? "g" : "s", sel = mode === "choix" ? loc.sel : -1;
  const ok = role !== "s" && mode === "choix" && !S.joueurs[moi].ok && !S.pause;
  const zones = m.v.map((v, k) => {
    let cls = `pe-z v${v}`;
    if (k === sel) cls += role === "t" ? " vise" : " plonge";
    if (r) { if (k === r.zt) cls += " tir"; if (k === r.zg) cls += " gant"; if (r.but && k === r.zt) cls += " but"; if (!r.but && k === r.zt) cls += " arret"; }
    const marque = k === sel ? `<i class="pe-m">${role === "t" ? "⚽" : "🧤"}</i>` : r && k === r.zg ? `<i class="pe-m">🧤</i>` : "";
    return `<${ok ? "button" : "div"} class="${cls}" data-k="${k}" style="grid-column:${(k >> 1) + 1};grid-row:${(k & 1) + 1}" ${ok ? `aria-label="Zone ${zoneNom(k)}, plus ${v}"` : ""}><b>+${v}</b>${marque}</${ok ? "button" : "div"}>`;
  }).join("");
  const gx = r ? cx(r.zg) : 50, gy = r ? cy(r.zg) + 10 : 64, bx = r ? cx(r.zt) : 50, by = r ? cy(r.zt) : 90;
  const dive = r ? (r.zg >> 1) - 1 : 0;
  return `<div class="pe-scene" id="pe-scene">
  <svg class="pe-fond" viewBox="0 0 300 190" aria-hidden="true" preserveAspectRatio="none">
    <rect width="300" height="190" fill="#bfe3f5"/><rect y="118" width="300" height="72" fill="#5fae5a"/>
    <path d="M0 118H300" stroke="#fff" stroke-width="2"/><ellipse cx="150" cy="168" rx="3.5" ry="2" fill="#fff"/>
    <rect x="46" y="36" width="208" height="114" fill="#fff" fill-opacity=".55"/>
    <path d="M46 36L46 150M254 36L254 150" stroke="#cbd5e1" stroke-width="1"/>
    ${Array.from({ length: 12 }, (_, i) => `<path d="M${46 + i * 19} 36V150" stroke="#94a3b8" stroke-width=".7" opacity=".6"/>`).join("")}
    ${Array.from({ length: 7 }, (_, i) => `<path d="M46 ${36 + i * 19}H254" stroke="#94a3b8" stroke-width=".7" opacity=".6"/>`).join("")}
    <path d="M40 150V30H260V150" fill="none" stroke="#1F2A44" stroke-width="9" stroke-linejoin="round"/>
    <path d="M40 150V30H260V150" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>
  </svg>
  <div class="pe-zones" id="pe-zones">${zones}</div>
  <div class="pe-gardien" id="pe-gardien" style="--c:${teinte(pG.c)[0]};left:${gx}%;top:${gy}%" data-dive="${dive}">${perso(true)}</div>
  <div class="pe-tireur" id="pe-tireur" style="--c:${teinte(pT.c)[0]}">${perso(false)}</div>
  <div class="pe-balle" id="pe-balle" style="left:${bx}%;top:${by}%" data-x="${bx}" data-y="${by}">⚽</div>
  ${r ? `<div class="pe-tampon ${r.but ? "but" : "arret"}" id="pe-tampon">${r.but ? "BUT !" : "ARRÊTÉ !"}</div>` : ""}
  </div>`;
}
const perso = gardien => `<svg viewBox="0 0 40 56" aria-hidden="true"><circle cx="20" cy="9" r="7" fill="#f5d7b8" stroke="#1F2A44" stroke-width="2.2"/>
  <path d="M10 17H30L33 38H7Z" fill="var(--c)" stroke="#1F2A44" stroke-width="2.2" stroke-linejoin="round"/>
  ${gardien ? `<path d="M10 20L2 10M30 20L38 10" stroke="#1F2A44" stroke-width="6" stroke-linecap="round"/><path d="M10 20L2 10M30 20L38 10" stroke="var(--c)" stroke-width="3" stroke-linecap="round"/><circle cx="2" cy="9" r="4.5" fill="#facc15" stroke="#1F2A44" stroke-width="2"/><circle cx="38" cy="9" r="4.5" fill="#facc15" stroke="#1F2A44" stroke-width="2"/>`
    : `<path d="M10 20L5 32M30 20L35 32" stroke="#1F2A44" stroke-width="5" stroke-linecap="round"/>`}
  <path d="M14 38L12 54M26 38L28 54" stroke="#1F2A44" stroke-width="6" stroke-linecap="round"/><path d="M14 38L12 54M26 38L28 54" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`;

const peni = {
  id: "penaltir", nom: "Penaltir", resume: "Tirs au but : tireur contre gardien, devinez-vous !", mode: "versus", manches: 4,
  conseil: "🤫 Ne dis pas où tu vises ou plonges : en appel vocal ou en présentiel, tu peux bluffer à fond, mais sans montrer ton écran.",
  css: "css/jeux/penaltir.css", D: {},
  aide: `<li>De 2 à 5 joueurs. Chaque manche est un <b>penalty</b> : un <b>tireur</b> contre un <b>gardien</b>. Chacun tire deux fois et garde deux fois ; les autres regardent.</li>
<li>Le but a <b>6 zones</b> (gauche, centre, droite, en haut et en bas) qui valent <b>+1, +2 ou +3</b> points (trois à +1, deux à +2, une à +3), placées au hasard à chaque penalty.</li>
<li>Le tireur et le gardien choisissent <b>en secret</b> une zone (12 s), puis appuient sur <b>Valider</b>. Pas de choix : une zone au hasard.</li>
<li><b>Même zone</b> : arrêté ! Le gardien gagne les points de la zone. <b>Zones différentes</b> : but ! Le tireur gagne les points de la zone visée.</li>
<li>Le plus haut score gagne la partie (1 point pour la série).</li>`,

  /** Ordre des penaltys : chacun tire contre le joueur suivant, puis contre celui d'après (à 2 : deux fois contre l'autre). */
  preparer(S) {
    const ids = Object.entries(S.joueurs).filter(([, j]) => !j.parti).sort((a, b) => a[1].ordre - b[1].ordre).map(([id]) => id), n = ids.length, L = [];
    for (const dec of [1, n > 2 ? 2 : 1]) ids.forEach((t, i) => L.push({ t, g: ids[(i + dec) % n], v: valeurs() }));
    return L;
  },
  duree() { return TEMPS; },
  nouvelleManche(S) {
    const m = S.ids[S.i];
    Object.entries(S.joueurs).forEach(([id, j]) => { if (j.joue) { j.rep = ""; j.ok = id !== m.t && id !== m.g; } });
  },
  action(S, j, m) {
    const e = S.ids[S.i]; if (!e || S.fini || (m.id !== e.t && m.id !== e.g) || j.ok) return false;
    if (m.action !== "viser" && m.action !== "valider") return false;
    const k = Number(m.k); if (!Number.isInteger(k) || k < 0 || k > 5) return false;
    j.rep = String(k); if (m.action === "valider") j.ok = true; return true;
  },
  reveler(S) {
    const e = S.ids[S.i], rnd = () => Math.floor(Math.random() * 6), pick = id => { const j = S.joueurs[id], k = j && j.rep !== "" && j.rep != null ? Number(j.rep) : -1; return k >= 0 ? k : rnd(); };
    const zt = pick(e.t), zg = pick(e.g), but = zt !== zg, val = e.v[zt], gagnant = but ? e.t : e.g;
    if (S.joueurs[gagnant]) S.joueurs[gagnant].score += val;
    S.revele = { t: e.t, g: e.g, zt, zg, but, val, v: e.v, gagnant };
  },
  suivante(S) { if (S.i + 1 < S.ids.length) { S.i++; return "manche"; } return "fin"; },

  vueQuestion({ S, j, reste }) {
    const m = S.ids[S.i], moi = E.moi.id, total = S.ids.length, pT = S.joueurs[m.t], pG = S.joueurs[m.g];
    const cle = S.serie.n + "-" + S.i; if (loc.cle !== cle) { loc.cle = cle; loc.sel = -1; }
    const role = moi === m.t ? "t" : moi === m.g ? "g" : "s", jm = S.joueurs[moi];
    const duel = `<div class="pe-duel"><span>⚽ ${pion(pT.c)}${echap(pT.nom)}${role === "t" ? " (toi)" : ""}</span><b>contre</b><span>🧤 ${pion(pG.c)}${echap(pG.nom)}${role === "g" ? " (toi)" : ""}</span></div>`;
    const prets = [m.t, m.g].filter(id => S.joueurs[id] && S.joueurs[id].ok).length;
    const consigne = role === "t" ? "Tu es le <b>tireur</b> : choisis où tirer." : role === "g" ? "Tu es le <b>gardien</b> : choisis où plonger." : "Tu regardes ce penalty.";
    const bas = role === "s" ? `<p class="pe-info">${prets} sur 2 ont validé.</p>`
      : jm.ok ? `<p class="fluo pe-info">Choix verrouillé ! On attend l'autre (${prets} sur 2).</p>`
      : `<button class="fort" id="pe-ok" data-son="valide" ${loc.sel < 0 ? "disabled" : ""}>${loc.sel < 0 ? "Touche une zone" : "Valider : " + zoneNom(loc.sel)}</button>`;
    return `<div class="haut"><span>Penalty ${S.i + 1} sur ${total}</span><span>${j.score} point(s)</span></div>${chrono(reste)}${duel}
    <p class="pe-info">${consigne}</p>${scene(S, m, "choix")}
    <p class="pe-info pe-regle">Même zone : arrêté (points au gardien). Sinon : but (points au tireur).</p>${bas}`;
  },
  vueReveal({ S, reste, hote }) {
    const r = S.revele, m = S.ids[S.i], total = S.ids.length, pT = S.joueurs[r.t], pG = S.joueurs[r.g], gagn = S.joueurs[r.gagnant];
    return `<h1 class="${r.but ? "fluo" : ""}">${r.but ? "BUT !" : "ARRÊTÉ !"}</h1>
    ${scene(S, m, "reveal", r)}
    ${ligne(`⚽ ${pion(pT.c)}${echap(pT.nom)}${r.t === E.moi.id ? " (toi)" : ""}`, `a tiré ${zoneNom(r.zt)}`, "", pT.c)}
    ${ligne(`🧤 ${pion(pG.c)}${echap(pG.nom)}${r.g === E.moi.id ? " (toi)" : ""}`, `a plongé ${zoneNom(r.zg)}`, "", pG.c)}
    <p class="pe-info"><b>+${r.val}</b> point${r.val > 1 ? "s" : ""} pour ${gagn ? pion(gagn.c) + echap(gagn.nom) : "?"}</p>
    ${hote ? `<button class="fort" id="suite">${S.i + 1 < total ? "Penalty suivant" : "Voir le classement"}</button>` : ""}
    <p>Suite automatique dans ${rebours(reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    const cl = tous.filter(([, p]) => p.joue), haut = Math.max(...cl.map(([, p]) => p.score)), bas = Math.min(...cl.map(([, p]) => p.score));
    return `<h1>${S.abandon ? "Partie interrompue" : "Fin de la séance de tirs"}</h1>
    ${cl.map(([id, p]) => ligne((p.score === haut && haut !== bas && !S.abandon ? '<span class="couronne" aria-hidden="true">♛</span> ' : "") + nom(id, p), `${p.score} point(s)`, "", p.c)).join("")}
    ${S.abandon ? "" : haut === bas ? "<p class='fluo'>Égalité parfaite : personne ne marque le point de la série.</p>" : "<p>Le point de la série va au plus haut score.</p>"}`;
  },
  effets(S) {
    const cl = Object.entries(S.joueurs).filter(([, p]) => p.joue), sc = cl.map(([, p]) => p.score), haut = Math.max(...sc), bas = Math.min(...sc);
    if (haut === bas) return [];
    const de = v => cl.filter(([, p]) => p.score === v).map(([id]) => id);
    return [{ type: "recompense", titre: "Ballon d'Or de Salon", texte: "tu as le droit de te faire annoncer comme à l'entrée d'un stade par les autres", ids: de(haut) },
            { type: "gage", titre: "Commentateur Fou", texte: "tu commentes chacune de tes phrases comme un match de foot, jusqu'à la fin de la prochaine partie", ids: de(bas) }];
  },

  lier() {
    const S = E.S, moi = E.moi.id;
    $("app").querySelectorAll("[data-k]").forEach(b => { b.onclick = () => { const k = Number(b.dataset.k); loc.sel = k; signe({ action: "viser", k }); E.rendre(); }; });
    const ok = $("pe-ok"); if (ok) ok.onclick = () => { if (loc.sel < 0) return; ok.disabled = true; signe({ action: "valider", k: loc.sel }); };
  },
  /** Animation du tir : coup de sifflet au début ; à la révélation, le ballon part, le gardien plonge, le tampon claque. */
  surRendu(S) {
    if (S.jeu !== "penaltir") { loc.anim = ""; return; }
    const cle = S.phase + S.serie.n + "-" + S.i;
    if (loc.anim === cle) return; loc.anim = cle;
    const reduit = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (S.phase === "question") { son("sifflet"); return; }
    if (S.phase !== "reveal" || reduit) { if (S.phase === "reveal") son(S.revele.but ? "filet" : "arret"); return; }
    const sc = $("pe-scene"), b = $("pe-balle"), g = $("pe-gardien"), t = $("pe-tampon"); if (!sc || !b || !g) return;
    const W = sc.clientWidth, H = sc.clientHeight, r = S.revele;
    const bx = (50 - Number(b.dataset.x)) * W / 100, by = (90 - Number(b.dataset.y)) * H / 100, gx = (50 - parseFloat(g.style.left)) * W / 100, gy = (64 - parseFloat(g.style.top)) * H / 100;
    const dive = Number(g.dataset.dive), tilt = dive * 70, ease = "cubic-bezier(.2,.7,.3,1)";
    son("coup");
    b.animate([{ transform: `translate(-50%,-50%) translate(${bx}px,${by}px) scale(1.6)` }, { transform: `translate(-50%,-50%) translate(${bx / 2}px,${by / 2 - H * .12}px) scale(1.15)`, offset: .5 }, { transform: "translate(-50%,-50%) scale(.8)" }], { duration: 480, easing: ease });
    g.animate([{ transform: `translate(-50%,-50%) translate(${gx}px,${gy}px) rotate(0)` }, { transform: `translate(-50%,-50%) translate(${gx * .2}px,${gy * .2}px) rotate(${tilt / 3}deg)`, offset: .25 }, { transform: `translate(-50%,-50%) rotate(${tilt}deg)` }], { duration: 520, easing: ease });
    const tir = $("pe-tireur"); if (tir) tir.animate([{ transform: "translateX(-14px) rotate(-10deg)" }, { transform: "translateX(10px) rotate(12deg)", offset: .35 }, { transform: "none" }], { duration: 420, easing: "ease-out" });
    setTimeout(() => son(r.but ? "filet" : "arret"), 440);
    if (t) t.animate([{ transform: "translate(-50%,-50%) scale(0) rotate(-20deg)", opacity: 0 }, { transform: "translate(-50%,-50%) scale(1.25) rotate(-6deg)", opacity: 1, offset: .7 }, { transform: "translate(-50%,-50%) scale(1) rotate(-6deg)", opacity: 1 }], { duration: 420, delay: 480, easing: "ease-out", fill: "backwards" });
  },
  sonReveal(S, moi) { const r = S.revele; return r.gagnant === moi.id ? "gagne" : r.t === moi.id || r.g === moi.id ? "rate" : "revele"; },
  sonFin(S, moi) {
    const cl = Object.values(S.joueurs).filter(p => p.joue), me = S.joueurs[moi.id];
    const haut = Math.max(...cl.map(p => p.score)), bas = Math.min(...cl.map(p => p.score));
    if (S.abandon) return { son: "triste" };
    if (haut === bas) return { son: "gagne" };
    if (me.score === haut) return { son: "fanfare", pluie: ["⚽", "★", "♛", "🧤"] };
    return { son: me.score === bas ? "triste" : "gagne" };
  }
};

export default peni;
