// Effets sonores fabriqués à la volée (aucun fichier à charger). Le joueur peut tout couper avec le bouton « Son ».
let ctx = null, maitre = null, actif = true;
try { actif = localStorage.getItem("p2t-son") !== "0"; } catch (e) {}

export const sonActif = () => actif;
export function basculerSon() {
  actif = !actif;
  if (!actif) arreterSuspense();
  try { localStorage.setItem("p2t-son", actif ? "1" : "0"); } catch (e) {}
  if (actif) jouer("clic");
  return actif;
}

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); maitre = ctx.createGain(); maitre.gain.value = 0.5; maitre.connect(ctx.destination); } catch (e) { return null; }
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}
/** Les navigateurs exigent un geste du joueur avant d'autoriser le son : on le prépare au premier toucher. */
export function debloquer() {
  const f = () => { audio(); };
  addEventListener("pointerdown", f, { once: true });
  addEventListener("keydown", f, { once: true });
}

// Une note : fréquence, départ (s), durée (s), forme d'onde, volume, glissando éventuel vers une autre fréquence.
export function note(f, t, d, { type = "sine", vol = 0.18, vers = null, sortie = null } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (vers) o.frequency.exponentialRampToValueAtTime(vers, t0 + d);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  o.connect(g); g.connect(sortie || maitre); o.start(t0); o.stop(t0 + d + 0.05);
}
// Un souffle de bruit filtré (pour l'éternuement).
export function souffle(t, d, de, a, vol = 0.3) {
  const n = Math.floor(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t0 = ctx.currentTime + t;
  s.buffer = b; f.type = "bandpass"; f.Q.value = 1.2;
  f.frequency.setValueAtTime(de, t0); f.frequency.exponentialRampToValueAtTime(a, t0 + d);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  s.connect(f); f.connect(g); g.connect(maitre); s.start(t0);
}

const DO = 523.25, MI = 659.25, SOL = 784, DO2 = 1046.5;
export const SONS = {
  clic: () => note(620, 0, 0.05, { type: "triangle", vol: 0.1 }),
  valide: () => { note(523, 0, 0.08, { type: "triangle" }); note(784, 0.07, 0.12, { type: "triangle" }); },
  tic: () => note(900, 0, 0.05, { vol: 0.1 }),
  debut: () => { note(392, 0, 0.1, { type: "triangle" }); note(523, 0.09, 0.14, { type: "triangle" }); },
  revele: () => { note(330, 0, 0.1, { type: "triangle" }); note(440, 0.1, 0.1, { type: "triangle" }); note(660, 0.2, 0.2, { type: "triangle" }); },
  gagne: () => [DO, MI, SOL, DO2].forEach((f, i) => note(f, i * 0.08, 0.2, { type: "square", vol: 0.1 })),
  rate: () => { note(330, 0, 0.3, { type: "sawtooth", vol: 0.1, vers: 200 }); note(240, 0.28, 0.4, { type: "sawtooth", vol: 0.1, vers: 130 }); },
  fanfare: () => [DO, DO, DO, SOL, MI, SOL, DO2].forEach((f, i) => note(f, i * 0.13 + (i > 3 ? 0.1 : 0), i === 6 ? 0.5 : 0.14, { type: "square", vol: 0.1 })),
  triste: () => [392, 370, 349, 330].forEach((f, i) => note(f, i * 0.22, 0.3, { type: "sawtooth", vol: 0.09, vers: f * 0.94 })),
  pause: () => { note(660, 0, 0.1, { type: "triangle" }); note(440, 0.1, 0.16, { type: "triangle" }); },
  reprise: () => { note(440, 0, 0.1, { type: "triangle" }); note(660, 0.1, 0.16, { type: "triangle" }); },
  billet: () => note(700, 0, 0.06, { type: "triangle", vol: 0.12, vers: 1000 }),
  trappe: () => note(500, 0, 0.6, { type: "sawtooth", vol: 0.12, vers: 70 }),
  boom: () => { note(110, 0, 0.5, { type: "sine", vol: 0.5, vers: 35 }); souffle(0, 0.4, 900, 120, 0.3); },
  atchoum: () => { note(500, 0, 0.12, { vol: 0.1, vers: 900 }); souffle(0.14, 0.28, 1800, 500, 0.35); }
};

export function jouer(nom) {
  if (!actif) return;
  const c = audio();
  if (!c || c.state !== "running") return;
  try { (SONS[nom] || SONS.clic)(); } catch (e) { console.warn("p2t-son", nom, e.message); }
}

/* ---------- Musique de suspense (5 dernières secondes) ---------- */
// Nappe grave qui monte + sifflement qui grimpe + cœur qui s'accélère + tic-tac. Tout passe par un « bus » qu'on coupe d'un coup.
let susp = null;
export function suspense(duree = 5) {
  if (!actif) return;
  const c = audio();
  if (!c || c.state !== "running") return;
  arreterSuspense();
  const D = Math.max(1, Math.min(6, duree)), k = D / 5, t0 = c.currentTime, bus = c.createGain(), noeuds = [];
  bus.gain.setValueAtTime(0.0001, t0); bus.gain.exponentialRampToValueAtTime(1, t0 + 0.25);
  bus.gain.setValueAtTime(1, t0 + D - 0.1); bus.gain.exponentialRampToValueAtTime(0.0001, t0 + D + 0.15);
  bus.connect(maitre);
  // Nappe : deux dents de scie désaccordées, filtre qui s'ouvre.
  const filtre = c.createBiquadFilter(), nappe = c.createGain();
  filtre.type = "lowpass"; filtre.frequency.setValueAtTime(180, t0); filtre.frequency.exponentialRampToValueAtTime(1500, t0 + D);
  nappe.gain.setValueAtTime(0.02, t0); nappe.gain.exponentialRampToValueAtTime(0.2, t0 + D);
  filtre.connect(nappe); nappe.connect(bus);
  [55, 55.8, 82.4].forEach(f => { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(f, t0); o.connect(filtre); o.start(t0); o.stop(t0 + D + 0.2); noeuds.push(o); });
  // Sifflement qui monte.
  const o2 = c.createOscillator(), g2 = c.createGain();
  o2.type = "triangle"; o2.frequency.setValueAtTime(220, t0); o2.frequency.exponentialRampToValueAtTime(1760, t0 + D);
  g2.gain.setValueAtTime(0.0001, t0); g2.gain.exponentialRampToValueAtTime(0.07, t0 + D);
  o2.connect(g2); g2.connect(bus); o2.start(t0); o2.stop(t0 + D + 0.2); noeuds.push(o2);
  // Cœur : « boum-boum » de plus en plus rapprochés.
  let t = 0.1, n = 0;
  while (t < D - 0.25) {
    note(75, t, 0.17, { vol: 0.55, vers: 42, sortie: bus }); note(62, t + 0.17 * k, 0.15, { vol: 0.38, vers: 38, sortie: bus });
    t += Math.max(0.3, (0.95 - 0.13 * n) * k); n++;
  }
  // Tic-tac, une fois par seconde.
  for (let i = 0; i < Math.floor(D); i++) note(i % 2 ? 1000 : 1300, i + 0.5 * k, 0.03, { type: "square", vol: 0.04, sortie: bus });
  susp = { bus, noeuds };
}
export function arreterSuspense() {
  if (!susp || !ctx) { susp = null; return; }
  const { bus, noeuds } = susp, t = ctx.currentTime;
  susp = null;
  try { bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(Math.max(bus.gain.value, 0.0001), t); bus.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); } catch (e) {}
  noeuds.forEach(o => { try { o.stop(t + 0.2); } catch (e) {} });
}
