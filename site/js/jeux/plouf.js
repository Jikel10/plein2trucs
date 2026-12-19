// Plouf plouf (versus) : une grille 7×7 d'images est montrée 5 s, puis retournée. Un mot s'affiche : où était-ce ? 5 manches.
// Données : data/plouf.json { items: [{ n: "nom affiché", f: "fichier.png" }] }  ·  images dans img/plouf/
import { E } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $, echap, melange } from "../core/outils.js";
import { ligne, chrono, rebours, pion, nom } from "../core/joueurs.js";

const MEMO = 5, CHOIX = 10, N = 49, CHARGE = 15;
const loc = { cle: "", sel: -1, anim: "", prom: null, n: 0, pret: false };
/** Charge et décode les 49 images (une seule fois) ; met à jour la barre de progression sans redessiner l'écran. */
function precharger() {
  const items = plouf.D.items;
  if (loc.prom || !items.length) return loc.prom;
  loc.n = 0;
  loc.prom = Promise.all(items.map(i => { const im = new Image(); im.src = img(i.f); loc.cache = (loc.cache || []).concat(im); return (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { loc.n++; const b = document.getElementById("pl-prog"), t = document.getElementById("pl-prog-t"); if (b) b.value = loc.n; if (t) t.textContent = loc.n; }); }));
  return loc.prom;
}
const actifs = S => Object.entries(S.joueurs).filter(([, j]) => j.joue && j.la && !j.parti);
const img = f => `img/plouf/${f}`;

const plouf = {
  id: "plouf", nom: "Plouf plouf", resume: "Mémorise la grille, puis retrouve où se cachait chaque image.", mode: "versus", manches: 5,
  donnees: "data/plouf.json", css: "css/jeux/plouf.css", D: { items: [] },
  conseil: "🤫 Ne dis pas où tu penses que se trouve l'image : ça aiderait les autres. En présentiel, cache ton écran jusqu'à la révélation.",
  aide: `<li>5 manches. Une grille de <b>49 images</b> s'affiche <b>5 secondes</b> : mémorise-la !</li>
<li>Tout se retourne, et un <b>mot</b> apparaît. Tu as <b>10 secondes</b> pour toucher la case où se trouvait cette image, puis appuie sur <b>Valider</b>.</li>
<li>Bonne case : <b>2 points</b>, plus <b>1 point bonus</b> pour le plus rapide à valider. Mauvaise case : 0.</li>
<li>À la fin de la manche, tout se retourne : <b>vert</b> pour la bonne case, <b>rouge</b> pour les mauvaises. Chaque joueur voit où les autres ont cliqué grâce à leur petite forme.</li>
<li>Les images sont chargées avant le début (un petit chargement au départ), pour que les 5 secondes soient justes pour tout le monde.</li>
<li>Les images changent de place à chaque manche. Le plus haut score gagne la partie (1 point pour la série).</li>`,

  preparer() { return melange(N).slice(0, 5); },      // l'image à retrouver, pour chaque manche
  duree() { return MEMO; },
  nouvelleManche(S) {
    const premiere = S.i === 0;                         // 1re manche : on attend que chacun ait chargé les 49 images
    S.u = { cell: melange(N), etape: premiere ? "charge" : "memo", t: {}, pret: {} };  // cell[k] = numéro de l'image dans la case k
    Object.values(S.joueurs).forEach(j => { if (j.joue) { j.rep = ""; j.ok = false; } });
    E.fin = Date.now() + (premiere ? CHARGE : MEMO) * 1000;
  },
  tic(S, t) {
    if (S.fini || !S.u) return false;
    if (S.u.etape === "charge") {
      if (t <= E.fin && !actifs(S).every(([id]) => S.u.pret[id])) return false;
      S.u.etape = "memo"; E.fin = t + MEMO * 1000; return true;
    }
    if (S.u.etape === "memo") {
      if (t <= E.fin) return false;
      S.u.etape = "choix"; E.fin = t + CHOIX * 1000;
      Object.values(S.joueurs).forEach(j => { if (j.joue) { j.rep = ""; j.ok = false; } });
      return true;
    }
    const att = actifs(S);
    if (att.length && att.every(([, j]) => j.ok)) { S.fini = true; return true; }
    return false;
  },
  action(S, j, m) {
    if (m.action === "pret") { if (!S.u || S.u.etape !== "charge" || S.u.pret[m.id]) return false; S.u.pret[m.id] = 1; return true; }
    if (!S.u || S.u.etape !== "choix" || S.fini || j.ok) return false;
    const k = Number(m.k); if (!(k >= 0 && k < N)) return false;
    if (m.action === "choix") { j.rep = String(k); return true; }
    if (m.action === "valider") { j.rep = String(k); j.ok = true; S.u.t[m.id] = Date.now(); return true; }
    return false;
  },
  reveler(S) {
    const cible = S.ids[S.i], idx = S.u.cell.indexOf(cible), picks = {}, bons = [];
    for (const [id, j] of Object.entries(S.joueurs)) {
      if (!j.joue) continue;
      const k = j.rep === "" || j.rep == null ? -1 : Number(j.rep);
      picks[id] = k; if (k === idx) bons.push(id);
    }
    const rapide = bons.filter(id => S.u.t[id]).sort((a, b) => S.u.t[a] - S.u.t[b])[0] || null;
    const pts = {};
    for (const id of Object.keys(picks)) { pts[id] = (bons.includes(id) ? 2 : 0) + (id === rapide ? 1 : 0); S.joueurs[id].score += pts[id]; }
    S.revele = { cible, idx, cell: S.u.cell, picks, pts, rapide };
  },
  suivante(S) { if (S.i + 1 < S.ids.length) { S.i++; return "manche"; } return "fin"; },

  grille(S, mode, extra = {}) {
    const D = plouf.D.items, cell = S.u ? S.u.cell : extra.cell, moi = E.moi.id;
    return `<div class="pl-grille" id="pl-g">${cell.map((it, k) => {
      const face = mode !== "dos";
      let cls = "pl-c " + (face ? "face" : "dos"), dedans = "", aria = `Case ${k + 1}`;
      if (face) dedans += `<img src="${img(D[it].f)}" alt="${echap(D[it].n)}" draggable="false">`;
      if (mode === "reveal") {
        const r = extra.r, qui = Object.entries(r.picks).filter(([, p]) => p === k);
        if (k === r.idx) { cls += " bon"; dedans += `<span class="voile"></span>`; }
        else if (qui.length) { cls += " mauvais"; dedans += `<span class="voile"></span>`; }
        if (qui.length) dedans += `<span class="pions">${qui.map(([id]) => pion(S.joueurs[id].c)).join("")}</span>`;
      } else if (mode === "dos" && loc.sel === k) { cls += " moi"; dedans += `<span class="moi-pion">${pion(S.joueurs[moi].c)}</span>`; }
      return `<button class="${cls}" data-k="${k}" aria-label="${aria}">${dedans}</button>`;
    }).join("")}</div>`;
  },
  vueQuestion({ S, j, reste }) {
    const u = S.u, moi = E.moi.id, haut = `<div class="haut"><span>Manche ${S.i + 1} sur ${S.ids.length}</span><span>${j.score} point(s)</span></div>${chrono(reste)}`;
    const cle = S.serie.n + "-" + S.i;
    if (loc.cle !== cle) { loc.cle = cle; loc.sel = -1; }
    if (u.etape === "charge") return `${haut}<div class="carte pl-cible"><p>On prépare la grille...</p><h2>Chargement des images</h2><progress id="pl-prog" max="${N}" value="${loc.n}"></progress><p><span id="pl-prog-t">${loc.n}</span> / ${N}${u.pret[moi] ? " · prêt, on attend les autres" : ""}</p></div>`;
    if (u.etape === "memo") return `${haut}<div class="pl-memo"><h2>Mémorise la grille !</h2></div>${plouf.grille(S, "face")}`;
    const it = plouf.D.items[S.ids[S.i]], att = actifs(S), prets = att.filter(([, p]) => p.ok).length;
    const carte = `<div class="carte pl-cible"><p>Où était…</p><h2>${echap(it.n)}</h2></div>`;
    const bas = j.ok ? `<p class="fluo">Validé ! On attend les autres (${prets} sur ${att.length}).</p>`
      : `<button class="fort" id="pl-ok" data-son="valide" ${loc.sel < 0 ? "disabled" : ""}>Valider</button><p style="text-align:center;margin:0">${prets} sur ${att.length} ont validé</p>`;
    return `${haut}${carte}${plouf.grille(S, "dos")}${bas}`;
  },
  vueReveal({ S, reste, hote }) {
    const r = S.revele, it = plouf.D.items[r.cible], total = S.ids.length, moi = E.moi.id;
    const lignes = Object.entries(r.picks).map(([id, k]) => {
      const j = S.joueurs[id], p = r.pts[id], txt = k < 0 ? "pas de réponse" : p ? `+${p}${id === r.rapide ? " (rapide !)" : ""}` : "raté";
      return ligne(pion(j.c) + echap(j.nom) + (id === moi ? " (toi)" : ""), txt, "", j.c);
    }).join("");
    return `<div class="carte pl-cible"><p>C'était…</p><h2>${echap(it.n)}</h2></div>
    ${plouf.grille(S, "reveal", { r, cell: r.cell })}
    ${lignes}
    ${hote ? `<button class="fort" id="suite">${S.i + 1 < total ? "Manche suivante" : "Voir le classement"}</button>` : ""}
    <p>Suite automatique dans ${rebours(reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    const cl = tous.filter(([, p]) => p.joue), haut = Math.max(...cl.map(([, p]) => p.score)), bas = Math.min(...cl.map(([, p]) => p.score));
    return `<h1>${S.abandon ? "Partie interrompue" : "Mémoire d'éléphant ?"}</h1>
    ${cl.map(([id, p]) => ligne((p.score === haut && haut !== bas && !S.abandon ? '<span class="couronne" aria-hidden="true">♛</span> ' : "") + nom(id, p), `${p.score} point(s)`, "", p.c)).join("")}
    ${S.abandon ? "" : haut === bas ? "<p class='fluo'>Égalité parfaite : personne ne marque le point de la série.</p>" : "<p>Le point de la série va au plus haut score.</p>"}`;
  },
  effets(S) {
    const cl = Object.entries(S.joueurs).filter(([, p]) => p.joue), sc = cl.map(([, p]) => p.score), haut = Math.max(...sc), bas = Math.min(...sc);
    if (haut === bas) return [];
    const de = v => cl.filter(([, p]) => p.score === v).map(([id]) => id);
    return [{ type: "recompense", titre: "Mémoire d'éléphant", texte: "tu désignes un objet de la pièce : les autres ferment les yeux et le décrivent de mémoire", ids: de(haut) },
            { type: "gage", titre: "Poisson rouge", texte: "tu dois répéter « plouf plouf » après chaque phrase des autres pendant la prochaine partie", ids: de(bas) }];
  },

  lier(c) {
    const S = c.S;
    const u = S.u, moi = E.moi.id;
    if (S.phase === "question" && u && u.etape === "charge" && !u.pret[moi] && !loc.pret) {
      loc.pret = true; const p = precharger();
      if (p) p.then(() => { loc.pret = false; signe({ action: "pret" }); });
    }
    const g = $("pl-g"); if (!g) return;
    const q = S.phase === "question" && S.u && S.u.etape === "choix" && !E.S.pause && !c.j.ok;
    if (q) g.querySelectorAll("[data-k]").forEach(b => {
      b.onclick = () => { const k = Number(b.dataset.k); loc.sel = k; signe({ action: "choix", k }); E.rendre(); };
    });
    const ok = $("pl-ok");
    if (ok) ok.onclick = () => { if (loc.sel < 0) return; const k = loc.sel; ok.disabled = true; signe({ action: "valider", k }); };
  },
  surRendu(S) {
    if (S.jeu === "plouf" && S.phase !== "question") precharger();   // dès le salon : les images arrivent avant le début
    const g = $("pl-g"); if (!g || !g.animate) return;
    const cle = S.phase + (S.u ? S.u.etape : "") + S.serie.n + "-" + S.i;
    if (loc.anim === cle) return; loc.anim = cle;
    g.querySelectorAll(".pl-c").forEach((b, k) => b.animate([{ transform: "rotateY(90deg) scale(.8)" }, { transform: "none" }], { duration: 380, delay: (k % 7 + Math.floor(k / 7)) * 25, easing: "ease-out", fill: "backwards" }));
  },
  sonReveal(S, moi) { return (S.revele.pts[moi.id] || 0) > 0 ? "gagne" : "rate"; },
  sonFin(S, moi) {
    const cl = Object.values(S.joueurs).filter(p => p.joue), me = S.joueurs[moi.id];
    const haut = Math.max(...cl.map(p => p.score)), bas = Math.min(...cl.map(p => p.score));
    if (S.abandon) return { son: "triste" };
    if (haut === bas) return { son: "gagne" };
    if (me.score === haut) return { son: "fanfare", pluie: ["★", "♛", "●", "▲"] };
    return { son: me.score === bas ? "triste" : "gagne" };
  }
};

export default plouf;
