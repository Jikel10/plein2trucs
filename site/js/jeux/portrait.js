// Portrait robot (versus) : un visage composé au hasard s'affiche 5 s, puis il faut le reconstruire de mémoire, élément par élément.
// 8 éléments : carnation, chevelure, sourcils, yeux, nez, oreilles, bouche, moustache. Tout est dessiné en SVG (aucune image à charger).
import { E } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $, echap, melange } from "../core/outils.js";
import { chrono, rebours, pion, nom } from "../core/joueurs.js";

const MEMO = 5, BUILD = 45, INK = "#1F2A44";
const CAT = [["Carnation", "👤"], ["Chevelure", "💇"], ["Sourcils", "🤨"], ["Yeux", "👁️"], ["Nez", "👃"], ["Oreilles", "👂"], ["Bouche", "👄"], ["Moustache", "🥸"]];
const OPT = [
  ["claire jaune", "rosée", "beige", "brune", "foncée", "verte"],
  ["chauve", "courte brune", "longue blonde", "crête rouge", "afro noire", "chignon roux", "frange grise", "pointes bleues"],
  ["fins", "épais", "dégradés", "froncés", "arqués", "absents"],
  ["bleus", "verts", "marron", "noirs", "gris", "violets"],
  ["court", "long", "rond", "pointu", "large", "crochu"],
  ["rondes", "pointues", "décollées", "petites", "longues", "en chou-fleur"],
  ["souriante", "gonflée", "fine", "ouverte", "en moue", "toute en dents"],
  ["aucune", "fine", "épaisse", "en guidon", "en brosse", "fer à cheval"]
];
const NB = OPT.map(o => o.length);
const SKIN = ["#FFE08A", "#F6C6B0", "#E8B98A", "#B9774A", "#7A4A2E", "#9ED36A"];
const EYE = ["#3b82f6", "#22a55b", "#7c4a21", "#111827", "#94a3b8", "#a855f7"];
const BROW = "#3b2a20", MOUS = "#4a2e1a";
const loc = { cle: "", cur: [0, 0, 0, 0, 0, 0, 0, 0], cat: 0, anim: "", pop: false };
const decode = r => (/^\d{8}$/.test(r) && [...r].every((c, i) => +c < NB[i]) ? [...r].map(Number) : null);
const hasard = () => NB.map(n => Math.floor(Math.random() * n)).join("");

/* ---------- Le dessin : couches empilées dans le même cadre, donc toujours homogènes ---------- */
const st = (extra = "") => `stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" ${extra}`;
const CAP = "M40 108C36 40 164 40 160 108C152 84 128 74 100 74C72 74 48 84 40 108Z";
function cheveuxDerriere(h) {
  if (h === 2) return `<path d="M36 105C28 35 172 35 164 105L172 222L128 204L72 204L28 222Z" fill="#f2c94c" ${st()}/>`;
  if (h === 4) return `<circle cx="100" cy="86" r="72" fill="#2b2b33" ${st()}/>`;
  if (h === 5) return `<circle cx="100" cy="30" r="20" fill="#d9622b" ${st()}/>`;
  return "";
}
function cheveuxDevant(h) {
  const cap = c => `<path d="${CAP}" fill="${c}" ${st()}/>`;
  switch (h) {
    case 0: return `<path d="M80 62Q100 54 118 62" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="5" stroke-linecap="round"/>`;
    case 1: return cap("#6b3f1d");
    case 2: return cap("#f2c94c") + `<path d="M100 74L96 52" fill="none" ${st('stroke-width="2.5"')}/>`;
    case 3: return `<path d="M72 70L80 20L92 56L100 10L108 56L120 20L128 70Z" fill="#e03131" ${st()}/>`;
    case 4: return cap("#2b2b33");
    case 5: return cap("#d9622b");
    case 6: return `<path d="M44 108C40 48 160 48 156 108L150 86L134 98L118 82L100 98L84 82L66 98L50 86Z" fill="#9ca3af" ${st()}/>`;
    default: return `<path d="M42 100L50 52L66 78L78 34L92 70L106 28L120 70L136 36L142 78L156 54L160 100C150 84 128 76 100 76C72 76 50 84 42 100Z" fill="#3b82f6" ${st()}/>`;
  }
}
function oreille(t, d, skin) {
  const x = 100 + d * 58, f = `fill="${skin}" ${st()}`;
  return [`<ellipse cx="${x + d * 8}" cy="125" rx="10" ry="13" ${f}/>`,
    `<path d="M${x} 118Q${x + d * 14} 112 ${x + d * 30} 86Q${x + d * 24} 124 ${x + d * 2} 140Z" ${f}/>`,
    `<ellipse cx="${x + d * 16}" cy="125" rx="14" ry="20" ${f}/>`,
    `<ellipse cx="${x + d * 4}" cy="125" rx="5" ry="8" ${f}/>`,
    `<ellipse cx="${x + d * 7}" cy="140" rx="8" ry="26" ${f}/>`,
    `<g ${f}><circle cx="${x + d * 6}" cy="115" r="8"/><circle cx="${x + d * 11}" cy="127" r="8"/><circle cx="${x + d * 6}" cy="139" r="8"/></g>`][t];
}
const sourcils = t => {
  const l = [`<path d="M62 90Q76 80 90 88M110 88Q124 80 138 90" fill="none" stroke="${BROW}" stroke-width="3" stroke-linecap="round"/>`,
    `<path d="M62 90Q76 80 90 88M110 88Q124 80 138 90" fill="none" stroke="${BROW}" stroke-width="9" stroke-linecap="round"/>`,
    `<path d="M62 90L90 80L90 93ZM138 90L110 80L110 93Z" fill="${BROW}" stroke="${BROW}" stroke-width="2" stroke-linejoin="round"/>`,
    `<path d="M62 80L90 92M138 80L110 92" fill="none" stroke="${BROW}" stroke-width="7" stroke-linecap="round"/>`,
    `<path d="M62 86Q76 66 90 80M110 80Q124 66 138 86" fill="none" stroke="${BROW}" stroke-width="4.5" stroke-linecap="round"/>`, ""];
  return l[t];
};
const yeux = c => [76, 124].map(x => `<ellipse cx="${x}" cy="108" rx="12" ry="9" fill="#fff" ${st('stroke-width="3"')}/><circle cx="${x}" cy="108" r="8" fill="${EYE[c]}" stroke="#1F2A44" stroke-width="1.2"/><circle cx="${x}" cy="108" r="3.4" fill="#111"/><circle cx="${x + 2}" cy="106" r="1.6" fill="#fff"/>`).join("");
const nez = t => {
  const f = `fill="rgba(31,42,68,.14)" ${st('stroke-width="3"')}`;
  return [`<ellipse cx="100" cy="134" rx="8" ry="6" ${f}/>`, `<path d="M95 100L92 144Q100 152 108 144L105 100Z" ${f}/>`, `<circle cx="100" cy="132" r="11" ${f}/>`,
    `<path d="M100 108L88 142Q100 148 112 142Z" ${f}/>`, `<path d="M94 112Q100 140 80 144Q100 154 120 144Q100 140 106 112Z" ${f}/>`,
    `<path d="M98 104Q116 124 104 142Q100 148 92 142Q104 126 98 104Z" ${f}/>`][t];
};
const bouche = t => [
  `<path d="M80 160Q100 182 120 160" fill="none" ${st('stroke-width="4.5"')}/>`,
  `<path d="M78 166Q90 152 100 160Q110 152 122 166Q100 170 78 166Z" fill="#e0555f" ${st('stroke-width="3"')}/><path d="M78 166Q100 194 122 166Q100 172 78 166Z" fill="#ef6f78" ${st('stroke-width="3"')}/>`,
  `<path d="M82 166H118" fill="none" ${st('stroke-width="4.5"')}/>`,
  `<path d="M80 160Q100 196 120 160Z" fill="#7f1d1d" ${st('stroke-width="3"')}/><ellipse cx="100" cy="178" rx="8" ry="5" fill="#f87171"/>`,
  `<ellipse cx="100" cy="168" rx="9" ry="7" fill="#e0555f" ${st('stroke-width="3"')}/>`,
  `<path d="M78 160Q100 188 122 160Z" fill="#fff" ${st('stroke-width="3"')}/><path d="M100 163V177M89 162V174M111 162V174" stroke="${INK}" stroke-width="2" fill="none"/>`][t];
const moustache = t => [``,
  `<path d="M82 153Q100 143 118 153" fill="none" stroke="${MOUS}" stroke-width="4" stroke-linecap="round"/>`,
  `<path d="M76 157Q88 141 100 150Q112 141 124 157Q112 152 100 158Q88 152 76 157Z" fill="${MOUS}" stroke="${MOUS}" stroke-width="2" stroke-linejoin="round"/>`,
  `<path d="M100 150Q86 146 78 154Q70 161 66 149M100 150Q114 146 122 154Q130 161 134 149" fill="none" stroke="${MOUS}" stroke-width="5.5" stroke-linecap="round"/>`,
  `<rect x="88" y="146" width="24" height="11" rx="3" fill="${MOUS}"/>`,
  `<path d="M84 143Q82 190 88 197M116 143Q118 190 112 197M84 149Q100 158 116 149" fill="none" stroke="${MOUS}" stroke-width="7" stroke-linecap="round"/>`][t];

/** Le visage complet à partir de 8 numéros. */
export function visage(s, cls = "") {
  const [ca, ch, so, ye, ne, or, bo, mo] = s, skin = SKIN[ca];
  return `<svg class="po-svg ${cls}" viewBox="0 0 200 240" role="img" aria-label="Portrait : ${OPT.map((o, i) => CAT[i][0].toLowerCase() + " " + o[s[i]]).join(", ")}">
  ${cheveuxDerriere(ch)}${oreille(or, -1, skin)}${oreille(or, 1, skin)}
  <path d="M46 242Q58 198 100 192Q142 198 154 242Z" fill="#cbd5e1" ${st()}/><rect x="84" y="172" width="32" height="30" fill="${skin}" ${st()}/>
  <ellipse cx="100" cy="120" rx="58" ry="70" fill="${skin}" ${st('stroke-width="4"')}/>
  ${yeux(ye)}${sourcils(so)}${nez(ne)}${moustache(mo)}${bouche(bo)}${cheveuxDevant(ch)}</svg>`;
}

const portrait = {
  id: "portrait", nom: "Portrait robot", resume: "Mémorise un visage, puis reconstruis-le trait pour trait.", mode: "versus", manches: 5,
  conseil: "🤫 Ne décris pas le visage à voix haute pendant les 5 secondes et cache ton écran en présentiel. Après la manche, on compare et on rigole !",
  css: "css/jeux/portrait.css", D: {},
  aide: `<li>5 manches. Un <b>visage tiré au hasard</b> s'affiche <b>5 secondes</b> pour tout le monde : mémorise-le !</li>
<li>Il disparaît : à toi de le <b>reconstruire</b> en 45 secondes. Choisis un élément en bas (carnation, chevelure, sourcils, yeux, nez, oreilles, bouche, moustache) puis change-le avec les <b>flèches</b> gauche et droite.</li>
<li>Chaque élément exact rapporte <b>1 point</b> (8 au maximum). Celui qui s'approche le plus du modèle gagne la manche et marque <b>+3 points</b> de bonus (en cas d'égalité, chacun les reçoit).</li>
<li>Appuie sur <b>Valider</b> quand tu as fini. Au clavier : flèches gauche/droite pour changer, haut/bas pour changer d'élément.</li>
<li>Le plus haut score gagne la partie (1 point pour la série).</li>`,

  preparer() { const s = new Set(); while (s.size < 5) s.add(hasard()); return [...s]; },
  duree() { return MEMO; },
  nouvelleManche(S) {
    S.u = { etape: "memo" };
    Object.values(S.joueurs).forEach(j => { if (j.joue) { j.rep = ""; j.ok = false; } });
    E.fin = Date.now() + MEMO * 1000;
  },
  tic(S, t) {
    if (S.fini || !S.u || S.u.etape !== "memo" || t <= E.fin) return false;
    S.u.etape = "build"; E.fin = t + BUILD * 1000;
    Object.values(S.joueurs).forEach(j => { if (j.joue) { j.rep = ""; j.ok = false; } });
    return true;
  },
  action(S, j, m) {
    if (!S.u || S.u.etape !== "build" || S.fini || j.ok || (m.action !== "set" && m.action !== "valider")) return false;
    if (!decode(m.r)) return false;
    j.rep = m.r; if (m.action === "valider") j.ok = true; return true;
  },
  reveler(S) {
    const cible = S.ids[S.i], c = decode(cible);
    const lignes = Object.entries(S.joueurs).filter(([, j]) => j.joue).map(([id, j]) => {
      const r = decode(j.rep) ? j.rep : "00000000", d = decode(r), bons = d.map((v, i) => v === c[i]);
      return { id, c: j.c, nom: j.nom, r, bons, n: bons.filter(Boolean).length };
    });
    const best = Math.max(...lignes.map(l => l.n));
    lignes.forEach(l => { l.bonus = best > 0 && l.n === best ? 3 : 0; l.pts = l.n + l.bonus; S.joueurs[l.id].score += l.pts; });
    lignes.sort((a, b) => b.n - a.n);
    S.revele = { cible, lignes };
  },
  suivante(S) { if (S.i + 1 < S.ids.length) { S.i++; return "manche"; } return "fin"; },

  vueQuestion({ S, j, reste }) {
    const u = S.u, total = S.ids.length, moi = E.moi.id;
    const cle = S.serie.n + "-" + S.i; if (loc.cle !== cle) { loc.cle = cle; loc.cur = [0, 0, 0, 0, 0, 0, 0, 0]; loc.cat = 0; }
    const haut = `<div class="haut"><span>Portrait ${S.i + 1} sur ${total}</span><span>${j.score} point(s)</span></div>${chrono(reste)}`;
    if (u.etape === "memo") return `${haut}<h2 class="po-titre">Mémorise ce visage !</h2><div class="po-cadre po-grand">${visage(decode(S.ids[S.i]))}</div>
      <p class="po-info">Tu devras le reconstruire de mémoire.</p>`;
    const k = loc.cat, n = NB[k], v = loc.cur[k], prets = Object.values(S.joueurs).filter(p => p.joue && p.la && p.ok).length, att = Object.values(S.joueurs).filter(p => p.joue && p.la).length;
    const chips = CAT.map(([nm, ic], i) => `<button class="po-chip${i === k ? " sel" : ""}" data-cat="${i}" data-son="clic" aria-pressed="${i === k}" ${j.ok ? "disabled" : ""}><span>${ic}</span>${nm}</button>`).join("");
    return `${haut}
    <div class="po-zone">
      <button class="po-fleche" data-d="-1" data-son="clic" aria-label="Précédent" ${j.ok ? "disabled" : ""}>◀</button>
      <div class="po-cadre" id="po-cadre">${visage(loc.cur)}</div>
      <button class="po-fleche" data-d="1" data-son="clic" aria-label="Suivant" ${j.ok ? "disabled" : ""}>▶</button>
    </div>
    <p class="po-choix"><b>${CAT[k][0]}</b> : ${OPT[k][v]} <small>(${v + 1}/${n})</small></p>
    <div class="po-chips">${chips}</div>
    ${j.ok ? `<p class="fluo po-info">Portrait validé ! On attend les autres (${prets} sur ${att}).</p>` : `<button class="fort" id="po-ok" data-son="valide">Valider mon portrait</button><p class="po-info">${prets} sur ${att} ont validé</p>`}`;
  },
  vueReveal({ S, reste, hote }) {
    const r = S.revele, total = S.ids.length, c = decode(r.cible), moi = E.moi.id;
    const rows = r.lignes.map((l, i) => `<div class="po-res${l.bonus ? " best" : ""}" style="--i:${i};--c:${["#4b86e8", "#f08c00", "#2f9e44", "#e64980", "#7048e8"][0]}">
      <div class="po-mini">${visage(decode(l.r))}</div>
      <div class="po-qui"><b>${pion(l.c)}${echap(l.nom)}${l.id === moi ? " (toi)" : ""}</b>
        <span class="po-marques">${l.bons.map((b, k) => `<i class="${b ? "ok" : "ko"}" title="${CAT[k][0]}">${CAT[k][1]}</i>`).join("")}</span></div>
      <div class="po-pts"><b>${l.n}/8</b><small>${l.bonus ? "+3 bonus" : ""}</small></div></div>`).join("");
    return `<h1>Le vrai visage</h1><div class="po-cadre po-grand po-revele">${visage(c)}</div>
    <p class="po-info">${OPT.map((o, i) => `${CAT[i][0]} : ${o[c[i]]}`).join(" · ")}</p>
    ${rows}
    <p class="po-info">1 point par élément exact, +3 au plus proche.</p>
    ${hote ? `<button class="fort" id="suite">${S.i + 1 < total ? "Portrait suivant" : "Voir le classement"}</button>` : ""}
    <p>Suite automatique dans ${rebours(reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    const cl = tous.filter(([, p]) => p.joue), haut = Math.max(...cl.map(([, p]) => p.score)), bas = Math.min(...cl.map(([, p]) => p.score));
    return `<h1>${S.abandon ? "Partie interrompue" : "Galerie de portraits"}</h1>
    ${cl.map(([id, p]) => `<div class="ligne" style="border-color:${"currentColor"}"><span>${p.score === haut && haut !== bas && !S.abandon ? '<span class="couronne" aria-hidden="true">♛</span> ' : ""}${nom(id, p)}</span><span>${p.score} point(s)</span></div>`).join("")}
    ${S.abandon ? "" : haut === bas ? "<p class='fluo'>Égalité parfaite : personne ne marque le point de la série.</p>" : "<p>Le point de la série va au plus haut score.</p>"}`;
  },
  effets(S) {
    const cl = Object.entries(S.joueurs).filter(([, p]) => p.joue), sc = cl.map(([, p]) => p.score), haut = Math.max(...sc), bas = Math.min(...sc);
    if (haut === bas) return [];
    const de = v => cl.filter(([, p]) => p.score === v).map(([id]) => id);
    return [{ type: "recompense", titre: "Œil de Lynx", texte: "tu peux demander à quelqu'un de décrire un visage de mémoire : si tu le reconnais, il paie un gage imaginaire", ids: de(haut) },
            { type: "gage", titre: "Portrait Cubiste", texte: "chaque fois que tu parles, touche-toi le nez, jusqu'à la fin de la prochaine partie", ids: de(bas) }];
  },

  lier() {
    const S = E.S, app = $("app"), j = S && S.joueurs[E.moi.id];
    app.querySelectorAll("[data-cat]").forEach(b => { b.onclick = () => { loc.cat = Number(b.dataset.cat); E.rendre(); }; });
    app.querySelectorAll("[data-d]").forEach(b => {
      b.onclick = () => {
        if (!S || S.pause || S.attente) return;
        const k = loc.cat, d = Number(b.dataset.d); loc.cur[k] = (loc.cur[k] + d + NB[k]) % NB[k]; loc.pop = true;
        signe({ action: "set", r: loc.cur.join("") }); E.rendre();
      };
    });
    const ok = $("po-ok"); if (ok) ok.onclick = () => { ok.disabled = true; signe({ action: "valider", r: loc.cur.join("") }); };
    const cadre = $("po-cadre");
    if (cadre && loc.pop && cadre.animate) { loc.pop = false; cadre.animate([{ transform: "scale(.94)" }, { transform: "scale(1.03)", offset: .6 }, { transform: "none" }], { duration: 180, easing: "ease-out" }); }
  },
  /** Clavier : ← → changent l'option, ↑ ↓ changent d'élément. */
  surTouche(e) {
    const S = E.S; if (!S || S.phase !== "question" || !S.u || S.u.etape !== "build" || S.pause || S.attente || S.joueurs[E.moi.id].ok) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); const b = document.querySelector(`[data-d="${e.key === "ArrowLeft" ? -1 : 1}"]`); if (b) b.click(); }
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); loc.cat = (loc.cat + (e.key === "ArrowUp" ? -1 : 1) + CAT.length) % CAT.length; E.rendre(); }
  },
  /** Le visage se retourne au passage mémoire → reconstruction, et à la révélation. */
  surRendu(S) {
    if (S.jeu !== "portrait") { loc.anim = ""; return; }
    const cle = S.phase + (S.u ? S.u.etape : "") + S.serie.n + "-" + S.i;
    if (loc.anim === cle) return; loc.anim = cle;
    const el = document.querySelector(".po-cadre"); if (!el || !el.animate || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    el.animate([{ transform: "rotateY(90deg) scale(.8)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 380, easing: "ease-out" });
  },
  sonReveal(S, moi) { const l = S.revele.lignes.find(x => x.id === moi.id); return l && l.bonus ? "gagne" : "rate"; },
  sonFin(S, moi) {
    const cl = Object.values(S.joueurs).filter(p => p.joue), me = S.joueurs[moi.id];
    const haut = Math.max(...cl.map(p => p.score)), bas = Math.min(...cl.map(p => p.score));
    if (S.abandon) return { son: "triste" };
    if (haut === bas) return { son: "gagne" };
    if (me.score === haut) return { son: "fanfare", pluie: ["★", "♛", "👁️", "👃"] };
    return { son: me.score === bas ? "triste" : "gagne" };
  }
};

export default portrait;
