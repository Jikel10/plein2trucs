// Rond-point panique : moteur de simulation, sans aucun écran (testable seul).
// L'hôte appelle tic() toutes les 500 ms. Le rond-point a 12 cases (slots), les voitures y tournent d'une case par pas, à contresens des aiguilles (comme en France).
// Les 4 bras (0 Nord, 1 Ouest, 2 Sud, 3 Est) entrent dans l'anneau à la case 3 x bras. Un joueur envoie UNE voiture à chaque appui.
// Si une voiture de l'anneau arrive juste avant l'entrée au moment où l'on envoie la sienne : carambolage.

export const TIC = 500;
export const NOM_BRAS = ["Nord", "Ouest", "Sud", "Est"];
export const NS = 12, FILE = 4;                      // cases de l'anneau, voitures qui attendent au maximum par bras
const CASSE = 4, POULE = 8, DELAI_URGENCE = 6;       // pas de blocage après un carambolage, après une poule, pas d'attente tolérés pour une urgence

export const CARTES = [
  { id: "village", nom: "Rond-point du Village", sous: "Tranquille... en apparence.", flux: .25, prio: .04, poule: .012 },
  { id: "pointe", nom: "Heure de pointe", sous: "Tout le monde veut rentrer chez soi.", flux: .35, prio: .05, poule: .02 },
  { id: "grand", nom: "Le Grand Rond-Point", sous: "Ça tourne, ça klaxonne, ça tourne...", flux: .46, prio: .07, poule: .03 }
];

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const entree = a => a * 3;                               // case d'entrée du bras a
export const sortie = d => (d * 3 + NS - 1) % NS;               // case où l'on quitte l'anneau pour le bras d
/** Une voiture de l'anneau (pas en train de sortir) est juste avant l'entrée du bras : envoyer une voiture maintenant serait un carambolage. */
export const danger = (cx, a) => cx.ring.find(c => c.o === 0 && c.s === (entree(a) + NS - 1) % NS);
/** Une voiture arrive bientôt (2 cases avant l'entrée) : sert à l'avertissement orange. */
export const bientot = (cx, a) => cx.ring.some(c => c.o === 0 && c.s === (entree(a) + NS - 2) % NS);

/** Nouvelle manche. joueurs = ids ; chaque bras est confié à un joueur (tourniquet). */
export function creer(carte, joueurs) {
  return { carte, t: 0, q: [[], [], [], []], ring: [], go: [0, 0, 0, 0], bloc: [0, 0, 0, 0], bk: ["", "", "", ""],
    prop: [0, 1, 2, 3].map(a => joueurs[a % joueurs.length] || null), ang: 0, pic: 0, passes: 0, crashs: 0, nid: 1, ev: [], fin: "" };
}

/** Un joueur envoie une voiture de son bras. */
export function envoyer(cx, a) {
  if (cx.fin || !cx.prop[a] || cx.go[a] || cx.bloc[a] > 0 || !cx.q[a].length) return false;
  const d = danger(cx, a);
  if (d) {                                                      // carambolage : les deux voitures sont perdues
    const f = cx.q[a].shift();
    cx.ring = cx.ring.filter(c => c !== d);
    cx.bloc[a] = CASSE; cx.bk[a] = "casse"; cx.crashs++;
    cx.ang = clamp(cx.ang + 12 + (f.t === "p" || d.t === "p" ? 8 : 0), 0, 100);
    cx.ev.push({ k: "casse", a });
    return true;
  }
  cx.go[a] = 1;
  return true;
}

/** Un pas de simulation. rnd : hasard (remplaçable pour les tests). Renvoie true tant que la manche continue. */
export function tic(cx, rnd = Math.random) {
  if (cx.fin) return false;
  const carte = CARTES[cx.carte];
  cx.ev = []; cx.t++;
  // 1. L'anneau tourne ; les voitures arrivées à leur sortie la prennent.
  const reste = [];
  for (const c of cx.ring) {
    if (c.o === 2) continue;                                    // parties
    if (c.o === 1) { c.o = 2; cx.passes++; cx.ang = clamp(cx.ang - (c.t === "p" ? 2 : 0.6), 0, 100); }
    else { c.s = (c.s + 1) % NS; if (c.s === sortie(c.d)) c.o = 1; }
    reste.push(c);
  }
  cx.ring = reste;
  // 2. Les voitures envoyées entrent (les urgences d'abord).
  for (let a = 0; a < 4; a++) {
    if (!cx.go[a]) continue;
    cx.go[a] = 0;
    if (!cx.q[a].length) continue;
    const k = Math.max(0, cx.q[a].findIndex(c => c.t === "p")), c = cx.q[a].splice(k, 1)[0];
    c.s = entree(a); c.o = 0; cx.ring.push(c);
    if (c.t === "p") { cx.ang = clamp(cx.ang - (c.w <= DELAI_URGENCE ? 5 : 1), 0, 100); cx.ev.push({ k: c.w <= DELAI_URGENCE ? "urgence-ok" : "urgence-tard", a }); }
  }
  // 3. Blocages (carambolage, poule) et arrivées de voitures.
  for (let a = 0; a < 4; a++) if (cx.bloc[a] > 0 && --cx.bloc[a] === 0) cx.bk[a] = "";
  const rampe = 0.85 + 0.3 * Math.min(1, cx.t / 100);
  for (let a = 0; a < 4; a++) {
    if (!cx.prop[a] || rnd() >= carte.flux * rampe) continue;
    if (cx.q[a].length >= FILE) { cx.ang = clamp(cx.ang + 2, 0, 100); continue; }   // la file déborde : ça klaxonne
    let d = Math.floor(rnd() * 3); d = (a + 1 + d) % 4;
    const t = rnd() < carte.prio ? "p" : "v";
    cx.q[a].push({ i: cx.nid++, a, d, t, w: 0, s: -1, o: 0, k: Math.floor(rnd() * 6) });
    if (t === "p") cx.ev.push({ k: "urgence", a });
  }
  if (!cx.bloc.some(b => b > 0) && rnd() < carte.poule) {
    const a = [0, 1, 2, 3].filter(x => cx.prop[x])[Math.floor(rnd() * 4)];
    if (a !== undefined) { cx.bloc[a] = POULE; cx.bk[a] = "poule"; cx.ev.push({ k: "poule", a }); }
  }
  // 4. Attentes et énervement.
  let att = 0;
  for (let a = 0; a < 4; a++) cx.q[a].forEach(c => {
    c.w++;
    if (c.w >= 6) att++;
    if (c.t === "p" && c.w > DELAI_URGENCE) cx.ang += 0.8;
  });
  cx.ang = clamp(cx.ang + 0.07 * att - 0.1, 0, 100);
  cx.pic = Math.max(cx.pic, cx.ang);
  if (cx.ang >= 100) cx.fin = "colere";
  return !cx.fin;
}
