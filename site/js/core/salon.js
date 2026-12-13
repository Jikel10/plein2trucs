// Logique du salon, commune à tous les jeux : joueurs, pause, coupures, relais d'hôte, déroulement des manches.
// Tout ce qui est propre à un jeu est délégué à l'objet du jeu (voir js/jeux/_modele.js).
import { E, hote, places, actifs, jeu, jeuxDe } from "./etat.js";
import { hasard } from "./outils.js";
import { REGLES as R, lire, ecrire, effacer } from "./reglages.js";
import { ouvrir } from "./reseau.js";
import { libre } from "./joueurs.js";
import { voixRecue, quitterVoix } from "./voix.js";
import { reactionRecue } from "./reactions.js";

/* ---------- Messages ---------- */
/** Signe de vie + ce que le joueur a saisi. L'hôte se traite lui-même. */
export function signe(extra) {
  if (!E.canal) return;
  const m = { t: "signe", id: E.moi.id, nom: E.moi.nom, manche: E.brouillon.m, rep: E.brouillon.rep, ok: E.brouillon.ok, ...extra };
  ecrire("p2t-brouillon", { code: E.code, ...E.brouillon });
  E.canal.envoyer(m);
  if (hote()) traiter(m);
}

/** L'hôte envoie l'état à tout le salon. Les réponses des autres restent cachées pendant la question. */
export function diffuser() {
  if (!hote()) return;
  const S = E.S;
  S.n++;
  S.reste = S.pause ? S.pause.reste : Math.max(0, E.fin - Date.now());
  const publique = S.phase === "question"
    ? { ...S, joueurs: Object.fromEntries(Object.entries(S.joueurs).map(([id, j]) => [id, { ...j, rep: "" }])) }
    : S;
  E.canal.envoyer({ t: "etat", S: publique });
  ecrire("p2t-etat-" + E.code, S);
  E.rendre();
}

/** Réponse par défaut aux messages d'un joueur : un champ texte (rep) et une validation (ok). */
function actionReponse(S, j, m) {
  if (!/^\d{0,6}$/.test(m.rep)) return false;
  if (j.rep === m.rep && j.ok === !!m.ok) return false;
  const avant = j.ok;
  j.rep = m.rep; j.ok = !!m.ok;
  return avant !== j.ok;
}

export function traiter(m) {
  if (!m || typeof m !== "object") return;
  if (m.t === "etat") {
    const Et = m.S, S = E.S;
    if (S && (Et.epoque < S.epoque || (Et.epoque === S.epoque && Et.n <= S.n))) return;
    if (S && hote() && Et.hote !== E.moi.id && Et.epoque === S.epoque && E.moi.id < Et.hote) return;
    E.S = Et; E.recu = Date.now(); E.vus[Et.hote] = Date.now(); E.fin = Date.now() + Et.reste;
    suivreManche(); E.rendre(); return;
  }
  if (typeof m.id !== "string") return;
  E.vus[m.id] = Date.now();
  if (!hote()) return;
  const S = E.S;
  let j = S.joueurs[m.id], change = false;
  if (!j) {
    if (places().length >= R.MAX) { E.canal.envoyer({ t: "plein", pour: m.id }); return; }
    j = S.joueurs[m.id] = { c: libre(S, m.id), nom: String(m.nom).slice(0, 30), score: 0, ordre: S.suivant++, pauses: 2, joue: S.phase === "salon", rep: "", ok: false, la: true, parti: false };
    change = true;
  }
  if (!j.la || j.parti) {
    if (j.parti) { if (places().length >= R.MAX) return; j.c = libre(S, m.id); }
    j.la = true; j.parti = false; change = true;
  }
  if (S.phase === "question" && !S.pause && j.joue && m.manche === S.i) {
    if ((jeu().action || actionReponse)(S, j, m)) change = true;
  }
  if (m.action === "pause" && !S.pause && (S.phase === "question" || S.phase === "reveal") && j.joue && j.pauses > 0) {
    j.pauses--; S.pause = { par: m.id, reste: Math.max(0, E.fin - Date.now()), depuis: Date.now() }; change = true;
  }
  if (m.action === "reprendre" && S.pause && (m.id === S.pause.par || m.id === S.hote)) { reprendre(); change = true; }
  if (m.action || change || !(S.connu && S.connu[m.id])) { (S.connu || (S.connu = {}))[m.id] = 1; diffuser(); }
}

export function recevoir(m) {
  if (m && m.t === "voix") { voixRecue(m); return; }
  if (m && m.t === "react") { reactionRecue(m); return; }
  if (m && m.t === "plein") {
    if (m.pour === E.moi.id) { quitter(); E.message = "Salon complet : 5 coussins, 5 joueurs."; E.rendre(); }
    return;
  }
  traiter(m);
}

/* ---------- Déroulement (appliqué par l'hôte) ---------- */
function reprendre() { E.fin = Date.now() + Math.max(3000, E.S.pause.reste); E.S.pause = null; }

/** Une série = les parties d'un salon (R.PARTIES). Elle garde les résultats, les points (versus) et les gages et récompenses. */
export const nouvelleSerie = () => ({ total: R.PARTIES, n: 0, resultats: [], pts: {}, effets: [] });

/** Enregistre la partie qui vient de finir : victoire coop, point versus, gages et récompenses. Une partie interrompue ne compte pas. */
function cloturer() {
  const S = E.S, g = jeu(), se = S.serie;
  if (S.abandon) return;
  const joueurs = places().filter(([, j]) => j.joue), r = { jeu: S.jeu };
  if (S.regle === "coop") r.gagne = !!g.gagne(S);
  else {
    const sc = joueurs.map(([, j]) => j.score), haut = Math.max(...sc), bas = Math.min(...sc);
    r.gagnants = haut === bas ? [] : joueurs.filter(([, j]) => j.score === haut).map(([id]) => id); // égalité parfaite : personne ne marque
    r.gagnants.forEach(id => { se.pts[id] = (se.pts[id] || 0) + 1; });
  }
  se.resultats.push(r); se.n++;
  (g.effets ? g.effets(S) : []).forEach(e => se.effets.push({ ...e, n: se.n, jeu: g.nom }));
}

export function commencer() {
  const S = E.S, g = jeu();
  if (S.serie.n >= S.serie.total) return;
  S.ids = g.preparer(S);
  places().forEach(([, j]) => { j.joue = true; j.score = 0; j.pauses = 2; });
  S.i = 0; S.abandon = false;
  manche();
}

function manche() {
  const S = E.S, g = jeu();
  Object.values(S.joueurs).forEach(j => { j.rep = ""; j.ok = false; });
  S.phase = "question"; S.pause = null; S.attente = 0; S.fini = false;
  E.fin = Date.now() + g.duree(S) * 1000;
  if (g.nouvelleManche) g.nouvelleManche(S);
  suivreManche(); diffuser();
}

function reveler() {
  const S = E.S;
  jeu().reveler(S);
  S.phase = "reveal"; E.fin = Date.now() + R.REVEL;
  diffuser();
}

export function suivante() {
  const S = E.S, g = jeu();
  const defaut = () => (S.i + 1 < g.manches ? (S.i++, "manche") : "fin");
  const r = g.suivante ? g.suivante(S) : defaut();
  if (r === "fin") { S.phase = "fin"; cloturer(); diffuser(); } else manche();
}

/** Boucle de l'hôte : présence des joueurs, attente, fin de chrono. */
function arbitrer() {
  const S = E.S, t = Date.now();
  let change = false;
  for (const [id, j] of Object.entries(S.joueurs)) {
    const silence = t - (E.vus[id] || 0), la = id === E.moi.id || silence < R.COUPE;
    if (j.la !== la) { j.la = la; change = true; }
    if (!j.parti && id !== E.moi.id && silence > R.PLACE) { j.parti = true; change = true; }
  }
  const enJeu = S.phase === "question" || S.phase === "reveal";
  if (enJeu && actifs().length < 2) {
    if (!S.attente) { S.attente = t; S.gel = Math.max(0, E.fin - t); change = true; }
    if (t - S.attente > R.PAUSE_MAX) { S.phase = "fin"; S.abandon = true; S.attente = 0; S.pause = null; change = true; }
    E.fin = t + S.gel;
  } else if (S.attente) { S.attente = 0; E.fin = t + Math.max(3000, S.gel); change = true; }
  if (enJeu && !S.attente) {
    if (S.pause) { if (t - S.pause.depuis > R.PAUSE_MAX) { reprendre(); change = true; } }
    else if (S.phase === "question") {
      const a = actifs(), g = jeu();
      if (g.tic && g.tic(S, t)) change = true;   // jeux en temps réel : l'hôte fait avancer la simulation
      if (S.fini || t > E.fin + R.MARGE || (a.length && a.every(([, j]) => j.ok))) return reveler();
    } else if (t > E.fin) return suivante();
  }
  if (change) diffuser();
}

/** Relais : si l'hôte se tait, le joueur connecté le plus ancien prend sa place. */
function relayer() {
  const S = E.S;
  if (!S || hote() || !E.connecte) return;
  const t = Date.now();
  if (t - E.recu < R.RELAIS) return;
  const candidats = Object.entries(S.joueurs)
    .filter(([id]) => id !== S.hote && (id === E.moi.id || t - (E.vus[id] || 0) < R.COUPE))
    .sort((a, b) => a[1].ordre - b[1].ordre);
  if (!candidats[0] || candidats[0][0] !== E.moi.id) return;
  S.hote = E.moi.id; S.epoque++; E.fin = t + S.reste;
  if (S.pause) { S.pause.reste = S.reste; S.pause.depuis = t; }
  Object.keys(S.joueurs).forEach(id => { if (!E.vus[id]) E.vus[id] = t - R.COUPE; });
  diffuser();
}

/* ---------- Côté joueur ---------- */
/** Remet à zéro ce que je saisis quand une nouvelle manche commence (ou le retrouve après un rechargement). */
export function suivreManche() {
  const S = E.S;
  if (S.phase === "question" && E.brouillon.m !== S.i) {
    const j = S.joueurs[E.moi.id];
    const g = lire("p2t-brouillon");
    E.brouillon = g && g.code === E.code && g.m === S.i ? { m: S.i, rep: g.rep, ok: g.ok } : { m: S.i, rep: j ? j.rep : "", ok: false };
  }
  if (S.phase === "salon" || S.phase === "fin") { E.brouillon = { m: -1, rep: "", ok: false }; effacer("p2t-brouillon"); }
}

/** regle : "coop" (tous ensemble) ou "versus" (chacun pour soi), choisie à la création du salon. */
export function entrer(salon, creer, regle = "coop") {
  E.code = salon; E.S = null; E.vus = {}; E.recu = Date.now(); E.message = "";
  E.canal = ouvrir(E.code, recevoir);
  ecrire("p2t-salon", E.code);
  let sauve = lire("p2t-etat-" + E.code);
  if (sauve && !sauve.serie) sauve = null; // état d'une ancienne version : on l'ignore
  const debut = Date.now();
  let envoi = 0;
  E.boucles = [setInterval(() => {
    const t = Date.now();
    if (!E.S) {
      if (E.connecte && t - envoi > 700) { signe(); envoi = t; }
      // Le délai de recherche ne court qu'une fois la connexion prête (la 1re connexion d'un téléphone peut prendre plusieurs secondes).
      if (!E.connecte && t - debut > 25000) {
        quitter(); E.message = "Connexion impossible. Vérifie ton réseau puis réessaie."; E.rendre();
      } else if (E.connecte && t - E.depuis > (creer ? 1200 : 5000)) {
        if (creer || (sauve && sauve.hote === E.moi.id)) {
          E.S = sauve && !creer ? sauve : { hote: E.moi.id, epoque: 1, n: 0, phase: "salon", regle, jeu: hasard(jeuxDe(regle)).id, serie: nouvelleSerie(), suivant: 1,
            joueurs: { [E.moi.id]: { c: 0, nom: E.moi.nom, score: 0, ordre: 0, pauses: 2, joue: true, rep: "", ok: false, la: true, parti: false } } };
          if (sauve && !creer) { E.S.epoque++; E.fin = t + E.S.reste; suivreManche(); }
          diffuser();
        } else {
          quitter();
          E.message = "Salon introuvable. Vérifie le code (ou demande à l'hôte de rester sur son écran).";
          E.rendre();
        }
      }
      return;
    }
    if (t - envoi > R.PING) { signe(); envoi = t; if (hote()) diffuser(); }
    if (hote()) arbitrer(); else relayer();
    if (E.S.phase === "question" && !E.S.pause && !E.S.attente && !hote() && t >= E.fin && E.brouillon.envoiFinal !== E.S.i) {
      E.brouillon.envoiFinal = E.S.i; signe();
    }
    E.rendre();
  }, 200)];
  E.rendre();
}

export function quitter() {
  quitterVoix(true);
  E.boucles.forEach(clearInterval);
  if (E.canal) E.canal.fermer();
  E.canal = null; E.code = null; E.S = null;
  effacer("p2t-salon");
  E.rendre();
}

export const agir = action => signe({ action });
/** Valider / modifier ma réponse. */
export function basculer() {
  const S = E.S;
  if (!S || S.pause || S.attente) return;
  E.brouillon.ok = !E.brouillon.ok; signe(); E.rendre();
}
/** Après une partie : partie suivante (autre jeu du même type de salon), ou bilan de la série si c'était la dernière. */
export function retourSalon() {
  const S = E.S;
  if (S.serie.n >= S.serie.total) S.phase = "serie";
  else {
    S.phase = "salon";
    const l = jeuxDe(S.regle).map(g => g.id);
    if (l.length > 1 && !S.abandon) S.jeu = l[(l.indexOf(S.jeu) + 1) % l.length];
  }
  places().forEach(([, p]) => { p.joue = true; });
  suivreManche(); diffuser();
}
/** Nouvelle série dans le même salon : on repart de zéro (résultats, points, gages et récompenses). */
export function rejouerSerie() {
  const S = E.S;
  S.serie = nouvelleSerie(); S.phase = "salon"; S.abandon = false;
  places().forEach(([, p]) => { p.joue = true; p.score = 0; });
  suivreManche(); diffuser();
}
export function changerJeu(ids) {
  const k = ids.indexOf(E.S.jeu);
  E.S.jeu = ids[(k + 1) % ids.length];
  diffuser();
}
