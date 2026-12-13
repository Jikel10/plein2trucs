// Rond-point panique : dessin (canvas carré, style cahier). Les voitures glissent en douceur vers leur position cible (pas de saccades).
import { NS, FILE, entree, sortie, danger, bientot } from "./rondpoint-moteur.js";

const ENCRE = "#1f2a44", COULEURS = ["#f87171", "#60a5fa", "#fbbf24", "#a78bfa", "#34d399", "#fb923c"];
const RAD = Math.PI / 180;
const phi = k => (-90 - 30 * k) * RAD;                         // angle (canvas) de la case k : 0 = Nord, puis Ouest, Sud, Est
const R = .17, LARG = .1, L = .035;                           // rayon de l'anneau, largeur de l'anneau, décalage des deux voies d'un bras
const pt = (ph, r, lat) => [.5 + r * Math.cos(ph) - lat * Math.sin(ph), .5 + r * Math.sin(ph) + lat * Math.cos(ph)];
const ecart = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };

/** Position et cap voulus d'une voiture, en fractions de la taille du canvas. */
function cible(c, j) {
  if (c.s < 0) { const ph = phi(entree(c.a)); return [...pt(ph, R + LARG / 2 + .05 + j * .055, -L), ph + Math.PI]; }          // file d'attente, vers le centre
  if (c.o === 2) { const ph = phi(sortie(c.d)) - 30 * RAD; return [...pt(ph, .56, 0), ph]; }                                // sort par le bras
  const ph = phi(c.s); return [...pt(ph, R, 0), ph - Math.PI / 2];                                                          // tourne
}

function voiture(g, x, y, h, c, px, ms) {
  g.save(); g.translate(x * px, y * px); g.rotate(h);
  const l = .05 * px, w = .03 * px, urgence = c.t === "p";
  g.fillStyle = urgence ? "#fff" : COULEURS[c.k % 6]; g.strokeStyle = ENCRE; g.lineWidth = 2;
  g.beginPath(); g.roundRect(-l / 2, -w / 2, l, w, w * .35); g.fill(); g.stroke();
  g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(l * .1, -w * .34, l * .22, w * .68);        // pare-brise
  if (urgence) { g.fillStyle = Math.floor(ms / 160) % 2 ? "#dc2626" : "#2563eb"; g.fillRect(-l * .18, -w * .5, l * .2, w); }
  g.restore();
}

export function dessiner(g, px, cx, ms, dt, memo, joueurs, moi) {
  const u = px, rond = (x, y, r) => { g.beginPath(); g.arc(x * u, y * u, r * u, 0, 7); };
  g.clearRect(0, 0, px, px);
  // herbe et fleurs (fixes)
  g.fillStyle = "#cfe8b5"; g.fillRect(0, 0, px, px);
  if (!memo.fleurs) { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; memo.fleurs = Array.from({ length: 28 }, () => [r(), r(), Math.floor(r() * 3)]); }
  for (const [x, y, k] of memo.fleurs) { g.fillStyle = ["#fde68a", "#fbcfe8", "#fff"][k]; rond(x, y, .008); g.fill(); }
  // routes : contour d'encre puis route
  const route = (lw, col) => {
    g.strokeStyle = col; g.lineCap = "butt";
    g.lineWidth = lw; rond(.5, .5, R); g.stroke();
    for (let a = 0; a < 4; a++) { const ph = phi(entree(a)), p = pt(ph, R, 0), q = pt(ph, .75, 0); g.beginPath(); g.moveTo(p[0] * u, p[1] * u); g.lineTo(q[0] * u, q[1] * u); g.lineWidth = lw === LARG * u + 5 ? .1 * u + 5 : .1 * u; g.stroke(); }
    g.lineWidth = lw;
  };
  route(LARG * u + 5, ENCRE); route(LARG * u, "#e3dcc8");
  g.strokeStyle = "#fff"; g.lineWidth = 2; g.setLineDash([u * .02, u * .02]); rond(.5, .5, R); g.stroke();
  for (let a = 0; a < 4; a++) { const ph = phi(entree(a)), p = pt(ph, R + LARG / 2 + .02, 0), q = pt(ph, .55, 0); g.beginPath(); g.moveTo(p[0] * u, p[1] * u); g.lineTo(q[0] * u, q[1] * u); g.stroke(); }
  g.setLineDash([]);
  // îlot central
  g.fillStyle = "#a7d58a"; g.strokeStyle = ENCRE; g.lineWidth = 3; rond(.5, .5, R - LARG / 2 - .005); g.fill(); g.stroke();
  g.font = `${u * .1}px serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#000"; g.fillText("🌳", u * .5, u * .5 + u * .005);
  // entrées : feu (vert / orange / rouge), propriétaire, blocages
  const ec = Math.sin(ms / 220);
  for (let a = 0; a < 4; a++) {
    const ph = phi(entree(a)), pf = pt(ph, R + LARG / 2 + .018, -L), danger_ = danger(cx, a), proche = bientot(cx, a);
    const etat = cx.bloc[a] > 0 ? "bloc" : danger_ ? "rouge" : proche ? "orange" : "vert";
    g.fillStyle = { vert: "#22c55e", orange: "#f59e0b", rouge: "#dc2626", bloc: "#6b7280" }[etat]; g.strokeStyle = ENCRE; g.lineWidth = 2;
    g.save(); g.translate(pf[0] * u, pf[1] * u); g.rotate(ph + Math.PI / 2); g.beginPath(); g.roundRect(-.03 * u, -.008 * u, .06 * u, .016 * u, 3); g.fill(); g.stroke(); g.restore();
    const po = pt(ph, .465, L + .03), j = joueurs[cx.prop[a]];
    if (j) { g.fillStyle = j.couleur; g.strokeStyle = ENCRE; g.lineWidth = 2; rond(po[0], po[1], .022 + (cx.prop[a] === moi ? .004 * (1 + ec) : 0)); g.fill(); g.stroke(); }
    if (cx.bloc[a] > 0) {
      const pp = pt(ph, .36, 0);
      g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(pp[0] * u - .05 * u, pp[1] * u - .05 * u, .1 * u, .1 * u);
      g.font = `${u * .07}px serif`; g.fillText(cx.bk[a] === "poule" ? "🐔" : "🚧", pp[0] * u, pp[1] * u + Math.abs(ec) * 3);
    }
  }
  // voitures : on les rapproche doucement de leur position cible
  const vus = new Set(), k = 1 - Math.exp(-dt * 9), toutes = [];
  cx.q.forEach(f => f.forEach((c, j) => toutes.push([c, j]))); cx.ring.forEach(c => toutes.push([c, 0]));
  for (const [c, j] of toutes) {
    const [x, y, h] = cible(c, j); vus.add(c.i);
    let d = memo.voit.get(c.i);
    if (!d) { const dep = c.s < 0 ? pt(phi(entree(c.a)), .62, -L) : [x, y]; d = { x: dep[0], y: dep[1], h: c.s < 0 ? h : h }; memo.voit.set(c.i, d); }
    d.x += (x - d.x) * k; d.y += (y - d.y) * k; d.h += ecart(d.h, h) * k;
    voiture(g, d.x, d.y, d.h, c, u, ms);
  }
  for (const i of memo.voit.keys()) if (!vus.has(i)) memo.voit.delete(i);
  // carambolage : explosion éphémère
  if (memo.boum && ms - memo.boum.t < 900) {
    const p = pt(phi(entree(memo.boum.a)), R, 0), f = (ms - memo.boum.t) / 900;
    g.globalAlpha = 1 - f * f; g.font = `${u * (.1 + .12 * f)}px serif`; g.fillText("💥", p[0] * u, p[1] * u); g.globalAlpha = 1;
  }
}
