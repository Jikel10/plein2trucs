// Le carrefour infernal : dessin de la scène (canvas), au trait d'encre sur papier de cahier.
// La scène fait 100 x 100 unités ; le centre du carrefour est en (50, 50).
import { COULEURS } from "../core/joueurs.js";
import { CARTES, MAXP } from "./carrefour-moteur.js";

const ENCRE = "#1F2A44", PAPIER = "#FBFAF4", LIGNE = "#D5E2F2", ROUTE = "#E8ECF4";
const C = 50, VOIE = 5.5, CELL = 9.8, D0 = 20.5, LONG = 8.4, LARG = 4.6;
const COUL_VOITURES = ["#F4C7A1", "#BFD7F5", "#C9E7C1", "#EBD3F0", "#E3DDCB", "#F7D9D9"];
const dist = p => D0 + CELL * p;

/** Position d'un point à la distance d du centre sur le bras a, décalé de l vers la voie d'en face. Renvoie [x, y, angle du cap]. */
function pos(a, d, l = 0) {
  if (a === 0) return [C - VOIE + l, C - d, 90];
  if (a === 1) return [C + d, C - VOIE + l, 180];
  if (a === 2) return [C + VOIE - l, C + d, 270];
  return [C - d, C + VOIE - l, 0];
}
const BOITES = [[35.2, 30.2], [69.8, 35.2], [64.8, 69.8], [30.2, 64.8]];  // feux, à droite de la ligne d'arrêt de chaque bras

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
const trait = (g, fill, ep = 0.4) => { if (fill) { g.fillStyle = fill; g.fill(); } g.lineWidth = ep; g.strokeStyle = ENCRE; g.stroke(); };
const rect = (g, x, y, w, h, fill, r = 0.6) => { rr(g, x, y, w, h, r); trait(g, fill); };
const rond = (g, x, y, r, fill, ep = 0.35) => { g.beginPath(); g.arc(x, y, r, 0, 7); trait(g, fill, ep); };

/* ---------- Décors des quatre coins, propres à chaque carte ---------- */
const arbre = (g, x, y, r = 3) => { rond(g, x, y, r, "#BFE3B0"); g.beginPath(); g.arc(x - r * .3, y - r * .2, r * .45, 0.5, 3.6); g.lineWidth = 0.25; g.stroke(); };
const cone = (g, x, y) => { g.beginPath(); g.moveTo(x - 1.3, y + 1.3); g.lineTo(x, y - 1.6); g.lineTo(x + 1.3, y + 1.3); g.closePath(); trait(g, "#FF9A3C", 0.3); rect(g, x - 1.1, y + .6, 2.2, .7, "#fff", .2); };
const flamme = (g, x, y, s = 1) => { g.beginPath(); g.moveTo(x - 1.6 * s, y); g.quadraticCurveTo(x - 2 * s, y - 3 * s, x, y - 5.5 * s); g.quadraticCurveTo(x + .5 * s, y - 3 * s, x + 1.8 * s, y - 2 * s); g.quadraticCurveTo(x + 2.2 * s, y, x + 1.6 * s, y); g.closePath(); trait(g, "#FFB020", 0.3); g.beginPath(); g.arc(x, y - 1.2 * s, 1 * s, 0, 7); g.fillStyle = "#E5484D"; g.fill(); };
function etal(g, x, y, i) {
  rect(g, x, y + 2.5, 8, 4, "#fff");
  for (let k = 0; k < 4; k++) rect(g, x + k * 2, y, 2, 3, k % 2 ? "#fff" : i ? "#E5484D" : "#3B82F6", 0.2);
  [0, 1, 2].forEach(k => rond(g, x + 1.8 + k * 2.2, y + 4.4, .9, ["#E5484D", "#FFB020", "#7BC96F"][(k + i) % 3], 0.2));
}
function batiment(g, x, y, w, h, fill, lignes = 2, cols = 3) {
  rect(g, x, y, w, h, fill, 0.8);
  for (let l = 0; l < lignes; l++) for (let c = 0; c < cols; c++) rect(g, x + 1.6 + c * ((w - 2.4) / cols), y + 1.8 + l * 4.4, 2.2, 2.6, "#CFE0FF", 0.2);
}
function decor(g, id, S) {
  const coins = [[3, 3], [67, 3], [67, 67], [3, 67]];
  for (const [x, y] of coins) { rect(g, x, y, 30, 30, id === "enfer" ? "#F3DDD0" : id === "chantier" ? "#EDE3CF" : "#F1EEE4", 2); }
  if (id === "marche") {
    etal(g, 6, 8, 0); etal(g, 17, 8, 1); arbre(g, 27, 24); etal(g, 70, 20, 1); arbre(g, 72, 9); arbre(g, 90, 12);
    etal(g, 72, 71, 0); etal(g, 84, 71, 1); rond(g, 78, 88, 3, "#FFE266"); batiment(g, 6, 72, 22, 20, "#FFD6B0");
  } else if (id === "ecole") {
    batiment(g, 6, 5, 24, 14, "#F6D6A8", 1, 4); rect(g, 15, 14, 5, 5, "#8B5E34"); g.beginPath(); g.moveTo(24, 5); g.lineTo(24, 0.5); g.lineWidth = 0.35; g.stroke(); rect(g, 24, 0.8, 4, 2.4, "#E5484D", 0.2);
    for (let k = 0; k < 5; k++) rect(g, 8 + k * 4.2, 24, 3.6, 3.6, k % 2 ? "#fff" : "#BFD7F5", 0.2);   // marelle
    arbre(g, 80, 12); arbre(g, 90, 24); rond(g, 78, 22, 1, "#E5484D"); rond(g, 82, 25, 1, "#3B82F6");
    batiment(g, 70, 72, 22, 16, "#E3DDCB", 1, 4); arbre(g, 10, 80); arbre(g, 24, 90);
  } else if (id === "hopital") {
    batiment(g, 5, 6, 24, 20, "#fff", 2, 4); rect(g, 15, 1, 4, 5, "#E5484D", 0.3); rect(g, 14, 2.2, 6, 1.6, "#E5484D", 0.3);
    rond(g, 82, 18, 9, "#fff"); g.font = "700 9px sans-serif"; g.fillStyle = "#3B82F6"; g.textAlign = "center"; g.fillText("H", 82, 21.3);
    arbre(g, 10, 90); arbre(g, 24, 74); batiment(g, 70, 70, 24, 22, "#DCE8F7", 2, 4); arbre(g, 90, 94, 2.2);
  } else if (id === "chantier") {
    for (let k = 0; k < 6; k++) { rect(g, 5 + k * 4.6, 28, 4, 1.4, k % 2 ? "#fff" : "#FF9A3C", 0.2); }
    rect(g, 8, 8, 14, 12, "#D9C4A0"); g.beginPath(); g.moveTo(16, 8); g.lineTo(27, 3); g.lineTo(30, 14); g.lineWidth = 0.5; g.strokeStyle = ENCRE; g.stroke(); rond(g, 30, 14, 1, "#FFE266");
    cone(g, 75, 12); cone(g, 82, 18); cone(g, 88, 10); rect(g, 70, 24, 24, 3, "#fff");
    rect(g, 70, 74, 20, 14, "#D9C4A0"); cone(g, 8, 90); cone(g, 14, 84); batiment(g, 6, 72, 20, 14, "#E3DDCB", 1, 3);
  } else if (id === "enfer") {
    flamme(g, 10, 28, 1.3); flamme(g, 22, 29, 1); flamme(g, 74, 26, 1.2); flamme(g, 88, 28, 1.5); flamme(g, 12, 94, 1.4); flamme(g, 80, 92, 1.2);
    batiment(g, 7, 6, 20, 14, "#E8B8A8", 1, 3); batiment(g, 71, 6, 22, 14, "#E8B8A8", 1, 3); batiment(g, 70, 72, 22, 14, "#E8B8A8", 1, 3);
    g.lineWidth = 0.3; g.strokeStyle = "#B91C1C"; [[8, 40, 30, 36], [92, 60, 70, 64], [60, 8, 56, 30], [40, 94, 44, 70]].forEach(([a, b, c2, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo((a + c2) / 2 + 2, (b + d) / 2 - 2); g.lineTo(c2, d); g.stroke(); });
  }
}

/* ---------- Routes, passages piétons, feux ---------- */
function routes(g, ferme) {
  g.fillStyle = ROUTE; g.fillRect(39, 0, 22, 100); g.fillRect(0, 39, 100, 22);
  g.lineWidth = 0.5; g.strokeStyle = ENCRE;
  [[39, 0, 39, 39], [61, 0, 61, 39], [39, 61, 39, 100], [61, 61, 61, 100], [0, 39, 39, 39], [0, 61, 39, 61], [61, 39, 100, 39], [61, 61, 100, 61]].forEach(([a, b, c2, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.stroke(); });
  g.setLineDash([2.2, 2]); g.lineWidth = 0.45; g.strokeStyle = "#C9A400";
  [[50, 0, 50, 34], [50, 66, 50, 100], [0, 50, 34, 50], [66, 50, 100, 50]].forEach(([a, b, c2, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.stroke(); });
  g.setLineDash([]);
  for (let a = 0; a < 4; a++) {                                           // passage piéton + ligne d'arrêt
    for (let k = 0; k < 6; k++) {
      const [x, y, r] = pos(a, 12.8, -10 + k * 4);
      g.save(); g.translate(x, y); g.rotate(r * Math.PI / 180); rect(g, -1.9, -0.9, 3.8, 1.8, "#fff", 0.2); g.restore();
    }
    const [x, y, r] = pos(a, 15.6, 0);
    g.save(); g.translate(x, y); g.rotate(r * Math.PI / 180); rect(g, -0.5, -5.2, 1, 10.4, "#fff", 0.2); g.restore();
  }
  ferme.forEach(a => {                                                    // bras fermé : barrière et cônes
    const [x, y, r] = pos(a, 27, 5.5);
    g.save(); g.translate(x, y); g.rotate(r * Math.PI / 180);
    for (let k = 0; k < 5; k++) rect(g, -1, -10 + k * 4.4, 2, 3.4, k % 2 ? "#fff" : "#E5484D", 0.2);
    g.restore();
    const [cx2, cy2] = pos(a, 33, 5.5); cone(g, cx2, cy2); const [dx, dy] = pos(a, 33, -5.5); cone(g, dx, dy);
  });
}

function feu(g, a, cx, joueurs, ms) {
  const [bx, by] = BOITES[a], etat = cx.feu[a], p = joueurs[cx.prop[a]];
  if (cx.veut[a]) { g.beginPath(); g.arc(bx, by, 6.4 + Math.sin(ms / 120), 0, 7); g.lineWidth = 0.5; g.strokeStyle = "#E0B800"; g.setLineDash([1.2, 1.2]); g.stroke(); g.setLineDash([]); }
  rect(g, bx - 2.1, by - 5.2, 4.2, 10.4, "#2B2F3A", 1.2);
  [["#E5484D", 0], ["#FFB020", 2], ["#2FBF5B", 1]].forEach(([col, st], k) => {
    const allume = (st === 0 && etat === 0) || (st === 2 && etat === 2) || (st === 1 && etat === 1);
    g.beginPath(); g.arc(bx, by - 3.2 + k * 3.2, 1.25, 0, 7); g.fillStyle = allume ? col : "rgba(255,255,255,.15)"; g.fill();
    if (allume) { g.beginPath(); g.arc(bx, by - 3.2 + k * 3.2, 2.4, 0, 7); g.fillStyle = col + "55"; g.fill(); }
  });
  if (p) {                                                                // le propriétaire du bras : son symbole, dans sa couleur
    const [cx2, cy2] = [bx + (a === 1 || a === 2 ? 4.8 : -4.8), by];
    rond(g, cx2, cy2, 2.7, "#fff", 0.6); g.lineWidth = 0.9; g.strokeStyle = COULEURS[p.c][0]; g.beginPath(); g.arc(cx2, cy2, 2.7, 0, 7); g.stroke();
    g.fillStyle = COULEURS[p.c][0]; g.font = "700 3.6px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(COULEURS[p.c][1], cx2, cy2 + 0.2);
  }
}

/* ---------- Voitures ---------- */
function voiture(g, c, ms) {
  const bus = c.t === "b", L = bus ? LONG + CELL : LONG, clign = Math.floor(ms / 160) % 2, wait = c.w > 0 && c.p >= 0;
  const casse = c.x > 0;
  let col = COUL_VOITURES[c.k % COUL_VOITURES.length];
  if (bus) col = "#FFD6B0"; if (casse) col = "#CFC9BD";
  if (c.t === "p") col = c.s === 2 ? "#E5484D" : "#fff";
  g.save();
  g.fillStyle = "rgba(31,42,68,.14)"; rr(g, -L / 2 + .4, -LARG / 2 + .5, L, LARG, 1.3); g.fill();   // ombre portée
  [[-L / 2 + 1.5, -1], [L / 2 - 2.6, -1]].forEach(([x]) => { rect(g, x, -LARG / 2 - .4, 1.6, .9, "#2B2F3A", .2); rect(g, x, LARG / 2 - .5, 1.6, .9, "#2B2F3A", .2); });
  rr(g, -L / 2, -LARG / 2, L, LARG, 1.3); trait(g, col, 0.45);
  if (bus) { for (let k = 0; k < 6; k++) rect(g, -L / 2 + 1.4 + k * 2.7, -LARG / 2 + .7, 2, LARG - 1.4, "#CFE0FF", .2); }
  else {
    rect(g, L / 2 - 3.4, -LARG / 2 + .6, 2.1, LARG - 1.2, "#CFE0FF", .3);        // pare-brise
    rect(g, -L / 2 + 1, -LARG / 2 + .7, 1.4, LARG - 1.4, "#CFE0FF", .3);         // lunette arrière
  }
  if (c.t === "p") {
    g.fillStyle = c.s === 1 ? "#3B82F6" : "#E5484D"; g.fillRect(-L / 2 + 2.4, -.5, L - 6, 1);
    if (c.s === 0) { g.fillStyle = "#E5484D"; g.fillRect(-1.3, -.4, 2.6, .8); g.fillRect(-.4, -1.3, .8, 2.6); }
    const cl = clign ? "#E5484D" : "#3B82F6";
    [[-.2, -1.9], [-.2, 1.9]].forEach(([x, y], k) => { const cc = k ? (clign ? "#3B82F6" : "#E5484D") : cl; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = cc + "33"; g.fill(); rond(g, x, y, .9, cc, .2); });
  }
  if (casse) {                                                                   // capot ouvert + warnings
    g.beginPath(); g.moveTo(L / 2, -LARG / 2 + .4); g.lineTo(L / 2 + 2.4, -LARG / 2 - 1.8); g.lineTo(L / 2 + 2.4, LARG / 2 - 2.2); g.lineTo(L / 2, LARG / 2 - .4); g.closePath(); trait(g, "#B9B3A3", .3);
    if (clign) [[-L / 2, -LARG / 2], [-L / 2, LARG / 2], [L / 2, -LARG / 2], [L / 2, LARG / 2]].forEach(([x, y]) => rond(g, x, y, .8, "#FFB020", .15));
  } else if (!bus || true) {
    g.fillStyle = wait ? "#E5484D" : "#FFF3A8"; g.fillRect(wait ? -L / 2 - .2 : L / 2 - .5, -LARG / 2 + .5, .8, 1); g.fillRect(wait ? -L / 2 - .2 : L / 2 - .5, LARG / 2 - 1.5, .8, 1);
  }
  g.restore();
}

function pieton(g, a, cx, f, ms) {
  const rem = cx.piet[a]; if (!rem) return;
  const u = Math.max(0, Math.min(1, (8 - rem + f) / 8)), dir = a < 2 ? 1 : -1;
  const [zx, zy] = pos(a, 12.8, 0), horiz = a % 2 === 0, ant = (-10 + 20 * u) * dir;
  const px = horiz ? C + ant : zx, py = horiz ? zy : C + ant, pas = Math.sin(ms / 110) * .8;
  if (cx.pk[a] === 1) {                                                            // canards
    for (let k = 0; k < 4; k++) { const dx = horiz ? -k * 3 * dir : 0, dy = horiz ? 0 : -k * 3 * dir + Math.sin(ms / 140 + k) * .25; rond(g, px + dx, py + dy + (horiz ? Math.sin(ms / 140 + k) * .3 : 0), 1.35, "#FFE266", .3); rond(g, px + dx + (horiz ? 1.1 * dir : 0), py + dy - (horiz ? 0 : 1.1 * dir) - .2, .7, "#FFE266", .25); g.fillStyle = "#FF9A3C"; g.fillRect(px + dx + (horiz ? 1.8 * dir : 0), py + dy - .2, .8, .5); }
    return;
  }
  g.strokeStyle = ENCRE; g.lineWidth = .35;
  g.beginPath(); g.moveTo(px - .6, py + 1.4); g.lineTo(px - .6 + pas, py + 3.2); g.moveTo(px + .6, py + 1.4); g.lineTo(px + .6 - pas, py + 3.2); g.stroke();   // jambes
  g.beginPath(); g.moveTo(px - 1.7, py + 1.8); g.lineTo(px, py - 2); g.lineTo(px + 1.7, py + 1.8); g.closePath(); trait(g, "#B794F4", .3);                         // robe
  rond(g, px, py - 3.1, 1.1, "#F5D0A9", .3); rond(g, px, py - 4.4, .8, "#E5E5E5", .25);                                                                        // tête et chignon
  g.beginPath(); g.moveTo(px + 2.4, py + 3.2); g.lineTo(px + 2.4, py - .4); g.lineWidth = .3; g.stroke();                                                      // canne
}

/** Dessine toute la scène. f = avancement du pas courant (0..1), ms = horloge, memo = mémoire du dessin (décalages latéraux). */
export function dessiner(g, taille, cx, f, ms, memo, joueurs) {
  const u = taille / 100, carte = CARTES[cx.carte];
  g.setTransform(u, 0, 0, u, 0, 0);
  g.fillStyle = PAPIER; g.fillRect(0, 0, 100, 100);
  g.strokeStyle = LIGNE; g.lineWidth = 0.25; for (let y = 7.8; y < 100; y += 7.8) { g.beginPath(); g.moveTo(0, y); g.lineTo(100, y); g.stroke(); }
  decor(g, carte.id);
  routes(g, carte.ferme);
  const dt = Math.min(100, ms - (memo.ms || ms)); memo.ms = ms; memo.lat = memo.lat || {};
  // voitures : on dessine les plus éloignées d'abord pour que celles de devant les recouvrent
  [...cx.cars].sort((x, y) => y.p - x.p).forEach(c => {
    const pf = c.q + (c.p - c.q) * Math.min(1, f), cible = c.ln === 1 && c.p >= 0 ? 11 : 0;
    const lat = memo.lat[c.i] = (memo.lat[c.i] || 0) + (cible - (memo.lat[c.i] || 0)) * (1 - Math.exp(-dt / 130));
    const d = dist(pf + (c.l - 1) / 2), [x, y, r] = pos(c.a, d, lat);
    if (d > 62 || d < -62) return;
    g.save(); g.translate(x, y); g.rotate(r * Math.PI / 180); voiture(g, c, ms); g.restore();
    if (c.x > 0) {                                                                // fumée de la panne et triangle de signalisation
      for (let k = 0; k < 3; k++) { const ph = ((ms / 700 + k / 3) % 1); g.beginPath(); g.arc(x + Math.sin(ph * 6 + k) * 1.2, y - 3 - ph * 6, 1 + ph * 1.5, 0, 7); g.fillStyle = `rgba(90,90,100,${0.45 * (1 - ph)})`; g.fill(); }
      const [tx, ty] = pos(c.a, d + 7.5, lat); g.beginPath(); g.moveTo(tx - 1.6, ty + 1.3); g.lineTo(tx, ty - 1.8); g.lineTo(tx + 1.6, ty + 1.3); g.closePath(); trait(g, "#fff", .3); g.strokeStyle = "#E5484D"; g.lineWidth = .5; g.stroke();
    }
    if (c.w >= 8 && c.p >= 0 && d < 52) {                                         // bulle de colère au-dessus d'une voiture qui attend trop
      g.fillStyle = "#fff"; rr(g, x - 3.2, y - 8.5, 6.4, 3.8, 1.2); trait(g, "#fff", .3);
      g.fillStyle = "#B91C1C"; g.font = "700 3px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(c.w >= 16 ? "#@!!" : "#@!", x, y - 6.5);
    }
  });
  for (let a = 0; a < 4; a++) {
    pieton(g, a, cx, f, ms);
    if (cx.prop[a]) feu(g, a, cx, joueurs, ms);
    const cache = cx.cars.filter(c => c.a === a && c.p >= 4).length;               // file qui dépasse de l'écran
    if (cache) {
      const [bx, by] = pos(a, 45, 0); g.fillStyle = "#fff"; rr(g, bx - 3.6, by - 2.2, 7.2, 4.4, 1.6); trait(g, "#fff", .4);
      g.fillStyle = cache >= MAXP - 3 ? "#B91C1C" : ENCRE; g.font = "700 3.2px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("+" + cache, bx, by + .2);
    }
  }
}
