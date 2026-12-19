// Faux Dico (versus) : un joueur écrit la définition d'un mot qui n'existe pas ; les autres doivent la repérer parmi de vrais mots.
// Chaque joueur est auteur à son tour (2 fois si on est 2 ou 3). Les données sont dans data/dico.json : { reels: [[mot, définition]], faux: [[mot inventé, définition de secours]] }.
import { E } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $, echap, melange } from "../core/outils.js";
import { ligne, chrono, rebours, pion, nom } from "../core/joueurs.js";

const MIN = 8, MAX = 140, ECRIRE = 50, VOTER = 25;
const loc = { cle: "", texte: "" };                                 // texte en cours d'écriture, gardé si l'écran est redessiné

const joueurs = S => Object.entries(S.joueurs).filter(([, j]) => j.joue);
/** Majuscule au début et point à la fin si besoin (pour éviter les erreurs bêtes qui trahissent le faux mot). */
export const soigne = t => { t = t.replace(/\s+/g, " ").trim(); if (!t) return t; t = t[0].toLocaleUpperCase("fr") + t.slice(1); return /[.!?…»"]$/.test(t) ? t : t + "."; };
const present = (S, id) => { const j = S.joueurs[id]; return !!j && j.la && !j.parti; };

/** Passe à l'étape « vote » : mélange la définition de l'auteur avec 3 vrais mots. */
function passerAuVote(S, texte, secours) {
  const m = S.ids[S.i], f = fauxdico.D.faux[m.f];
  const e = [{ m: f[0], d: texte || f[1] }, ...m.r.map(k => ({ m: fauxdico.D.reels[k][0], d: fauxdico.D.reels[k][1] }))];
  const ordre = melange(4);
  S.entrees = ordre.map(i => e[i]); S.fauxIdx = ordre.indexOf(0);
  S.etape = "voter"; S.secours = !!secours;
  joueurs(S).forEach(([id, j]) => { j.rep = ""; j.ok = id === S.auteur; });
  E.fin = Date.now() + VOTER * 1000;
}

const fauxdico = {
  id: "fauxdico", nom: "Faux Dico", resume: "Invente une définition crédible, ou démasque le mot qui n'existe pas.", mode: "versus", manches: 6,
  donnees: "data/dico.json", css: "css/jeux/fauxdico.css", D: { reels: [], faux: [] },
  conseil: "🤫 L'auteur reste muet et poker face : pas de rire ni de clin d'œil ! Les autres votent chacun de leur côté, puis on débat après la révélation.",
  aide: `<li>De 2 à 5 joueurs. Chacun est <b>auteur</b> à son tour (deux fois si vous êtes 2 ou 3).</li>
<li>L'auteur reçoit <b>un mot qui n'existe pas</b> et écrit en 50 secondes une définition qui a l'air vraie.</li>
<li>Les autres voient alors 4 mots avec leur définition : <b>3 vrais mots</b> et celui de l'auteur. Il faut repérer <b>le mot inventé</b> (25 secondes).</li>
<li>Chaque joueur qui trouve le faux mot gagne <b>1 point</b>.</li>
<li>L'auteur gagne <b>2 points</b> si le faux mot n'a pas été trouvé par la <b>majorité</b> des joueurs, sinon 0.</li>
<li>Le plus haut score gagne la partie (1 point pour la série).</li>`,

  preparer(S) {
    const ids = Object.entries(S.joueurs).filter(([, j]) => !j.parti).map(([id]) => id);
    const tours = ids.length <= 3 ? 2 : 1;
    S.auteurs = [];
    for (let t = 0; t < tours; t++) melange(ids.length).forEach(i => S.auteurs.push(ids[i]));
    const D = fauxdico.D, fx = melange(D.faux.length), rl = melange(D.reels.length);
    return S.auteurs.map((_, m) => ({ f: fx[m % fx.length], r: [0, 1, 2].map(k => rl[(m * 3 + k) % rl.length]) }));
  },
  duree() { return ECRIRE; },
  nouvelleManche(S) {
    S.auteur = S.auteurs[S.i]; S.etape = "ecrire"; S.entrees = null; S.fauxIdx = -1; S.secours = false;
    joueurs(S).forEach(([id, j]) => { j.rep = ""; j.ok = id !== S.auteur; });   // les autres n'ont rien à faire : ils ne bloquent pas la fin d'étape
  },
  /** L'hôte : si l'auteur n'écrit pas (temps écoulé, ou parti), on prend la définition de secours. */
  tic(S, t) {
    if (S.etape !== "ecrire") return false;
    if (t > E.fin || !present(S, S.auteur)) { passerAuVote(S, "", true); return true; }
    return false;
  },
  action(S, j, m) {
    if (m.action === "def") {
      if (S.etape !== "ecrire" || m.id !== S.auteur) return false;
      const t = String(m.texte || "").replace(/\s+/g, " ").trim().slice(0, MAX);
      if (t.length < MIN) return false;
      passerAuVote(S, soigne(t), false); return true;
    }
    if (m.action || S.etape !== "voter" || m.id === S.auteur || !/^[0-3]?$/.test(m.rep)) return false;
    if (j.rep === m.rep && j.ok === !!m.ok) return false;
    const avant = j.ok; j.rep = m.rep; j.ok = !!m.ok;
    return avant !== j.ok;
  },
  reveler(S) {
    if (!S.entrees) passerAuVote(S, "", true);
    const aut = S.auteur, bon = String(S.fauxIdx);
    const votes = joueurs(S).filter(([id, j]) => id !== aut && (j.la || j.rep !== "")).map(([id, j]) => ({ id, c: j.c, nom: j.nom, rep: j.rep, juste: j.rep === bon }));
    const justes = votes.filter(v => v.juste).length, trouve = votes.length > 0 && justes * 2 > votes.length;
    votes.forEach(v => { if (v.juste) S.joueurs[v.id].score++; });
    const pts = !trouve && !S.secours && votes.length > 0 ? 2 : 0;
    if (S.joueurs[aut]) S.joueurs[aut].score += pts;
    S.revele = { votes, justes, trouve, pts, secours: S.secours };
  },
  suivante(S) { if (S.i + 1 < S.auteurs.length) { S.i++; return "manche"; } return "fin"; },

  vueQuestion({ S, j, tous, reste }) {
    const moi = E.moi.id, aut = S.joueurs[S.auteur], total = S.auteurs.length;
    const haut = `<div class="haut"><span>Manche ${S.i + 1} sur ${total}</span><span>${j.score} point(s)</span></div>${chrono(reste)}`;
    if (S.etape === "ecrire") {
      if (moi === S.auteur) {
        const f = fauxdico.D.faux[S.ids[S.i].f];
        return `${haut}<div class="carte fd-mot"><p>Ce mot n'existe pas :</p><h2>${echap(f[0])}</h2><p>Écris sa définition. Elle doit avoir l'air vraie !</p></div>
        <textarea id="fd-texte" maxlength="${MAX}" rows="4" placeholder="Ex : « ${echap(f[1].split(" ").slice(0, 4).join(" "))}... »"></textarea>
        <p class="fd-compte"><span id="fd-n">0</span> / ${MAX} caractères (au moins ${MIN}). La majuscule et le point final sont ajoutés tout seuls.</p>
        <button class="fort" id="fd-envoi" data-son="valide">Envoyer ma définition</button>`;
      }
      return `${haut}<div class="carte fd-mot"><p>${aut ? pion(aut.c) + echap(aut.nom) : "L'auteur"} invente une définition pour un mot qui n'existe pas...</p><h2 class="fd-points" aria-hidden="true">✎ ✎ ✎</h2><p>Prépare ton œil de lynx : tu devras démasquer le faux mot parmi de vrais mots !</p></div>`;
    }
    const prets = tous.filter(([id, p]) => p.joue && p.la && id !== S.auteur && p.ok).length, nb = tous.filter(([id, p]) => p.joue && p.la && id !== S.auteur).length;
    if (moi === S.auteur) return `${haut}<h2>Les autres cherchent ton faux mot...</h2>
    ${S.entrees.map((e, k) => `<div class="carte fd-entree fd-vu${k === S.fauxIdx ? " mien" : ""}"><b>${echap(e.m)}${k === S.fauxIdx ? ' <span class="fd-etiq">← ton faux mot</span>' : ""}</b><span>${echap(e.d)}</span></div>`).join("")}
    <div class="carte fd-mot"><p>${prets} sur ${nb} ont voté.</p></div>`;
    const b = E.brouillon;
    return `${haut}<h2>Lequel de ces mots n'existe pas ?</h2>
    ${S.entrees.map((e, k) => `<button class="choix fd-entree" data-v="${k}" aria-pressed="${b.rep === String(k)}" ${b.ok ? "disabled" : ""}><b>${echap(e.m)}</b><span>${echap(e.d)}</span></button>`).join("")}
    <button class="fort" id="ok" data-son="valide" ${b.rep === "" ? "disabled" : ""}>${b.ok ? "Changer mon vote" : "Valider"}</button>
    <p>${prets} sur ${nb} ont voté</p>`;
  },
  vueReveal({ S, reste, hote }) {
    const r = S.revele, aut = S.joueurs[S.auteur], total = S.auteurs.length;
    const titre = r.secours ? "L'auteur a séché..." : r.trouve ? "Démasqué !" : "Bluff réussi !";
    return `<h1 class="${r.trouve ? "" : "fluo"}">${titre}</h1>
    <p>${r.secours ? "Définition de secours : l'auteur ne marque rien." : r.trouve ? `${r.justes} sur ${r.votes.length} ont trouvé : ${aut ? echap(aut.nom) : "l'auteur"} ne marque rien.` : `${r.justes} sur ${r.votes.length} seulement : ${aut ? echap(aut.nom) : "l'auteur"} marque 2 points.`}</p>
    ${S.entrees.map((e, k) => {
      const faux = k === S.fauxIdx;
      return `<div class="carte fd-rev ${faux ? "faux" : ""}"><p><b>${echap(e.m)}</b> <span class="fd-etiq">${faux ? "FAUX · inventé par " + (aut ? pion(aut.c) + echap(aut.nom) : "l'auteur") : "existe vraiment"}</span></p><p>${echap(e.d)}</p>
      ${r.votes.filter(v => v.rep === String(k)).map(v => ligne(pion(v.c) + echap(v.nom) + (v.id === E.moi.id ? " (toi)" : ""), v.juste ? "+1 point" : "a été piégé", "", v.c)).join("")}</div>`;
    }).join("")}
    ${r.votes.filter(v => v.rep === "").map(v => ligne(pion(v.c) + echap(v.nom), "pas de vote", "", v.c)).join("")}
    ${hote ? `<button class="fort" id="suite">${S.i + 1 < total ? "Manche suivante" : "Voir le classement"}</button>` : ""}
    <p>Suite automatique dans ${rebours(reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    const cl = tous.filter(([, p]) => p.joue), haut = Math.max(...cl.map(([, p]) => p.score)), bas = Math.min(...cl.map(([, p]) => p.score));
    return `<h1>${S.abandon ? "Partie interrompue" : "Le verdict du dico"}</h1>
    ${cl.map(([id, p]) => ligne((p.score === haut && haut !== bas && !S.abandon ? '<span class="couronne" aria-hidden="true">♛</span> ' : "") + nom(id, p), `${p.score} point(s)`, "", p.c)).join("")}
    ${S.abandon ? "" : haut === bas ? "<p class='fluo'>Égalité parfaite : personne ne marque le point de la série.</p>" : "<p>Le point de la série va au plus haut score.</p>"}`;
  },
  effets(S) {
    const cl = joueurs(S), sc = cl.map(([, p]) => p.score), haut = Math.max(...sc), bas = Math.min(...sc);
    if (haut === bas) return [];
    const de = v => cl.filter(([, p]) => p.score === v).map(([id]) => id);
    return [{ type: "recompense", titre: "Plume d'Or", texte: "tout ce que tu racontes est désormais crédible, au moins jusqu'à la fin de la prochaine partie", ids: de(haut) },
            { type: "gage", titre: "Nez de Pinocchio", texte: "chaque fois que tu mens (même un petit peu), touche-toi le nez, jusqu'à la fin de la prochaine partie", ids: de(bas) }];
  },

  lier(c) {
    $("app").querySelectorAll("[data-v]").forEach(b => {
      b.onclick = () => { const S = E.S; if (S && S.phase === "question" && !S.pause && !S.attente && !E.brouillon.ok) { E.brouillon.rep = b.dataset.v; signe(); E.rendre(); } };
    });
    const ta = $("fd-texte"), envoi = $("fd-envoi");
    if (!ta) return;
    const cle = c.S.serie.n + "-" + c.S.i;
    if (loc.cle !== cle) { loc.cle = cle; loc.texte = ""; }
    ta.value = loc.texte; $("fd-n").textContent = ta.value.length;
    ta.oninput = () => { loc.texte = ta.value; $("fd-n").textContent = ta.value.length; };
    envoi.onclick = () => {
      const t = soigne(ta.value);
      if (ta.value.trim().length < MIN) { ta.focus(); envoi.textContent = `Encore un peu (au moins ${MIN} caractères)`; setTimeout(() => { envoi.textContent = "Envoyer ma définition"; }, 1800); return; }
      signe({ action: "def", texte: t });
      envoi.disabled = true; envoi.textContent = "Envoyée !";
      setTimeout(() => { envoi.disabled = false; envoi.textContent = "Envoyer ma définition"; }, 4000);
    };
  },
  sonReveal(S, moi) {
    const r = S.revele, v = r.votes.find(x => x.id === moi.id);
    if (S.auteur === moi.id) return r.pts ? "gagne" : "rate";
    return v && v.juste ? "gagne" : "rate";
  },
  sonFin(S, moi) {
    const cl = Object.values(S.joueurs).filter(p => p.joue), me = S.joueurs[moi.id];
    const haut = Math.max(...cl.map(p => p.score)), bas = Math.min(...cl.map(p => p.score));
    if (S.abandon) return { son: "triste" };
    if (haut === bas) return { son: "gagne" };
    if (me.score === haut) return { son: "fanfare", pluie: ["★", "♛", "✎", "●"] };
    return { son: me.score === bas ? "triste" : "gagne" };
  }
};

export default fauxdico;
