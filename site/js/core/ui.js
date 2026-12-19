// Affichage : écrans communs (accueil, salon, pause, attente) et délégation de l'écran de jeu au jeu en cours.
import { E, hote, jeu, jeuxDe } from "./etat.js";
import { REGLES as R, EN_LIGNE, ecrire } from "./reglages.js";
import { $, echap, hasard, pseudo, clic } from "./outils.js";
import { ouvrirSuggestion } from "./suggestions.js";
import { pion, nom, ligne } from "./joueurs.js";
import { JEUX } from "../jeux/registre.js";
import { entrer, quitter, commencer, suivante, agir, basculer, retourSalon, changerJeu, rejouerSerie } from "./salon.js";
import { vueSalon, blocFin, vueSerie, sonSerie } from "./serie.js";
import { jouer, basculerSon, sonActif, suspense, arreterSuspense } from "./son.js";
import { pluie, secouer } from "./anim.js";

const app = $("app");
let dessin = "", derniereCle = "", vu = {};

const AIDE_COMMUNE = `<li><b>Pause</b> : elle arrête le jeu pour tout le monde. 2 pauses par joueur, 2 minutes maximum. Reprise par celui qui l'a demandée ou par l'hôte.</li>
<li>Coupure ? Reviens avec le même appareil : ta place est gardée 90 secondes et ton score reste.</li>`;
const AIDE_SALON = `<li><b>Un salon dure 5 parties</b>, de 2 à 5 joueurs. L'hôte invite avec le code ou le lien.</li>
<li><b>Salon coop</b> : on joue tous ensemble. Il faut <b>3 victoires sur 5</b> pour gagner la série, avec une grande fête à la clé.</li>
<li><b>Salon versus</b> : chacun pour soi. Le gagnant de chaque partie marque <b>1 point</b>. À la fin, <b>podium</b> (les ex æquo se partagent la marche).</li>
<li>Les <b>gages et récompenses</b> gagnés restent affichés pendant toute la vie du salon.</li>
<li>Pendant les 5 dernières secondes d'une question, la musique de suspense se lance.</li>`;

/** Un écran « .plein-ecran » prend toute la hauteur restante (sous la barre et le bandeau) pour tenir sans défilement. */
function ajusterEcran() {
  const e = app.querySelector(".plein-ecran");
  if (!e) return;
  e.style.height = "auto"; // on mesure sa position réelle
  const haut = e.getBoundingClientRect().top + scrollY;
  e.style.height = Math.max(380, innerHeight - haut - 20) + "px";
}
addEventListener("resize", ajusterEcran);

/** Redessine l'écran seulement s'il a changé. Le chrono se met à jour sans tout redessiner (sinon des touchers se perdent). */
function peindre(html, lier, cle, reste) {
  const sans = html.replace(/<h2 id="temps">\d+ s<\/h2>/, "").replace(/<b class="rebours">\d+<\/b>/g, "");
  if (sans !== dessin) {
    app.classList.toggle("entre", cle !== derniereCle); // l'animation d'entrée ne joue que pour un nouvel écran
    derniereCle = cle; dessin = sans;
    app.innerHTML = html;
    if (lier) lier();
  }
  ajusterEcran();
  if (reste !== undefined) {
    const t = $("temps");
    if (t) { t.textContent = reste + " s"; t.classList.toggle("urgent", reste <= 5 && reste > 0); }
    document.querySelectorAll(".rebours").forEach(e => { e.textContent = reste; });
  }
}

/** Sons et effets quand l'écran change (nouvelle manche, résultats, fin, pause). */
function transitions(S, j, reste) {
  const g = jeu(), etape = `${S.jeu}|${S.phase}|${S.i}|${S.chance ? 1 : 0}`;
  if (j.joue) {
    if (!!S.pause !== !!vu.pause) jouer(S.pause ? "pause" : "reprise");
    else if (etape !== vu.etape && !S.pause && !S.attente) {
      if (S.phase === "question") jouer("debut");
      else if (S.phase === "reveal") {
        const s = g.sonReveal ? g.sonReveal(S, E.moi) : "revele";
        jouer(s); if (s === "rate" || s === "trappe") secouer();
        if (g.effetReveal) g.effetReveal(S, E.moi);
      } else if (S.phase === "fin") {
        const f = g.sonFin ? g.sonFin(S, E.moi) : { son: "fanfare" };
        jouer(f.son); if (f.pluie) pluie(f.pluie);
      } else if (S.phase === "serie") {
        const f = sonSerie(S, E.moi);
        jouer(f.son); if (f.pluie) pluie(f.pluie, 60);
      }
    }
  }
  // Musique de suspense pendant les 5 dernières secondes (arrêtée par la pause, la validation de tous ou la fin du temps).
  const tension = !g.sansSuspense && S.phase === "question" && !S.pause && !S.attente && j.joue && reste > 0 && reste <= 5;
  if (tension && !vu.tension) suspense(reste); else if (!tension && vu.tension) arreterSuspense();
  vu.tension = tension; document.body.classList.toggle("tension", tension);
  vu.etape = etape; vu.pause = !!S.pause; vu.reste = reste;
  if (g.surRendu) g.surRendu(S);
}

function vueAccueil() {
  return `<h1 class="logo">Plein<span>2</span>trucs</h1><p>Un tiroir en bazar rempli de jeux, de 2 à 5 joueurs.</p>
  <div class="carte"><p>Tu es</p><h2>${echap(E.moi.nom)}</h2>${E.moi.essais > 0 ? `<button id="relance">Changer de pseudo (${E.moi.essais})</button>` : ""}</div>
  <p>Crée un salon : il dure 5 parties.</p>
  <button class="fort gros" id="creer-coop">Salon coop<small>Tous ensemble : 3 victoires sur 5 pour gagner</small></button>
  <button class="fort gros versus" id="creer-versus">Salon versus<small>Chacun pour soi : 1 point par partie, podium à la fin</small></button>
  <input id="code" maxlength="12" placeholder="PATATE-42" aria-label="Code du salon" value="${echap(E.invite)}">
  <button id="rejoindre">Rejoindre avec ce code</button>
  ${E.message ? `<p class="fluo">${echap(E.message)}</p>` : ""}
  <a href="solo.html">Jouer seul au Juste Pif</a>
  <button id="suggere">💡 Suggérer un jeu ou une modification</button>`;
}
const nouveauCode = () => hasard(["PATATE", "BANANE", "MOUFLE", "CACTUS", "NOUGAT", "BIDULE"]) + "-" + (10 + Math.floor(Math.random() * 90));
function liensAccueil() {
  clic("relance", () => { E.moi.nom = pseudo(); E.moi.essais--; ecrire("p2t-moi", E.moi); rendre(); });
  clic("suggere", ouvrirSuggestion);
  clic("creer-coop", () => entrer(nouveauCode(), true, "coop"));
  clic("creer-versus", () => entrer(nouveauCode(), true, "versus"));
  clic("rejoindre", () => {
    const c = $("code").value.trim().toUpperCase().replace(/\s+/g, "-");
    if (/^[A-Z]+-\d\d$/.test(c)) entrer(c, false);
    else { E.invite = c; E.message = "Un code ressemble à PATATE-42."; rendre(); }
  });
}
function inviter() {
  const lien = location.href.split(/[?#]/)[0] + "?salon=" + E.code;
  const b = $("inviter");
  (async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Plein2trucs", url: lien });
      else { await navigator.clipboard.writeText(lien); b.textContent = "Lien copié !"; }
    } catch (e) { b.textContent = lien; }
  })();
}
/** Boutons présents dans plusieurs écrans. */
function liensCommuns() {
  clic("ok", basculer); clic("reprise", () => agir("reprendre")); clic("sortir", quitter);
  clic("go", commencer); clic("changer", () => changerJeu(jeuxDe(E.S.regle).map(g => g.id))); clic("suite", suivante);
  clic("retour", retourSalon); clic("inviter", inviter); clic("rejouer", rejouerSerie);
}

export function rendre() {
  const S = E.S, bandeau = $("bandeau"), pb = $("pause-btn");
  const perdu = S && (!E.connecte || (!hote() && Date.now() - E.recu > R.COUPE));
  bandeau.hidden = EN_LIGNE ? !perdu : false;
  bandeau.textContent = perdu ? "Reconnexion..."
    : !(window.P2T_CONFIG && window.P2T_CONFIG.url) ? "Mode essai : config.js introuvable, les joueurs ne se voient qu'entre onglets de ce navigateur"
    : !window.supabase ? "Mode essai : la bibliothèque de connexion n'a pas pu se charger (réseau ou bloqueur de pub ?). Recharge la page."
    : "Mode essai : seulement entre onglets de ce navigateur";
  const j = S && S.joueurs[E.moi.id];
  pb.hidden = !(j && j.joue && !S.pause && !S.attente && (S.phase === "question" || S.phase === "reveal"));
  if (!pb.hidden) { pb.textContent = `Pause (${j.pauses})`; pb.disabled = j.pauses < 1; }

  if (!E.code) { if (vu.tension) arreterSuspense(); document.body.classList.remove("tension"); vu = {}; return peindre(vueAccueil(), liensAccueil, "accueil"); }
  if (!S) return peindre(`<h2>${E.connecte ? `On cherche le salon ${echap(E.code)}...` : "Connexion au serveur..."}</h2><p>Quelques secondes, le temps que le téléphone se réveille.</p><button id="sortir">Annuler</button>`, liensCommuns, "recherche");
  if (!j) return peindre(`<h2>On te prépare un coussin...</h2>`, null, "coussin");

  const reste = Math.max(0, Math.ceil((hote() ? E.fin - Date.now() : (S.pause ? S.reste : E.fin - Date.now())) / 1000));
  const tous = Object.entries(S.joueurs).filter(([, p]) => !p.parti).sort((a, b) => b[1].score - a[1].score || a[1].ordre - b[1].ordre);
  transitions(S, j, reste);

  let html = "", cle = S.phase, lier = liensCommuns;
  if (S.phase === "salon") {
    html = vueSalon(S, tous, hote(), JEUX[S.jeu], jeuxDe(S.regle));
  } else if (S.phase === "serie") {
    html = vueSerie(S, hote());
  } else if (S.attente) {
    cle = "attente";
    html = `<h2>En attente d'un autre joueur</h2><p>Le jeu est figé 2 minutes au maximum.</p><p class="fluo">Code : ${echap(E.code)}</p><button id="sortir">Quitter</button>`;
  } else if (S.pause) {
    cle = "pause";
    const qui = S.joueurs[S.pause.par];
    html = `<h1>Pause</h1><div class="carte"><p>${qui ? pion(qui.c) + echap(qui.nom) : "Un joueur"} a figé le temps.</p><p>Le jeu est caché pour tout le monde. Pas de triche !</p></div>
    <p>Reprise automatique dans 2 minutes au plus.</p>
    ${S.pause.par === E.moi.id || hote() ? `<button class="fort" id="reprise">Reprendre</button>` : "<p>En attente de la reprise...</p>"}`;
  } else if (!j.joue) {
    cle = "spectateur";
    html = `<h2>Partie en cours</h2><p>Tu joueras à la prochaine. Installe-toi !</p><button id="sortir">Quitter</button>`;
  } else {
    const g = jeu(), c = { S, j, tous, reste, hote: hote() };
    html = S.phase === "question" ? g.vueQuestion(c) : S.phase === "reveal" ? g.vueReveal(c) : g.vueFin(c) + blocFin(S, hote());
    cle = `${S.jeu}|${S.phase}|${S.i}|${S.chance ? 1 : 0}`;
    lier = () => { liensCommuns(); if (g.lier) g.lier(c); };
  }
  peindre(html, lier, cle, reste);
}

export function initUI() {
  E.rendre = rendre;
  $("pause-btn").onclick = () => agir("pause");
  $("aide").onclick = () => {
    const S = E.S, enJeu = S && !S.attente && ["question", "reveal", "fin"].includes(S.phase);
    const g = S && JEUX[S.jeu];
    $("regles-titre").textContent = enJeu ? "Comment jouer : " + g.nom : "Comment ça marche ?";
    $("aide-liste").innerHTML = enJeu ? g.aide + (g.conseil ? `<li>💡 ${echap(g.conseil)}</li>` : "") + AIDE_COMMUNE : AIDE_SALON + (S && S.phase === "salon" ? `<li><b>Prochain jeu : ${g.nom}</b></li>${g.aide}${g.conseil ? `<li>💡 ${echap(g.conseil)}</li>` : ""}` : "") + AIDE_COMMUNE;
    $("regles").showModal();
  };
  $("fermer").onclick = () => $("regles").close();
  const majSon = () => { const b = $("son"); b.setAttribute("aria-pressed", String(sonActif())); b.textContent = "Son : " + (sonActif() ? "oui" : "non"); };
  $("son").onclick = () => { basculerSon(); majSon(); };
  majSon();
}
