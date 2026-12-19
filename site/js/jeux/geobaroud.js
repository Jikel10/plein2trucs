// Géo Baroudeur (versus) : un mot compliqué s'affiche, il faut trouver le pays dont il vient, en 3 étapes (écrire, 4 choix, 2 choix).
// Données : data/geomots.json { pays: {nom: [alias]}, mots: [[mot, pays, anecdote]] }
import { E } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $, echap, melange } from "../core/outils.js";
import { ligne, chrono, rebours, pion, nom } from "../core/joueurs.js";

const TEMPS = { texte: 22, quatre: 12, deux: 8 }, PTS = { texte: 3, quatre: 2, deux: 1 }, SUITE = { texte: "quatre", quatre: "deux" };
const loc = { cle: "", texte: "" };
const actifs = S => Object.entries(S.joueurs).filter(([, j]) => j.joue && j.la && !j.parti);

/** Minuscules, sans accents, sans espaces ni ponctuation, sans article au début. */
export const norm = t => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\bl['’]/g, "").replace(/\b(le|la|les|du|de|des|d|republique|royaume|etat|etats)\b/g, "").replace(/[^a-z]/g, "");
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
/** Vrai si la réponse écrite désigne ce pays (1 à 2 lettres près, sans confondre avec un autre pays). */
export function reconnu(texte, pays, P) {
  const g = norm(texte); if (g.length < 3) return false;
  const cles = nom => [norm(nom), ...(P[nom] || []).map(norm)];
  const bons = cles(pays);
  if (bons.includes(g)) return true;
  for (const [autre] of Object.entries(P)) if (autre !== pays && cles(autre).includes(g)) return false;   // un autre pays exact : faux
  return bons.some(b => { const tol = b.length >= 9 ? 2 : b.length >= 5 ? 1 : 0; return tol > 0 && Math.abs(b.length - g.length) <= tol && lev(g, b) <= tol; });
}
function jugerEtape(S) {
  const et = S.etape, m = S.ids[S.i], mot = geo.D.mots[m.w];
  for (const [id, j] of actifs(S)) {
    if (S.res[id]) continue;
    const r = String(j.rep ?? "");
    if (r === "") continue;
    if (et === "texte") { if (reconnu(r, mot[1], geo.D.pays)) S.res[id] = { pts: 3, e: 1 }; }
    else {
      const bon = (et === "quatre" ? m.q : m.d)[Number(r)] === mot[1];
      if (bon) S.res[id] = { pts: PTS[et], e: et === "quatre" ? 2 : 3 };
      else if (et === "deux") S.res[id] = { pts: -1, e: 3 };
    }
  }
}
function demarrerEtape(S, et) {
  S.etape = et;
  Object.entries(S.joueurs).forEach(([id, j]) => { if (!j.joue) return; j.rep = ""; j.ok = !!S.res[id]; });
  E.fin = Date.now() + TEMPS[et] * 1000;
}

const geo = {
  id: "geobaroud", nom: "Géo Baroudeur", resume: "D'où vient ce mot ? Trouve le pays en 3 étapes.", mode: "versus", manches: 7,
  donnees: "data/geomots.json", css: "css/jeux/geobaroud.css", D: { pays: {}, mots: [] },
  conseil: "🤫 Garde ta réponse pour toi pendant l'étape : pas de souffle ni d'indice, même en appel ou en présentiel. On compare ensuite.",
  aide: `<li>7 manches. À chaque manche, un <b>mot compliqué</b> s'affiche : il faut trouver le <b>pays d'où il vient</b>.</li>
<li><b>Étape 1 : écris le pays</b> (22 s). Une ou deux lettres de travers, ce n'est pas grave. Bonne réponse : <b>3 points</b>.</li>
<li><b>Étape 2 : 4 choix</b> (12 s), pour ceux qui n'ont pas trouvé. Bonne réponse : <b>2 points</b>.</li>
<li><b>Étape 3 : 2 choix</b> (8 s). Bonne réponse : <b>1 point</b>, mais une mauvaise réponse fait perdre <b>1 point</b> !</li>
<li>Ne pas répondre ne rapporte rien et ne fait rien perdre. Le plus haut score gagne la partie (1 point pour la série).</li>`,

  preparer(S) {
    const D = geo.D, noms = Object.keys(D.pays);
    return melange(D.mots.length).slice(0, 7).map(w => {
      const bon = D.mots[w][1], faux = melange(noms.filter(n => n !== bon)).slice(0, 3);
      return { w, q: melange([bon, ...faux]), d: melange([bon, faux[0]]) };
    });
  },
  duree() { return TEMPS.texte; },
  nouvelleManche(S) { S.res = {}; demarrerEtape(S, "texte"); },
  /** L'hôte : passe à l'étape suivante quand tous ceux qui cherchent encore ont répondu, ou quand le temps est écoulé. */
  tic(S, t) {
    if (S.fini || !S.etape) return false;
    const cherchent = actifs(S).filter(([id]) => !S.res[id]);
    if (t <= E.fin && cherchent.some(([, j]) => !j.ok)) return false;
    jugerEtape(S);
    const encore = actifs(S).some(([id]) => !S.res[id]);
    if (!encore || !SUITE[S.etape]) S.fini = true; else demarrerEtape(S, SUITE[S.etape]);
    return true;
  },
  action(S, j, m) {
    if (m.action !== "rep" || m.etape !== S.etape || S.fini || S.res[m.id] || j.ok) return false;
    if (S.etape === "texte") { const t = String(m.v || "").trim().slice(0, 40); if (!t) return false; j.rep = t; }
    else { const k = Number(m.v), n = S.etape === "quatre" ? 4 : 2; if (!(k >= 0 && k < n)) return false; j.rep = String(k); }
    j.ok = true; return true;
  },
  reveler(S) {
    if (!S.fini) { jugerEtape(S); S.fini = true; }
    const mot = geo.D.mots[S.ids[S.i].w];
    const lignes = Object.entries(S.joueurs).filter(([, j]) => j.joue).map(([id, j]) => {
      const r = S.res[id], pts = r ? r.pts : 0;
      j.score += pts;
      return { id, c: j.c, nom: j.nom, pts, e: r ? r.e : 0, rep: S.etape === "texte" ? "" : "" };
    });
    S.revele = { mot: mot[0], pays: mot[1], note: mot[2], lignes };
  },
  suivante(S) { if (S.i + 1 < S.ids.length) { S.i++; return "manche"; } return "fin"; },

  vueQuestion({ S, j, reste }) {
    const moi = E.moi.id, m = S.ids[S.i], mot = geo.D.mots[m.w][0], r = S.res[moi], et = S.etape;
    const haut = `<div class="haut"><span>Manche ${S.i + 1} sur ${S.ids.length}</span><span>${j.score} point(s)</span></div>${chrono(reste)}`;
    const carte = `<div class="carte gb-mot"><span class="gb-globe" aria-hidden="true">🌍</span><p>D'où vient ce mot ?</p><h2>${echap(mot)}</h2></div>`;
    const ETAPES = [["texte", "✍️ Écrire", "3 pts"], ["quatre", "4 choix", "2 pts"], ["deux", "2 choix", "1 pt"]], cur = ETAPES.findIndex(x => x[0] === et);
    const bandeau = `<div class="gb-etapes" aria-label="Étape ${cur + 1} sur 3">${ETAPES.map((x, k) => `<span class="${k === cur ? "now" : k < cur ? "past" : ""}"><b>${x[1]}</b><small>${x[2]}</small></span>`).join("")}</div>${et === "deux" ? '<p class="gb-risque">⚠️ Une mauvaise réponse fait perdre 1 point</p>' : ""}`;
    const att = actifs(S).filter(([id]) => !S.res[id]), prets = att.filter(([, p]) => p.ok).length;
    if (r) return `${haut}${carte}<div class="carte gb-gagne"><h2>Trouvé ! +${r.pts}</h2><p>Tu attends les autres (${prets} sur ${att.length} ont répondu).</p></div>`;
    if (j.ok) return `${haut}${carte}${bandeau}<div class="carte"><p>Réponse envoyée, on attend les autres (${prets} sur ${att.length}).</p></div>`;
    if (et === "texte") return `${haut}${carte}${bandeau}<input id="gb-texte" type="text" maxlength="40" autocomplete="off" autocapitalize="words" placeholder="Écris un pays..."><button class="fort" id="gb-ok" data-son="valide">Valider</button>`;
    const opts = et === "quatre" ? m.q : m.d;
    return `${haut}${carte}${bandeau}<div class="gb-choix ${et}">${opts.map((o, k) => `<button class="choix" data-v="${k}" data-son="valide"><i>${"ABCD"[k]}</i>${echap(o)}</button>`).join("")}</div>`;
  },
  vueReveal({ S, reste, hote }) {
    const r = S.revele, total = S.ids.length;
    return `<h1>${echap(r.pays)}</h1>
    <div class="carte gb-mot"><p><b>${echap(r.mot)}</b> : ${echap(r.note)}.</p></div>
    ${r.lignes.map(l => ligne(pion(l.c) + echap(l.nom) + (l.id === E.moi.id ? " (toi)" : ""), l.e ? `${l.pts > 0 ? "+" : ""}${l.pts} (étape ${l.e})` : "0", "", l.c)).join("")}
    ${hote ? `<button class="fort" id="suite">${S.i + 1 < total ? "Manche suivante" : "Voir le classement"}</button>` : ""}
    <p>Suite automatique dans ${rebours(reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    const cl = tous.filter(([, p]) => p.joue), haut = Math.max(...cl.map(([, p]) => p.score)), bas = Math.min(...cl.map(([, p]) => p.score));
    return `<h1>${S.abandon ? "Partie interrompue" : "Retour de voyage"}</h1>
    ${cl.map(([id, p]) => ligne((p.score === haut && haut !== bas && !S.abandon ? '<span class="couronne" aria-hidden="true">♛</span> ' : "") + nom(id, p), `${p.score} point(s)`, "", p.c)).join("")}
    ${S.abandon ? "" : haut === bas ? "<p class='fluo'>Égalité parfaite : personne ne marque le point de la série.</p>" : "<p>Le point de la série va au plus haut score.</p>"}`;
  },
  effets(S) {
    const cl = Object.entries(S.joueurs).filter(([, p]) => p.joue), sc = cl.map(([, p]) => p.score), haut = Math.max(...sc), bas = Math.min(...sc);
    if (haut === bas) return [];
    const de = v => cl.filter(([, p]) => p.score === v).map(([id]) => id);
    return [{ type: "recompense", titre: "Passeport en Or", texte: "tu choisis la destination (imaginaire) de la prochaine pause, et les autres doivent faire semblant d'y être", ids: de(haut) },
            { type: "gage", titre: "Touriste perdu", texte: "pendant la prochaine partie, tu parles avec l'accent d'un pays de ton choix", ids: de(bas) }];
  },

  lier(c) {
    $("app").querySelectorAll("[data-v]").forEach(b => { b.onclick = () => { const S = E.S; if (S && S.phase === "question" && !S.pause && !S.attente) { signe({ action: "rep", etape: S.etape, v: Number(b.dataset.v) }); b.disabled = true; } }; });
    const ti = $("gb-texte"); if (!ti) return;
    const cle = c.S.serie.n + "-" + c.S.i;
    if (loc.cle !== cle) { loc.cle = cle; loc.texte = ""; }
    ti.value = loc.texte; ti.oninput = () => { loc.texte = ti.value; };
    const bt = $("gb-ok");
    const envoi = () => { const t = ti.value.trim(); if (!t) { ti.focus(); return; } if (bt) bt.disabled = true; signe({ action: "rep", etape: "texte", v: t }); };
    bt.onclick = envoi; ti.onkeydown = e => { if (e.key === "Enter") envoi(); };
  },
  sonReveal(S, moi) { const l = S.revele.lignes.find(x => x.id === moi.id); return l && l.pts > 0 ? "gagne" : "rate"; },
  sonFin(S, moi) {
    const cl = Object.values(S.joueurs).filter(p => p.joue), me = S.joueurs[moi.id];
    const haut = Math.max(...cl.map(p => p.score)), bas = Math.min(...cl.map(p => p.score));
    if (S.abandon) return { son: "triste" };
    if (haut === bas) return { son: "gagne" };
    if (me.score === haut) return { son: "fanfare", pluie: ["★", "♛", "✈", "●"] };
    return { son: me.score === bas ? "triste" : "gagne" };
  }
};

export default geo;
