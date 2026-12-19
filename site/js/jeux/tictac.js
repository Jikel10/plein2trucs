// Tic Tac (versus) : un nombre de secondes s'affiche, un « TOP » part, et chacun doit appuyer sur STOP pile à ce moment-là.
// Pas de chrono visible, pas de musique de suspense : il faut compter dans sa tête. Le chrono est mesuré sur chaque appareil.
import { E } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $, echap, melange } from "../core/outils.js";
import { ligne, rebours, pastilles, pion, teinte } from "../core/joueurs.js";
import { jouer, SONS, note } from "../core/son.js";

Object.assign(SONS, { compte: () => note(700, 0, 0.12, { type: "triangle", vol: 0.16 }), top: () => { note(988, 0, 0.12, { type: "square", vol: 0.1 }); note(1318, 0.08, 0.3, { type: "square", vol: 0.1 }); } });
const COMPTE = 3;                                   // compte à rebours avant le TOP (secondes)
const MARGE_PERDU = 10000;                        // plus de 10 s d'écart : manche perdue
const sec = ms => (ms / 1000).toFixed(2).replace(".", ",") + " s";
const ecart = d => (d > 0 ? "+" : d < 0 ? "−" : "") + (Math.abs(d) / 1000).toFixed(2).replace(".", ",") + " s";
const verdict = d =>
  d === null ? "pas de STOP" : d > MARGE_PERDU ? "perdu : trop loin" :
  d <= 50 ? "PILE POIL !" : d <= 200 ? "chirurgical" : d <= 500 ? "pas mal" : d <= 1500 ? "hum..." : d <= 3000 ? "horloge cassée" : "tu dormais ?";

const tictac = {
  id: "tictac", nom: "Tic Tac", resume: "Arrête le temps à la seconde près, sans chrono.", mode: "versus", manches: 6,
  css: "css/jeux/tictac.css",
  sansSuspense: true,                               // pas de musique ni d'écran qui bat : ça donnerait l'heure !
  conseil: "🤫 Silence total : ne compte pas à voix haute, ne tape pas du pied et n'écoute pas les autres, ça donnerait l'heure. Fais le chrono dans ta tête.",
  aide: `<li>De 2 à 5 joueurs. 6 manches.</li>
<li>Un <b>nombre de secondes</b> s'affiche, un petit compte à rebours <b>3, 2, 1</b> te laisse te préparer, puis <b>TOP</b> : le chrono part, mais <b>personne ne le voit</b> (il n'y a aucun bruit ni indice).</li>
<li>Appuie sur <b>STOP</b> quand tu penses que ce nombre de secondes s'est écoulé. Compte dans ta tête, tape du pied, chante...</li>
<li>Le plus proche gagne <b>1 point</b> (ex æquo : chacun son point). Plus de 10 secondes d'écart, ou pas de STOP : manche perdue.</li>
<li>Le plus haut score après 6 manches gagne la partie (1 point pour la série). Clavier : Espace ou Entrée = STOP.</li>`,

  preparer() { return melange(15).slice(0, tictac.manches).map(n => n + 1); },   // les nombres à viser, de 1 à 15
  duree(S) { return COMPTE + S.ids[S.i] + MARGE_PERDU / 1000; },
  /** Le STOP d'un joueur : le temps mesuré sur son appareil (en millisecondes). */
  action(S, j, m) {
    if (m.action !== "stop" || j.ok) return false;
    const ms = Math.round(Number(m.ms));
    if (!(ms >= 0 && ms <= 999999)) return false;
    j.rep = String(ms); j.ok = true; return true;
  },
  reveler(S) {
    const cible = S.ids[S.i] * 1000;
    const lignes = Object.entries(S.joueurs).filter(([, j]) => j.joue && (j.la || j.rep !== "")).map(([id, j]) => {
      const ms = j.rep === "" ? null : Number(j.rep);
      return { id, c: j.c, nom: j.nom, ms, diff: ms === null ? null : ms - cible, d: ms === null ? null : Math.abs(ms - cible) };
    });
    const bons = lignes.filter(l => l.d !== null && l.d <= MARGE_PERDU), min = Math.min(...bons.map(l => l.d));
    lignes.forEach(l => { l.gagne = bons.length > 0 && l.d !== null && l.d <= MARGE_PERDU && l.d === min; if (l.gagne) S.joueurs[l.id].score++; });
    lignes.sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9));
    S.revele = { cible: S.ids[S.i], lignes };
  },

  vueQuestion({ S, j, tous }) {
    const n = S.ids[S.i], b = E.brouillon;
    return `<div class="haut"><span>Manche ${S.i + 1} sur ${tictac.manches}</span><span>${j.score} point(s)</span></div>
    <div class="carte tt-carte"><p>Arrête le temps à</p><div class="tt-nombre">${n}</div><p>seconde${n > 1 ? "s" : ""}</p></div>
    <button class="tt-stop" id="stop" ${b.ok ? "disabled" : ""}>${b.ok ? "Verrouillé ✓" : "Prépare-toi..."}</button>
    ${pastilles(tous)}
    <p class="tt-aide">${b.ok ? "Chut... attends les autres." : "Aucun chrono : compte dans ta tête !"}</p>`;
  },
  vueReveal({ S, reste, hote }) {
    const r = S.revele, max = r.cible + MARGE_PERDU / 1000, pos = s => Math.max(0, Math.min(100, s / max * 100));
    return `<h2>C'était ${r.cible} seconde${r.cible > 1 ? "s" : ""}</h2>
    <div class="tt-regle" aria-hidden="true"><i class="tt-cible" style="left:${pos(r.cible)}%"><b>${r.cible} s</b></i>
      ${r.lignes.filter(l => l.ms !== null).map(l => `<span class="tt-pion" style="--c:${teinte(l.c)[0]};left:${pos(l.ms / 1000)}%">${teinte(l.c)[1]}</span>`).join("")}</div>
    ${r.lignes.map(l => ligne((l.gagne ? "★ " : "") + pion(l.c) + echap(l.nom) + (l.id === E.moi.id ? " (toi)" : ""),
      l.ms === null ? verdict(null) : `${sec(l.ms)} (${ecart(l.diff)}) · ${verdict(l.d)}`, l.gagne ? "fluo" : "", l.c)).join("")}
    <p>★ : le plus proche, +1 point</p>
    ${hote ? `<button class="fort" id="suite">${S.i + 1 < tictac.manches ? "Manche suivante" : "Voir le classement"}</button>` : ""}
    <p>Suite automatique dans ${rebours(reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    const cl = tous.filter(([, p]) => p.joue), haut = Math.max(...cl.map(([, p]) => p.score)), bas = Math.min(...cl.map(([, p]) => p.score));
    return `<h1>${S.abandon ? "Partie interrompue" : "Le verdict du tic-tac"}</h1>
    ${cl.map(([id, p]) => ligne((p.score === haut && haut !== bas && !S.abandon ? '<span class="couronne" aria-hidden="true">♛</span> ' : "") + pion(p.c) + echap(p.nom) + (id === E.moi.id ? " (toi)" : ""), `${p.score} point(s)`, "", p.c)).join("")}
    ${S.abandon ? "" : haut === bas ? "<p class='fluo'>Égalité parfaite : personne ne marque le point de la série.</p>" : "<p>Le point de la série va au plus haut score.</p>"}`;
  },
  effets(S) {
    const cl = Object.entries(S.joueurs).filter(([, p]) => p.joue), sc = cl.map(([, p]) => p.score), haut = Math.max(...sc), bas = Math.min(...sc);
    if (haut === bas) return [];
    const de = v => cl.filter(([, p]) => p.score === v).map(([id]) => id);
    return [{ type: "recompense", titre: "Horloge Interne", texte: "ton cœur bat à la seconde près : tu peux dire « il est pile l'heure » quand tu veux", ids: de(haut) },
            { type: "gage", titre: "Montre Cassée", texte: "dis « attends, une seconde » avant chaque phrase jusqu'à la fin de la prochaine partie", ids: de(bas) }];
  },

  lier() { const b = $("stop"); if (b) b.onpointerdown = e => { e.preventDefault(); stop(); }; },
  surTouche(e) { if (e.key === " " || e.key === "Enter") { e.preventDefault(); stop(); } },
  /** Compte à rebours 3, 2, 1 puis « TOP » : le chrono local part au TOP. La pause fige aussi ce chrono. */
  surRendu(S) {
    const m = tictac.memo || (tictac.memo = {});
    if (S.phase !== "question" || S.jeu !== "tictac") { m.cle = null; clearInterval(m.iv); return; }
    const gele = !!(S.pause || S.attente), cle = S.serie.n + "-" + S.i;
    if (m.cle !== cle) {
      m.cle = cle; m.t0 = performance.now() + COMPTE * 1000; m.gel = 0; m.restant = COMPTE + 1; m.top = false;
      clearInterval(m.iv); m.iv = setInterval(() => tictac.tic_(), 80);
    }
    if (gele) { if (!m.gel) m.gel = performance.now(); } else if (m.gel) { m.t0 += performance.now() - m.gel; m.gel = 0; }
    tictac.tic_();
  },
  /** Fait vivre le compte à rebours (chiffres, sons) et active le bouton STOP au TOP. */
  tic_() {
    const m = tictac.memo, S = E.S;
    if (!m || !S || S.phase !== "question" || S.jeu !== "tictac") { if (m) clearInterval(m.iv); return; }
    const b = $("stop"), ok = E.brouillon.ok;
    if (!m.gel && !m.top) {
      const reste = Math.ceil((m.t0 - performance.now()) / 1000);
      if (reste <= 0) {
        m.top = true; jouer("top");
        const f = document.createElement("div");
        f.className = "tt-flash"; f.textContent = "TOP !"; f.setAttribute("aria-hidden", "true");
        document.body.append(f); setTimeout(() => f.remove(), 900);
      } else if (reste < m.restant) {
        m.restant = reste; jouer("compte");
        const f = document.createElement("div");
        f.className = "tt-flash tt-compte"; f.textContent = reste; f.setAttribute("aria-hidden", "true");
        document.body.append(f); setTimeout(() => f.remove(), 900);
      }
    }
    if (b && !ok) { const t = m.top ? "STOP" : "Prépare-toi..."; if (b.textContent !== t) b.textContent = t; b.disabled = !m.top; }
  },
  sonReveal(S, moi) { const l = S.revele.lignes.find(x => x.id === moi.id); return l && l.gagne ? "gagne" : "rate"; },
  sonFin(S, moi) {
    const cl = Object.values(S.joueurs).filter(p => p.joue), me = S.joueurs[moi.id];
    const haut = Math.max(...cl.map(p => p.score)), bas = Math.min(...cl.map(p => p.score));
    if (S.abandon) return { son: "triste" };
    if (haut === bas) return { son: "gagne" };
    if (me.score === haut) return { son: "fanfare", pluie: ["★", "♛", "⏱", "●"] };
    return { son: me.score === bas ? "triste" : "gagne" };
  }
};

function stop() {
  const S = E.S, b = E.brouillon, m = tictac.memo;
  if (!S || S.jeu !== "tictac" || S.phase !== "question" || S.pause || S.attente || b.ok || !m || m.t0 === undefined || !m.top) return;
  const ms = Math.min(999999, Math.round(performance.now() - m.t0));
  b.ok = true; b.rep = String(ms);
  signe({ action: "stop", ms }); E.rendre();
}

export default tictac;
