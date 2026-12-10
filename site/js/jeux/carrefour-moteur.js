// Le carrefour infernal : moteur de simulation, sans aucun écran (testable seul).
// L'hôte appelle tic() toutes les 500 ms ; chaque appareil dessine l'état reçu (voir carrefour-dessin.js).
// Bras : 0 Nord, 1 Est, 2 Sud, 3 Ouest. Nord et Sud forment un axe, Est et Ouest l'autre.
// Une voiture a une case p : 0 = juste avant la ligne d'arrêt, p < 0 = dans le carrefour puis après (disparaît à SORTIE).

export const TIC = 500;                       // durée d'un pas, en ms
export const NOM_BRAS = ["Nord", "Est", "Sud", "Ouest"];
export const MAXP = 9;                        // cases d'attente par bras (les 4 premières sont visibles)
const SORTIE = -8, ORANGE = 2, VERT_MIN = 4;  // VERT_MIN : un vert dure au moins 2 s avant qu'un autre bras puisse le couper
const CHARGE = 1.4;                         // règle la difficulté globale
const PANNE = 16, TRAVERSEE = 8, RECHARGE = 6; // pas de réparation, de traversée piétonne, de recharge du dépassement

/** flux = voitures par pas et par bras ; prio, panne, bus, piet = probabilités des « twists ». */
export const CARTES = [
  { id: "marche", nom: "Place du Marché", sous: "Calme en apparence. Les cageots ont des yeux.", flux: [.17, .17, .17, .17], prio: .035, panne: .03, bus: .04, piet: .02, ferme: [] },
  { id: "ecole", nom: "Sortie d'école", sous: "Mamie, canards et petits monstres : on traverse partout.", flux: [.10, .24, .10, .20], prio: .015, panne: .02, bus: .06, piet: .08, ferme: [] },
  { id: "hopital", nom: "Route de l'hôpital", sous: "Des sirènes à tous les étages.", flux: [.20, .13, .20, .13], prio: .09, panne: .025, bus: .03, piet: .02, ferme: [] },
  { id: "chantier", nom: "Zone de chantier", sous: "Le Sud est fermé. Les pannes adorent les cônes.", flux: [.22, .20, 0, .22], prio: .03, panne: .07, bus: .04, piet: .03, ferme: [2] },
  { id: "enfer", nom: "Le Carrefour Infernal", sous: "Tout le monde est pressé. Tout le monde klaxonne.", flux: [.23, .23, .23, .23], prio: .05, panne: .05, bus: .05, piet: .05, ferme: [] }
];

const autres = a => [(a + 1) % 4, (a + 3) % 4];  // les deux bras de l'autre axe
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Nouvelle manche. joueurs = ids dans l'ordre ; chaque bras ouvert est confié à un joueur (tourniquet). */
export function creer(carte, joueurs) {
  const c = CARTES[carte], prop = [null, null, null, null];
  [0, 1, 2, 3].filter(a => !c.ferme.includes(a)).forEach((a, k) => { prop[a] = joueurs[k % joueurs.length] || null; });
  return { carte, t: 0, feu: [0, 0, 0, 0], ft: [0, 0, 0, 0], vd: [0, 0, 0, 0], veut: [0, 0, 0, 0], vq: [0, 0, 0, 0],
    cars: [], nid: 1, ang: 0, passes: 0, piet: [0, 0, 0, 0], pk: [0, 0, 0, 0], cool: [0, 0, 0, 0], prop, ev: [], pic: 0, fin: "" };
}

/** Un joueur touche le bouton d'un bras : vert -> orange, rouge -> demande de vert (ou annulation de la demande). */
export function basculer(cx, a) {
  if (cx.fin || !cx.prop[a]) return false;
  if (cx.feu[a] === 1) { cx.feu[a] = 2; cx.ft[a] = ORANGE; return true; }
  if (cx.feu[a] === 2) return false;
  cx.veut[a] = cx.veut[a] ? 0 : 1; cx.vq[a] = cx.t;
  return true;
}

/** Dépassement : la voiture juste derrière la panne passe par la voie d'en face. */
export function depasser(cx, a) {
  if (cx.fin || !cx.prop[a] || cx.cool[a] > 0) return false;
  const panne = cx.cars.filter(c => c.a === a && c.x > 0 && c.p >= 0).sort((u, v) => u.p - v.p)[0];
  if (!panne) return false;
  const v = cx.cars.filter(c => c.a === a && c.ln === 0 && c.p > panne.p && !(c.x > 0)).sort((u, w) => u.p - w.p)[0];
  if (!v || v.p > MAXP - 1) return false;
  if (cx.cars.some(c => c.a === a && c.ln === 1 && c.p >= 0 && c.p <= v.p + v.l - 1 && c.p + c.l - 1 >= v.p)) return false;
  v.ln = 1; cx.cool[a] = RECHARGE; cx.ang = clamp(cx.ang + 2.5, 0, 100);
  cx.ev.push({ k: "depasse", a });
  return true;
}

/** Des voitures de l'axe croisé sont encore dans le carrefour ? */
const croisement = (cx, b) => cx.cars.some(c => c.a === b && c.p < 0 && c.p >= -3);

function feux(cx) {
  for (let a = 0; a < 4; a++) {
    if (cx.feu[a] === 2 && --cx.ft[a] <= 0) cx.feu[a] = 0;
    if (cx.feu[a] === 1) cx.vd[a]++;
  }
  [0, 1, 2, 3].filter(a => cx.veut[a] && cx.feu[a] === 0).sort((x, y) => cx.vq[x] - cx.vq[y]).forEach(a => {
    const ctr = autres(a);
    ctr.forEach(b => { if (cx.feu[b] === 1 && cx.vd[b] >= VERT_MIN) { cx.feu[b] = 2; cx.ft[b] = ORANGE; } });
    if (ctr.every(b => cx.feu[b] === 0 && !croisement(cx, b))) { cx.feu[a] = 1; cx.vd[a] = 0; cx.veut[a] = 0; cx.ev.push({ k: "vert", a }); }
  });
}

/** Une case est libre pour c si aucune autre voiture du bras n'y a son avant (dans la même voie tant qu'on n'est pas dans le carrefour). */
const libre = (cx, c, cible) => !cx.cars.some(o => o !== c && o.a === c.a && (cible < 0 || o.p < 0 || o.ln === c.ln) && o.p <= cible && cible <= o.p + o.l - 1);

function apparitions(cx, carte, rnd) {
  const rampe = CHARGE * (0.75 + 0.5 * Math.min(1, cx.t / 120));
  for (let a = 0; a < 4; a++) {
    if (!cx.prop[a] || rnd() >= carte.flux[a] * rampe) continue;
    const p = MAXP;
    const r = rnd(), t = r < carte.prio ? "p" : r < carte.prio + carte.panne ? "x" : r < carte.prio + carte.panne + carte.bus ? "b" : "v";
    const c = { i: cx.nid++, a, ln: 0, p, q: p, t, l: t === "b" ? 2 : 1, w: 0, x: 0, v: 0, k: Math.floor(rnd() * 6), s: Math.floor(rnd() * 3), pb: 1 + Math.floor(rnd() * 2) };
    if (!libre(cx, c, p) || !libre(cx, c, p + c.l - 1)) { cx.ang = clamp(cx.ang + 0.4, 0, 100); continue; } // bouchon jusqu'à l'entrée : ça énerve
    cx.cars.push(c);
    if (t === "p") cx.ev.push({ k: "prio", a, s: c.s });
  }
  if (!cx.piet.some(x => x > 0)) {
    for (let a = 0; a < 4; a++) if (cx.prop[a] && rnd() < carte.piet / 4) { cx.piet[a] = TRAVERSEE; cx.pk[a] = rnd() < 0.4 ? 1 : 0; cx.ev.push({ k: "piet", a, s: cx.pk[a] }); break; }
  }
}

function mouvements(cx) {
  const t = cx.t;
  // 1. D'abord les voitures déjà dans le carrefour ou après, les plus avancées en premier.
  [...cx.cars].filter(c => c.p < 0).sort((u, v) => u.p - v.p).forEach(c => {
    c.q = c.p;
    if (c.t === "b" && t % 2) return;
    if (libre(cx, c, c.p - 1)) c.p--;
  });
  // 2. Puis les files d'attente, la plus proche de la ligne en premier.
  for (const c of [...cx.cars].filter(c => c.p >= 0).sort((u, v) => u.p - v.p)) {
    c.q = c.p;
    if (c.x > 0) { c.mv = 0; continue; }                         // en panne : ne bouge pas
    if (c.t === "b" && t % 2) continue;                          // le bus est lent
    let bloque = false;
    if (c.p === 0) {
      const ok = cx.feu[c.a] > 0 && !cx.piet[c.a] && libre(cx, c, -1);
      if (ok) {
        c.p = -1; cx.passes++; c.mv = 1;
        cx.ang = clamp(cx.ang - (c.t === "p" ? (c.w <= 3 ? 5 : 0.5) : 0.35), 0, 100);
        if (c.t === "p") cx.ev.push({ k: c.w <= 3 ? "prio-ok" : "prio-tard", a: c.a });
        c.w = 0; continue;
      }
      bloque = true;
      if (c.mv) { cx.ang = clamp(cx.ang + 0.7, 0, 100); c.mv = 0; }  // stoppée net à la ligne : ça énerve
    } else if (libre(cx, c, c.p - 1)) { c.p--; c.mv = 1; c.w = 0; continue; }
    else bloque = true;
    if (bloque) c.w++;
    if (c.t === "x" && !c.casse && c.p <= c.pb && c.p >= 0) { c.x = PANNE; c.casse = 1; cx.ev.push({ k: "panne", a: c.a }); }
  }
  cx.cars = cx.cars.filter(c => c.p > SORTIE);
}

/** Un pas de simulation. rnd : hasard (remplaçable pour les tests). Renvoie true tant que la manche continue. */
export function tic(cx, rnd = Math.random) {
  if (cx.fin) return false;
  const carte = CARTES[cx.carte];
  cx.ev = []; cx.t++;
  feux(cx);
  for (let a = 0; a < 4; a++) { if (cx.piet[a] > 0) cx.piet[a]--; if (cx.cool[a] > 0) cx.cool[a]--; }
  cx.cars.forEach(c => { if (c.x > 0 && --c.x === 0) { c.casse = 0; cx.ev.push({ k: "repare", a: c.a }); } });
  apparitions(cx, carte, rnd);
  mouvements(cx);
  // Énervement : les voitures qui attendent, les prioritaires coincées.
  let att = 0;
  for (const c of cx.cars) {
    if (c.p < 0 || c.x > 0) continue;
    if (c.w >= 4) att++;
    if (c.t === "p" && c.w > 3) cx.ang += c.w > 8 ? 0.9 : 0.3;
  }
  cx.ang = clamp(cx.ang + 0.06 * att, 0, 100);
  cx.pic = Math.max(cx.pic, cx.ang);
  if (cx.ang >= 100) cx.fin = "colere";
  return !cx.fin;
}
