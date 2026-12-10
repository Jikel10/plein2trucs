// Chat vocal du salon : WebRTC en maillage (chaque joueur est relié à chacun des autres), voix directe de joueur à joueur.
// Les petits messages de mise en relation passent par le même canal que le jeu (Supabase Realtime ou BroadcastChannel).
// Gratuit : serveurs STUN publics de Google. Pour les réseaux qui bloquent tout, on peut ajouter un relais TURN dans config.js (voir GITHUB.md).
import { E } from "./etat.js";
import { CFG } from "./reglages.js";
import { $, echap } from "./outils.js";
import { teinte } from "./joueurs.js";

const STUN = [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }, { urls: "stun:stun.cloudflare.com:3478" }];
const ATTENTE_ICE = 3000, DELAI_LIEN = 14000, ESSAIS = 3;

const V = { actif: false, muet: false, flux: null, micro: false, pairs: {}, ctx: null, analyseur: null, parle: {}, sourds: {} };
export const voixActive = () => V.actif;

const serveurs = () => [...STUN, ...(Array.isArray(CFG.turn) ? CFG.turn : [])];
const moi = () => E.moi.id;
const envoyer = m => { if (E.canal) E.canal.envoyer({ t: "voix", de: moi(), ...m }); };
const joueur = id => (E.S && E.S.joueurs[id]) || null;

/* ---------- Mesure du volume (qui parle ?) ---------- */
function contexte() {
  if (!V.ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) V.ctx = new A(); }
  if (V.ctx && V.ctx.state === "suspended") V.ctx.resume().catch(() => {});
  return V.ctx;
}
function mesurer(flux) {
  const c = contexte(); if (!c) return null;
  try {
    const an = c.createAnalyser(); an.fftSize = 512;
    c.createMediaStreamSource(flux).connect(an);
    return { an, buf: new Uint8Array(an.fftSize) };
  } catch (e) { return null; }
}
const niveau = m => {
  if (!m) return 0;
  m.an.getByteTimeDomainData(m.buf);
  let s = 0; for (const v of m.buf) { const d = (v - 128) / 128; s += d * d; }
  return Math.sqrt(s / m.buf.length);
};

/* ---------- Liens entre joueurs ---------- */
function fermerLien(id) {
  const p = V.pairs[id]; if (!p) return;
  clearTimeout(p.minuteur);
  try { p.pc.close(); } catch (e) {}
  if (p.audio) { p.audio.srcObject = null; p.audio.remove(); }
  delete V.pairs[id]; delete V.parle[id];
}

function creerLien(id, essai = 0) {
  fermerLien(id);
  const pc = new RTCPeerConnection({ iceServers: serveurs() });
  const p = V.pairs[id] = { pc, essai, audio: null, mesure: null, ok: false, minuteur: 0 };
  if (V.flux) V.flux.getAudioTracks().forEach(t => pc.addTrack(t, V.flux));
  else pc.addTransceiver("audio", { direction: "recvonly" });
  pc.ontrack = e => {
    const flux = e.streams[0] || new MediaStream([e.track]);
    if (!p.audio) {
      p.audio = document.createElement("audio");
      p.audio.autoplay = true; p.audio.playsInline = true; p.audio.setAttribute("aria-hidden", "true");
      document.body.append(p.audio);
    }
    p.audio.srcObject = flux; p.audio.muted = !!V.sourds[id];
    p.audio.play().catch(() => { p.audio.dataset.bloque = "1"; }); // iPhone : repart au prochain toucher
    p.mesure = mesurer(flux);
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "connected") { p.ok = true; clearTimeout(p.minuteur); }
    else if (pc.connectionState === "failed" || pc.connectionState === "closed") relancer(id);
    majVoix();
  };
  // Si le lien n'est pas prêt après un moment (message perdu, réseau capricieux), on recommence.
  p.minuteur = setTimeout(() => { if (V.pairs[id] === p && !p.ok) relancer(id); }, DELAI_LIEN);
  return p;
}

function relancer(id) {
  const p = V.pairs[id]; if (!p || !V.actif) return;
  const essai = p.essai + 1; fermerLien(id);
  if (essai > ESSAIS) return;
  if (moi() < id) offrir(id, essai); else envoyer({ k: "bonjour", pour: id }); // l'autre refera une offre
}

/** Attend que le navigateur ait trouvé ses adresses : on envoie tout en un seul message (pas de rafale de messages). */
const adressesPretes = pc => new Promise(ok => {
  if (pc.iceGatheringState === "complete") return ok();
  const fin = () => { pc.removeEventListener("icegatheringstatechange", verif); ok(); };
  const verif = () => { if (pc.iceGatheringState === "complete") fin(); };
  pc.addEventListener("icegatheringstatechange", verif);
  setTimeout(fin, ATTENTE_ICE);
});

async function offrir(id, essai = 0) {
  const p = creerLien(id, essai), pc = p.pc;
  try {
    await pc.setLocalDescription(await pc.createOffer());
    await adressesPretes(pc);
    if (V.pairs[id] === p) envoyer({ k: "offre", pour: id, d: pc.localDescription.toJSON ? pc.localDescription.toJSON() : { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
  } catch (e) { console.warn("p2t-voix offre", e.message); }
}

async function repondre(id, d) {
  const p = creerLien(id), pc = p.pc;
  try {
    await pc.setRemoteDescription(d);
    if (V.flux && !pc.getSenders().some(s => s.track)) V.flux.getAudioTracks().forEach(t => pc.addTrack(t, V.flux));
    await pc.setLocalDescription(await pc.createAnswer());
    await adressesPretes(pc);
    if (V.pairs[id] === p) envoyer({ k: "reponse", pour: id, d: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
  } catch (e) { console.warn("p2t-voix réponse", e.message); }
}

/** Messages de mise en relation reçus par le salon (voir recevoir() dans salon.js). */
export function voixRecue(m) {
  if (!V.actif || !m || m.de === moi() || (m.pour && m.pour !== moi())) return;
  const id = m.de;
  if (m.k === "bonjour") {
    if (!m.re) envoyer({ k: "bonjour", re: 1, pour: id });             // je réponds « moi aussi je suis là »
    if (moi() < id) offrir(id);                                         // le plus petit identifiant fait l'offre : jamais deux offres croisées
  } else if (m.k === "offre") repondre(id, m.d);
  else if (m.k === "reponse") { const p = V.pairs[id]; if (p && !p.pc.currentRemoteDescription) p.pc.setRemoteDescription(m.d).catch(e => console.warn("p2t-voix", e.message)); }
  else if (m.k === "salut") { fermerLien(id); }
  majVoix();
}

/* ---------- Entrer / sortir de la conversation ---------- */
export async function rejoindre() {
  if (V.actif || !E.code) return;
  V.actif = true; V.muet = false;
  contexte();
  try {
    V.flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    V.micro = true; V.analyseur = mesurer(V.flux);
  } catch (e) {
    V.flux = null; V.micro = false;                                     // micro refusé ou absent : on écoute seulement
    message(e && e.name === "NotAllowedError" ? "Micro refusé : tu écoutes seulement." : "Pas de micro : tu écoutes seulement.");
  }
  envoyer({ k: "bonjour" });
  majVoix();
}

export function quitterVoix(prevenir = true) {
  if (!V.actif) return;
  if (prevenir) envoyer({ k: "salut" });
  Object.keys(V.pairs).forEach(fermerLien);
  if (V.flux) V.flux.getTracks().forEach(t => t.stop());
  V.flux = null; V.micro = false; V.actif = false; V.analyseur = null; V.parle = {};
  majVoix();
}

export function basculerMuet() {
  if (!V.actif || !V.micro) return;
  V.muet = !V.muet;
  V.flux.getAudioTracks().forEach(t => { t.enabled = !V.muet; });
  majVoix();
}

function basculerSourd(id) {
  V.sourds[id] = !V.sourds[id];
  const p = V.pairs[id]; if (p && p.audio) p.audio.muted = V.sourds[id];
  majVoix();
}

/* ---------- Affichage : boutons de la barre + bandeau « qui parle » ---------- */
let note = "", noteJusque = 0;
function message(t) { note = t; noteJusque = Date.now() + 5000; majVoix(); }

function majVoix() {
  const bt = $("voix-btn"), sortie = $("voix-quit"), liste = $("voix-liste");
  if (!bt) return;
  const dansSalon = !!E.code && !!E.S;
  bt.hidden = !dansSalon;
  sortie.hidden = !(dansSalon && V.actif);
  liste.hidden = !(dansSalon && V.actif);
  if (!dansSalon) { if (V.actif) quitterVoix(false); return; }
  bt.textContent = !V.actif ? "🎤 Voix" : !V.micro ? "🎧 Écoute" : V.muet ? "🔇 Muet" : "🎤 Micro";
  bt.setAttribute("aria-pressed", String(V.actif && V.micro && !V.muet));
  bt.classList.toggle("coupe", V.actif && V.muet);
  bt.title = !V.actif ? "Rejoindre le chat vocal du salon" : V.micro ? "Couper ou rallumer ton micro" : "Tu écoutes seulement";
  if (!V.actif) return;
  const ids = [moi(), ...Object.keys(V.pairs)];
  const html = ids.map(id => {
    const j = joueur(id), c = teinte(j ? j.c : 0), soi = id === moi(), lien = soi || (V.pairs[id] && V.pairs[id].ok);
    const etat = soi ? (V.micro ? (V.muet ? " 🔇" : "") : " 🎧") : (V.sourds[id] ? " 🔇" : lien ? "" : " …");
    return `<button class="voix-pion${soi ? " soi" : ""}${V.sourds[id] ? " sourd" : ""}" data-voix="${echap(id)}" style="--c:${c[0]}" ${soi ? "disabled" : `title="Toucher pour couper ou rallumer ce joueur"`}><span class="pion-v" data-p="${echap(id)}">${c[1]}</span> ${echap(j ? j.nom : "?")}${etat}</button>`;
  }).join("") + (note && Date.now() < noteJusque ? `<span class="voix-note">${echap(note)}</span>` : "");
  if (html === liste.dataset.h) return;               // rien n'a changé : on ne touche pas au DOM (le voyant « parle » reste fluide)
  liste.dataset.h = html; liste.innerHTML = html;
  liste.querySelectorAll("[data-voix]:not([disabled])").forEach(b => { b.onclick = () => basculerSourd(b.dataset.voix); });
  Object.entries(V.parle).forEach(([id, v]) => { const e = liste.querySelector(`[data-p="${CSS.escape(id)}"]`); if (e) e.classList.toggle("parle", v); });
}

/** Voyant « parle » : mis à jour souvent, sans toucher au reste de l'affichage. */
function surveiller() {
  if (!V.actif) return;
  const etat = { [moi()]: !V.muet && niveau(V.analyseur) > 0.03 };
  for (const [id, p] of Object.entries(V.pairs)) etat[id] = !V.sourds[id] && niveau(p.mesure) > 0.03;
  for (const [id, v] of Object.entries(etat)) {
    if (!!V.parle[id] !== v) { V.parle[id] = v; const e = document.querySelector(`[data-p="${CSS.escape(id)}"]`); if (e) e.classList.toggle("parle", v); }
  }
}

export function initVoix() {
  $("voix-btn").onclick = () => { if (!V.actif) rejoindre(); else basculerMuet(); };
  $("voix-quit").onclick = () => quitterVoix();
  document.addEventListener("click", () => {
    contexte();
    Object.values(V.pairs).forEach(p => { if (p.audio && p.audio.dataset.bloque) { p.audio.play().then(() => delete p.audio.dataset.bloque).catch(() => {}); } });
  });
  setInterval(surveiller, 140);
  setInterval(majVoix, 1000);
  addEventListener("pagehide", () => quitterVoix());
  majVoix();
}

/** Le joueur quitte le salon : on coupe aussi la voix. */
export const voixQuitteSalon = () => quitterVoix();
