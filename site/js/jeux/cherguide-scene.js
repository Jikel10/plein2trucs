// Cher guide : le plateau (génération du chemin sûr) et son dessin sur canvas, au trait d'encre sur papier de cahier.
export const W = 7;                                    // colonnes A à G
export const LETTRES = "ABCDEFG";
export const nomCase = k => LETTRES[k % W] + (Math.floor(k / W) + 1);   // comme aux échecs : lettre = colonne, chiffre = ligne (1 en bas)
export const ligne = k => Math.floor(k / W);

const ENCRE = "#1F2A44", PAPIER = "#FBFAF4";

/** Plateau pour G guides : 10 lignes par guide + départ + arrivée. Un chemin sûr, le reste piégé une fois sur deux. */
export function plateau(G, rnd = Math.random) {
  const R = 10 * G + 2, c0 = 1 + Math.floor(rnd() * (W - 2));
  let c = c0; const chemin = [], sur = new Set();
  for (let r = 1; r <= R - 2; r++) {
    chemin.push(r * W + c); sur.add(r * W + c);                             // on monte d'une case...
    const x = rnd(), h = x < 0.4 ? 0 : x < 0.8 ? 1 : 2;                     // ...puis on peut se décaler de 0 à 2 cases
    let dir = rnd() < 0.5 ? -1 : 1;
    for (let i = 0; i < h; i++) {
      if (c + dir < 0 || c + dir >= W) dir = -dir;
      c += dir; chemin.push(r * W + c); sur.add(r * W + c);
    }
  }
  const piege = Array.from({ length: W * R }, (_, k) => { const r = ligne(k); return r > 0 && r < R - 1 && !sur.has(k) && rnd() < 0.5 ? "1" : "0"; }).join("");
  return { R, piege, chemin, dep: c0 };
}

/* ---------- Dessin ---------- */
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const trait = (g, fill, ep = 1.2) => { if (fill) { g.fillStyle = fill; g.fill(); } g.lineWidth = ep; g.strokeStyle = ENCRE; g.stroke(); };

/** Un crocodile vu de dessus, tête vers le haut. x, y : coin haut gauche de sa case, s : taille. */
function croc(g, x, y, s, ms, phase) {
  const balance = Math.sin(ms / 420 + phase) * s * 0.03, bouche = (Math.sin(ms / 260 + phase * 2) + 1) / 2, ep = Math.max(1, s * 0.03);
  g.save(); g.translate(x + s / 2 + balance, y);
  [[-1, 0.55], [1, 0.55], [-1, 0.82], [1, 0.82]].forEach(([d, yy]) => { g.beginPath(); g.ellipse(d * s * 0.36, s * yy, s * 0.13, s * 0.07, d * 0.5, 0, 7); trait(g, "#5AA84B", ep); });   // pattes
  g.beginPath(); g.ellipse(0, s * 0.7, s * 0.27, s * 0.4, 0, 0, 7); trait(g, "#6BBF59", ep);                                                                                        // corps
  g.lineWidth = ep; g.strokeStyle = "#3C7A32";
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-s * 0.12, s * (0.55 + i * 0.13)); g.lineTo(s * 0.12, s * (0.55 + i * 0.13)); g.stroke(); }                                // écailles
  rr(g, -s * 0.16, s * 0.08, s * 0.32, s * 0.38, s * 0.1); trait(g, "#78CB66", ep);                                                                                           // museau
  const o = bouche * s * 0.05;                                                                                                                                                   // mâchoire qui s'ouvre
  g.beginPath(); g.moveTo(-s * 0.16, s * 0.1 - o); g.lineTo(s * 0.16, s * 0.1 - o); g.lineWidth = ep; g.stroke();
  g.fillStyle = "#fff"; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * s * 0.06 - s * 0.02, s * 0.1 - o); g.lineTo(i * s * 0.06, s * 0.17 - o); g.lineTo(i * s * 0.06 + s * 0.02, s * 0.1 - o); g.fill(); }
  g.fillStyle = ENCRE; [-1, 1].forEach(d => { g.beginPath(); g.arc(d * s * 0.05, s * 0.16 - o, s * 0.012, 0, 7); g.fill(); });                                                   // narines
  [-1, 1].forEach(d => { g.beginPath(); g.arc(d * s * 0.19, s * 0.4, s * 0.075, 0, 7); trait(g, "#78CB66", ep); g.beginPath(); g.arc(d * s * 0.19, s * 0.4, s * 0.04, 0, 7); trait(g, "#fff", ep * 0.7); g.fillStyle = ENCRE; g.beginPath(); g.arc(d * s * 0.19, s * 0.41, s * 0.02, 0, 7); g.fill(); });  // yeux
  g.restore();
}

/** Le petit personnage : tête, corps, jambes qui marchent. c = couleur du joueur, mv = 0..1 (intensité du mouvement). */
function marcheur(g, x, y, s, c, ms, mv, chute) {
  g.save(); g.translate(x, y);
  if (chute > 0) { g.rotate(chute * 5); g.scale(1 - chute * 0.9, 1 - chute * 0.9); }
  const pas = Math.sin(ms / 70) * mv * s * 0.07, ep = Math.max(1.2, s * 0.035);
  g.fillStyle = "rgba(31,42,68,.2)"; g.beginPath(); g.ellipse(0, s * 0.3, s * 0.22, s * 0.07, 0, 0, 7); g.fill();
  g.lineWidth = ep * 1.2; g.strokeStyle = ENCRE; g.lineCap = "round";
  g.beginPath(); g.moveTo(-s * 0.08, s * 0.12); g.lineTo(-s * 0.08 + pas, s * 0.3); g.moveTo(s * 0.08, s * 0.12); g.lineTo(s * 0.08 - pas, s * 0.3); g.stroke();
  g.beginPath(); g.moveTo(-s * 0.2, -s * 0.02); g.lineTo(-s * 0.26 - pas * 0.6, s * 0.14); g.moveTo(s * 0.2, -s * 0.02); g.lineTo(s * 0.26 + pas * 0.6, s * 0.14); g.stroke();
  rr(g, -s * 0.17, -s * 0.12, s * 0.34, s * 0.3, s * 0.1); trait(g, c, ep);
  g.beginPath(); g.arc(0, -s * 0.27, s * 0.15, 0, 7); trait(g, "#F5D0A9", ep);
  g.fillStyle = ENCRE; [-1, 1].forEach(d => { g.beginPath(); g.arc(d * s * 0.055, -s * 0.28, s * 0.018, 0, 7); g.fill(); });
  g.beginPath(); g.arc(0, -s * 0.23, s * 0.05, 0.2, Math.PI - 0.2); g.lineWidth = ep * 0.7; g.stroke();
  g.restore();
}

const planche = (g, x, y, w, h, a) => { g.save(); g.translate(x, y); g.rotate(a); rr(g, 0, 0, w, h, 2); trait(g, "#A57A4C", 1); g.restore(); };

function laCase(g, x, y, s, r, c, S, e, ms) {
  const k = r * W + c, vu = e.vu.has(k), ouv = e.ouv.has(k), depart = r === 0, arrivee = r === S.R - 1;
  g.fillStyle = ouv ? "#2B2F3A" : arrivee ? "#fff" : depart ? "#DCEBFA" : vu ? "#CDEFC1" : "#EFE3C8";
  g.fillRect(x, y, s, s);
  if (arrivee) { const q = s / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j + c) % 2) { g.fillStyle = ENCRE; g.fillRect(x + i * q, y + j * q, q, q); } }
  else if (!vu && !ouv && !depart) {                                           // toutes les cases cachées se ressemblent : mêmes planches
    g.strokeStyle = "rgba(139,94,52,.28)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x + s * 0.08, y + s * 0.34); g.lineTo(x + s * 0.92, y + s * 0.34); g.moveTo(x + s * 0.08, y + s * 0.67); g.lineTo(x + s * 0.92, y + s * 0.67); g.stroke();
    g.fillStyle = "rgba(139,94,52,.4)"; [[0.12, 0.17], [0.88, 0.17], [0.12, 0.5], [0.88, 0.5], [0.12, 0.83], [0.88, 0.83]].forEach(([a, b]) => { g.beginPath(); g.arc(x + s * a, y + s * b, s * 0.02, 0, 7); g.fill(); });
  }
  if (ouv) { planche(g, x + s * 0.02, y + s * 0.05, s * 0.2, s * 0.9, -0.15); planche(g, x + s * 0.78, y + s * 0.05, s * 0.2, s * 0.9, 0.15); g.fillStyle = "#fff"; g.font = `700 ${s * 0.3}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("✕", x + s / 2, y + s / 2); }
  if (vu) {
    const neuf = e.neufs && e.neufs.has(k) ? Math.max(0, 1 - (ms - e.neufT) / 1800) : 0;
    if (neuf > 0) { g.fillStyle = `rgba(255,226,102,${neuf * 0.9})`; g.fillRect(x, y, s, s); }
    g.strokeStyle = "#2F8F3E"; g.lineWidth = s * 0.05; g.lineCap = "round"; g.beginPath(); g.moveTo(x + s * 0.3, y + s * 0.5); g.lineTo(x + s * 0.44, y + s * 0.64); g.lineTo(x + s * 0.7, y + s * 0.34); g.stroke();
    g.fillStyle = "#2F6B34"; g.font = `700 ${s * 0.2}px sans-serif`; g.textAlign = "right"; g.textBaseline = "alphabetic"; g.fillText(nomCase(k), x + s * 0.94, y + s * 0.93);
  }
  if (depart) { g.fillStyle = "#3B6EA5"; g.font = `${s * 0.2}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("DÉPART", x + s / 2, y + s * 0.5); }
  g.lineWidth = 1.3; g.strokeStyle = ENCRE; g.strokeRect(x, y, s, s);
  if (c === 0) { g.fillStyle = "rgba(31,42,68,.55)"; g.font = `700 ${s * 0.19}px sans-serif`; g.textAlign = "left"; g.textBaseline = "top"; g.fillText(String(r + 1), x + s * 0.06, y + s * 0.05); }   // numéro de ligne
}

/** Dessine toute la scène. e = { cam, x, y (position du marcheur en cases), croc (ligne du front), couleur, vu:Set, ouv:Set, chute:{k,p}|null, mv, neufs:Set, neufT }. */
export function dessiner(g, wp, hp, S, e, ms) {
  const s = wp / W, vis = hp / s, haut = r => hp - (r + 1 - e.cam) * s;
  g.setTransform(1, 0, 0, 1, 0, 0); g.lineJoin = "round";
  g.fillStyle = "#CFE3B8"; g.fillRect(0, 0, wp, hp);                                   // le marais, sous le plateau
  const r0 = Math.max(0, Math.floor(e.cam) - 1), r1 = Math.min(S.R - 1, Math.ceil(e.cam + vis));
  for (let r = r0; r <= r1; r++) for (let c = 0; c < W; c++) laCase(g, c * s, haut(r), s, r, c, S, e, ms);
  g.fillStyle = PAPIER; g.fillRect(0, 0, wp, 0);
  // le marcheur (avant les crocs : ils le recouvrent s'ils le rattrapent)
  const cx = (e.chute ? e.chute.k % W : e.x) + 0.5, cy = e.chute ? Math.floor(e.chute.k / W) : e.y;
  marcheur(g, cx * s, haut(cy) + s * 0.58, s * 1.05, e.couleur, ms, e.chute ? 0 : e.mv, e.chute ? e.chute.p : 0);
  // les crocodiles : une masse verte alignée sur le front, têtes vers le haut
  const n = Math.ceil((e.croc - (e.cam - 1)) + 1);
  for (let k = n; k >= 0; k--) for (let c = 0; c < W; c++) { const ry = e.croc - 1 - k + 0.05; if (ry + 1 < e.cam - 0.5 || ry > e.cam + vis) continue; croc(g, c * s, haut(ry), s, ms, c * 1.7 + k * 0.9 + (k % 2) * 2); }
  // colonnes et bords
  g.fillStyle = "rgba(251,250,244,.82)"; g.fillRect(0, 0, wp, s * 0.34);
  g.fillStyle = ENCRE; g.font = `700 ${s * 0.24}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  for (let c = 0; c < W; c++) g.fillText(LETTRES[c], (c + 0.5) * s, s * 0.17);
  g.lineWidth = 3; g.strokeStyle = ENCRE; g.strokeRect(0, 0, wp, hp);
  if (e.danger > 0) { const gr = g.createLinearGradient(0, hp, 0, hp * 0.55); gr.addColorStop(0, `rgba(229,72,77,${0.45 * e.danger})`); gr.addColorStop(1, "rgba(229,72,77,0)"); g.fillStyle = gr; g.fillRect(0, hp * 0.55, wp, hp * 0.45); }
}
