// Mini-réactions : un bouton flottant ouvre 5 images (PNG) ; la réaction s'envoie à tout le salon et flotte à l'écran, avec le nom du joueur.
// POUR REMPLACER PAR LES IMAGES DE LA MASCOTTE : écraser les fichiers de img/reactions/ (PNG carrés, fond transparent, 256 x 256 conseillé),
// ou changer / ajouter une ligne dans REACTIONS ci-dessous (id, nom lu par les lecteurs d'écran, fichier).
import { E } from "./etat.js";
import { $, echap } from "./outils.js";
import { teinte } from "./joueurs.js";
import { jouer, SONS, note } from "./son.js";

SONS.bulle = () => { note(880, 0, 0.07, { type: "triangle", vol: 0.08 }); note(1175, 0.07, 0.1, { type: "triangle", vol: 0.08 }); };

export const REACTIONS = [
  { id: "content", nom: "Content", fichier: "img/reactions/content.png" },
  { id: "triste", nom: "Triste", fichier: "img/reactions/triste.png" },
  { id: "colere", nom: "En colère", fichier: "img/reactions/colere.png" },
  { id: "suspens", nom: "En suspens", fichier: "img/reactions/suspens.png" },
  { id: "gg", nom: "GG", fichier: "img/reactions/gg.png" }
];
const PAUSE_ENVOI = 900, MAX_ECRAN = 12;
let dernier = 0, vus = {}, ouvert = false;
const reduit = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
const parId = id => REACTIONS.find(r => r.id === id);

/** Affiche une réaction qui monte et s'efface. */
function flotter(r, id) {
  const zone = $("reac-zone"); if (!zone || !r) return;
  if (zone.children.length >= MAX_ECRAN) zone.firstChild.remove();
  const p = E.S && E.S.joueurs[id], el = document.createElement("div");
  el.className = "reac-vol"; el.style.setProperty("--x", Math.round(Math.random() * 70 + 5) + "%"); el.style.setProperty("--d", (Math.random() * 14 - 7).toFixed(0) + "deg");
  if (p) el.style.setProperty("--c", teinte(p.c)[0]);
  el.innerHTML = `<img src="${r.fichier}" alt="${echap(r.nom)}" draggable="false"><span>${p ? echap(p.nom) : ""}</span>`;
  zone.appendChild(el); setTimeout(() => el.remove(), reduit() ? 1800 : 2800);
}

/** Message reçu d'un autre joueur (appelé par salon.js). */
export function reactionRecue(m) {
  if (!m || m.de === E.moi.id || !parId(m.r)) return;
  const t = Date.now(); if (t - (vus[m.de] || 0) < 500) return;            // pas de mitraillette
  vus[m.de] = t; flotter(parId(m.r), m.de); jouer("bulle");
}
function envoyer(id) {
  const t = Date.now(); if (t - dernier < PAUSE_ENVOI || !E.canal) return;
  dernier = t; flotter(parId(id), E.moi.id); jouer("bulle");
  E.canal.envoyer({ t: "react", de: E.moi.id, r: id });
  basculer(false);
}
function basculer(o) {
  ouvert = o; const tiroir = $("reac-tiroir"), bt = $("reac-btn"); if (!tiroir) return;
  tiroir.hidden = !o; bt.setAttribute("aria-expanded", String(o));
}

export function initReactions() {
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "css/reactions.css"; document.head.appendChild(css);
  const boite = document.createElement("div"); boite.id = "reac"; boite.hidden = true;
  boite.innerHTML = `<div id="reac-zone" aria-hidden="true"></div>
  <div id="reac-tiroir" hidden role="group" aria-label="Réactions">${REACTIONS.map(r => `<button type="button" data-r="${r.id}" aria-label="${echap(r.nom)}" title="${echap(r.nom)}"><img src="${r.fichier}" alt="" draggable="false"></button>`).join("")}</div>
  <button type="button" id="reac-btn" aria-label="Envoyer une réaction" aria-expanded="false" aria-controls="reac-tiroir"><img src="${REACTIONS[0].fichier}" alt="" draggable="false"></button>`;
  document.body.appendChild(boite);
  $("reac-btn").onclick = () => basculer(!ouvert);
  boite.querySelectorAll("[data-r]").forEach(b => { b.onclick = () => envoyer(b.dataset.r); });
  document.addEventListener("pointerdown", e => { if (ouvert && !e.target.closest("#reac-tiroir, #reac-btn")) basculer(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && ouvert) basculer(false); });
  // visible seulement dans un salon
  setInterval(() => { const dedans = !!(E.code && E.S && E.canal); if (boite.hidden === dedans) { boite.hidden = !dedans; if (!dedans) basculer(false); } }, 400);
}
