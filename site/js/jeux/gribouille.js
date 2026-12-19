// Gribouille-moi (coop) : un joueur choisit un mot parmi 3 et le dessine (25 s), les autres devinent (15 s de plus).
// Données : data/gribouille.json { mots: [[mot, catégorie, [alias]?]] }
import { E } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $, echap, melange } from "../core/outils.js";
import { ligne, chrono, rebours, pion, nom } from "../core/joueurs.js";

const CHOIX = 8, DESSIN = 25, DEVINE = 15, SEUIL = 3, W = 200, MAXPTS = 1800;
const COUL = ["#1F2A44", "#e03131", "#f08c00", "#f2c500", "#2f9e44", "#1c7ed6", "#9c36b5", "#8a5a2b"];
const NOMS = ["noir", "rouge", "orange", "jaune", "vert", "bleu", "violet", "marron"], EPAIS = [3, 8];
const loc = { cle: "", mine: [], cur: null, n: 0, c: 0, w: 0, att: [], sig: "", ess: "", boucle: 0 };
const presents = S => Object.entries(S.joueurs).filter(([, j]) => j.joue && j.la && !j.parti);

export const norm = t => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/^(le|la|les|l|un|une|des)\s+/, "").replace(/[^a-z0-9]/g, "");
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
/** Vrai si la proposition désigne le mot (accents, article, pluriel ou une faute près). */
export function trouve(prop, mot) {
  const g = norm(prop); if (g.length < 2) return false;
  const bons = [mot[0], ...(mot[2] || [])].map(norm);
  return bons.some(b => g === b || (b.length >= 5 && lev(g, b) <= 1));
}
const indice = m => m.split(" ").map((w, k) => [...w].map((ch, i) => (k === 0 && i === 0 ? ch.toUpperCase() : ch === "-" ? "-" : "_")).join(" ")).join("   ") + `  (${[...m].filter(c => c !== " " && c !== "-").length} lettres)`;

function dessiner(cv, traits) {
  const g = cv.getContext("2d"), k = cv.width / W;
  g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.lineCap = g.lineJoin = "round";
  for (const t of traits) {
    const p = t.p, n = p.length / 2; if (n < 1) continue;
    g.strokeStyle = g.fillStyle = COUL[t.c] || COUL[0]; g.lineWidth = (EPAIS[t.w] || 3) * k;
    if (n === 1) { g.beginPath(); g.arc(p[0] * k, p[1] * k, g.lineWidth / 2, 0, 7); g.fill(); continue; }
    g.beginPath(); g.moveTo(p[0] * k, p[1] * k);
    for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(p[2 * i] * k, p[2 * i + 1] * k, (p[2 * i] + p[2 * i + 2]) / 2 * k, (p[2 * i + 1] + p[2 * i + 3]) / 2 * k);
    g.lineTo(p[2 * n - 2] * k, p[2 * n - 1] * k); g.stroke();
  }
}
function tourne() {
  const cv = $("gr-cv"), S = E.S;
  if (!cv || !S || !S.u) { loc.boucle = 0; return; }
  const u = S.u, moi = E.moi.id, dess = u.d === moi && S.phase === "question";
  const traits = dess ? loc.mine : u.trait;
  const sig = traits.length + ":" + traits.reduce((a, t) => a + t.p.length, 0) + ":" + (traits.length ? traits[traits.length - 1].c : "");
  if (sig !== loc.sig) { loc.sig = sig; dessiner(cv, traits); }
  const reste = (E.fin - Date.now()) / 1000, set = (id, t) => { const e = $(id); if (e && e.textContent !== t) e.textContent = t; };
  if (S.phase === "question" && u.etape === "dessin") {
    const dd = reste - DEVINE;
    set("gr-phase", dd > 0 ? (dess ? `✏️ Dessine ! Encore ${Math.ceil(dd)} s de dessin` : "✏️ Ça dessine, devinez déjà !") : (dess ? "Fini ! Ils devinent..." : "Plus de dessin : cherchez encore !"));
    set("gr-indice", u.indice || "");
    const nb = presents(S).filter(([id]) => id !== u.d).length;
    set("gr-stat", dess ? `${u.ok.length} sur ${nb} ont trouvé` : "");
    const essais = u.essais.slice(-5).map(e => (S.joueurs[e.id] ? S.joueurs[e.id].nom : "?") + (e.t === null ? " a trouvé !" : " : " + e.t)).join("  ·  ");
    set("gr-essais", essais);
    const f = $("gr-form"), b = $("gr-bravo"), a = u.ok.includes(moi);
    if (f && f.hidden !== a) f.hidden = a; if (b && b.hidden !== !a) b.hidden = !a;
  }
  loc.boucle = setTimeout(tourne, 70);
}
function lancer() { if (!loc.boucle) tourne(); }

const grib = {
  id: "gribouille", nom: "Gribouille-moi", resume: "Un dessine, les autres devinent avant la fin du temps.", mode: "equipe", manches: 5,
  donnees: "data/gribouille.json", css: "css/jeux/gribouille.css", D: { mots: [] },
  conseil: "🗣️ Les devineurs peuvent crier leurs idées en appel ou en présentiel. Le dessinateur, lui, reste muet et ne mime pas !",
  aide: `<li>5 manches. À chaque manche, un joueur différent <b>dessine</b>, les autres <b>devinent</b>.</li>
<li>Le dessinateur choisit un mot parmi <b>3</b> (8 s), puis dessine pendant <b>25 s</b> avec 8 couleurs et 2 tailles de pinceau (il peut annuler ou tout effacer).</li>
<li>Les autres voient le dessin en direct et ont <b>15 s de plus</b> pour deviner. La <b>catégorie</b> du mot est affichée en haut. Dans les <b>5 dernières secondes</b>, la première lettre et le nombre de lettres apparaissent.</li>
<li>Manche réussie si <b>au moins un joueur trouve</b>. <b>3 manches réussies sur 5</b> : l'équipe gagne. Les fautes d'orthographe légères sont acceptées.</li>`,

  preparer(S) { S.reussites = 0; S.ordre = null; const m = melange(grib.D.mots.length); return [0, 1, 2, 3, 4].map(i => m.slice(i * 3, i * 3 + 3)); },
  duree() { return CHOIX; },
  nouvelleManche(S) {
    if (!S.ordre || S.i === 0) S.ordre = melange(presents(S).map(([id]) => id));
    const ok = id => S.joueurs[id] && S.joueurs[id].la && !S.joueurs[id].parti;
    let d = S.ordre[S.i % S.ordre.length]; if (!ok(d)) d = (S.ordre.find(ok) || presents(S)[0][0]);
    S.u = { etape: "choix", d, mot: -1, trait: [], essais: [], ok: [], indice: "", pts: 0 };
    E.fin = Date.now() + CHOIX * 1000;
  },
  commence(S, k) { S.u.mot = S.ids[S.i][k]; S.u.etape = "dessin"; E.fin = Date.now() + (DESSIN + DEVINE) * 1000; },
  tic(S, t) {
    const u = S.u; if (S.fini || !u) return false;
    const dj = S.joueurs[u.d];
    if (!dj || dj.parti || !dj.la) { S.fini = true; return true; }
    if (u.etape === "choix") { if (t > E.fin) { grib.commence(S, Math.floor(Math.random() * 3)); return true; } return false; }
    const cherchent = presents(S).filter(([id]) => id !== u.d);
    if (cherchent.length && cherchent.every(([id]) => u.ok.includes(id))) { S.fini = true; return true; }
    if (!u.indice && E.fin - t <= 5000) { u.indice = indice(grib.D.mots[u.mot][0]); return true; }
    return false;
  },
  action(S, j, m) {
    const u = S.u; if (!u || S.fini) return false;
    const id = m.id;
    if (m.action === "choisir") { if (id !== u.d || u.etape !== "choix") return false; const k = Number(m.k); if (!(k >= 0 && k < 3)) return false; grib.commence(S, k); return true; }
    if (u.etape !== "dessin") return false;
    const now = Date.now();
    if (m.action === "devine") {
      if (id === u.d || u.ok.includes(id) || now > E.fin + 800) return false;
      const t = String(m.t || "").trim().slice(0, 30); if (!t) return false;
      if (trouve(t, grib.D.mots[u.mot])) { u.ok.push(id); u.essais.push({ id, t: null }); } else u.essais.push({ id, t });
      if (u.essais.length > 12) u.essais.shift(); return true;
    }
    if (id !== u.d || now > E.fin - DEVINE * 1000 + 600) return false;     // seul le dessinateur, pendant les 25 s
    if (m.action === "efface") { u.trait = []; return true; }
    if (m.action === "annule") { u.trait.pop(); return true; }
    if (m.action === "trait") {
      const p = (Array.isArray(m.p) ? m.p : []).slice(0, 400).map(v => Math.max(0, Math.min(W, Math.round(Number(v) || 0))));
      if (!p.length || p.length % 2) return false;
      let t = u.trait.find(x => x.s === m.s);
      const total = u.trait.reduce((a, x) => a + x.p.length, 0); if (total + p.length > MAXPTS * 2) return false;
      if (!t) { if (u.trait.length >= 120) return false; t = { s: m.s, c: Math.max(0, Math.min(7, m.c | 0)), w: m.w ? 1 : 0, p: [] }; u.trait.push(t); }
      t.p.push(...p); return true;
    }
    return false;
  },
  reveler(S) {
    const u = S.u, mot = grib.D.mots[u.mot >= 0 ? u.mot : S.ids[S.i][0]], reussi = u.ok.length > 0;
    if (reussi) S.reussites++;
    S.revele = { mot: mot[0], cat: mot[1], reussi, d: u.d, trouveurs: u.ok.map(id => ({ id, c: S.joueurs[id].c, nom: S.joueurs[id].nom })), dc: S.joueurs[u.d].c, dn: S.joueurs[u.d].nom };
  },
  suivante(S) { if (S.i + 1 < S.ids.length) { S.i++; return "manche"; } return "fin"; },

  vueQuestion({ S, j, reste }) {
    const u = S.u, moi = E.moi.id, dess = u.d === moi, dj = S.joueurs[u.d];
    const cle = S.serie.n + "-" + S.i; if (loc.cle !== cle) { loc.cle = cle; loc.mine = []; loc.cur = null; loc.sig = ""; loc.att = []; }
    const haut = `<div class="haut"><span>Manche ${S.i + 1} sur ${S.ids.length}</span><span>${S.reussites} réussie(s)</span></div>${chrono(reste)}`;
    if (u.etape === "choix") {
      if (!dess) return `${haut}<div class="carte gr-cat"><p>${pion(dj.c)}${echap(dj.nom)} choisit un mot à dessiner...</p></div>`;
      return `${haut}<p class="gr-phase">Choisis ce que tu vas dessiner :</p><div class="gr-choix">${S.ids[S.i].map((w, k) => `<button class="choix" data-k="${k}" data-son="valide">${echap(grib.D.mots[w][0])}<small>${echap(grib.D.mots[w][1])}</small></button>`).join("")}</div>`;
    }
    const mot = grib.D.mots[u.mot];
    const carte = dess ? `<div class="carte gr-cat dess"><p>Dessine :</p><h2>${echap(mot[0])}</h2><span class="etiq">${echap(mot[1])}</span></div>`
      : `<div class="carte gr-cat"><p>Catégorie</p><h2>${echap(mot[1])}</h2><p>${pion(dj.c)}${echap(dj.nom)} dessine</p></div>`;
    const bas = dess
      ? `<div class="gr-outils" id="gr-outils">${COUL.map((c, k) => `<button class="gr-c${k === loc.c ? " sel" : ""}" data-c="${k}" style="background:${c}" aria-label="${NOMS[k]}"></button>`).join("")}
         <button class="gr-t${loc.w === 0 ? " sel" : ""}" data-w="0" aria-label="fin">•</button><button class="gr-t${loc.w === 1 ? " sel" : ""}" data-w="1" aria-label="gros"><b style="font-size:26px">●</b></button>
         <button class="gr-a" id="gr-undo">↶ Annuler</button><button class="gr-a" id="gr-clear">Effacer</button></div><p class="gr-stat" id="gr-stat"></p>`
      : `<p class="gr-indice" id="gr-indice"></p>
         <form class="gr-form" id="gr-form" autocomplete="off"><input id="gr-in" type="text" maxlength="30" placeholder="Ta réponse..." autocapitalize="off"><button class="fort" id="gr-env" type="submit" data-son="valide">Envoyer</button></form>
         <div class="carte gr-bravo" id="gr-bravo" hidden><h2>Trouvé !</h2><p>Bravo, tu aides l'équipe.</p></div>`;
    return `${haut}${carte}<p class="gr-phase" id="gr-phase"></p><canvas id="gr-cv" width="400" height="400" aria-label="Zone de dessin"></canvas>${dess ? "" : ""}${bas}<p class="gr-essais" id="gr-essais"></p>`;
  },
  vueReveal({ S, reste, hote }) {
    const r = S.revele, total = S.ids.length;
    return `<h1 class="${r.reussi ? "fluo" : ""}">${r.reussi ? "Trouvé !" : "Raté..."}</h1>
    <div class="carte gr-cat"><p>C'était</p><h2>${echap(r.mot)}</h2><p><span class="etiq">${echap(r.cat)}</span></p></div>
    <canvas id="gr-cv" width="400" height="400" aria-label="Le dessin"></canvas>
    ${ligne(pion(r.dc) + echap(r.dn) + " (dessin)", "", "", r.dc)}
    ${r.trouveurs.map(t => ligne(pion(t.c) + echap(t.nom) + (t.id === E.moi.id ? " (toi)" : ""), "a trouvé ✓", "", t.c)).join("") || "<p>Personne n'a trouvé.</p>"}
    ${hote ? `<button class="fort" id="suite">${S.i + 1 < total ? "Manche suivante" : "Voir le résultat"}</button>` : ""}
    <p>Suite automatique dans ${rebours(reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    const gagne = S.reussites >= SEUIL;
    return `<h1>${S.abandon ? "Partie interrompue" : gagne ? "Artistes en équipe !" : "Musée des horreurs"}</h1>
    <p>${S.reussites} manche(s) réussie(s) sur ${grib.manches}</p>
    ${tous.filter(([, p]) => p.joue).map(([id, p]) => ligne(nom(id, p), S.abandon ? "" : gagne ? "coup de crayon ✓" : "pas Picasso", "", p.c)).join("")}`;
  },
  gagne: S => S.reussites >= SEUIL,
  effets(S) {
    const ids = Object.entries(S.joueurs).filter(([, p]) => p.joue).map(([id]) => id);
    return S.reussites >= SEUIL
      ? [{ type: "recompense", titre: "Crayon d'Or", texte: "chacun signe un dessin imaginaire en l'air, les autres applaudissent comme devant un chef-d'œuvre", ids }]
      : [{ type: "gage", titre: "Main gauche", texte: "à la prochaine partie, chacun écrit son pseudo de la main non habituelle (dans les airs) avant de jouer", ids }];
  },

  lier(c) {
    const S = c.S, u = S.u; if (!u) return;
    const app = $("app"), moi = E.moi.id;
    app.querySelectorAll("[data-k]").forEach(b => { b.onclick = () => signe({ action: "choisir", k: Number(b.dataset.k) }); });
    const cv = $("gr-cv"); if (!cv) return;
    loc.sig = ""; lancer();
    if (S.phase !== "question") return;
    if (u.d === moi) {
      const sel = (sels, val, att) => app.querySelectorAll(sels).forEach(x => x.classList.toggle("sel", x.dataset[att] === String(val)));
      app.querySelectorAll("[data-c]").forEach(b => { b.onclick = () => { loc.c = Number(b.dataset.c); sel("[data-c]", loc.c, "c"); }; });
      app.querySelectorAll("[data-w]").forEach(b => { b.onclick = () => { loc.w = Number(b.dataset.w); sel("[data-w]", loc.w, "w"); }; });
      $("gr-undo").onclick = () => { loc.mine.pop(); signe({ action: "annule" }); };
      $("gr-clear").onclick = () => { loc.mine = []; signe({ action: "efface" }); };
      const flush = () => { const t = loc.cur; if (t && loc.att.length) { signe({ action: "trait", s: t.s, c: t.c, w: t.w, p: loc.att }); loc.att = []; } };
      const pt = e => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(W, Math.round((e.clientX - r.left) / r.width * W))), Math.max(0, Math.min(W, Math.round((e.clientY - r.top) / r.height * W)))]; };
      const permis = () => E.S && E.S.phase === "question" && !E.S.pause && E.fin - Date.now() > DEVINE * 1000;
      cv.onpointerdown = e => {
        if (!permis()) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) {}
        const p = pt(e); loc.cur = { s: ++loc.n + Date.now() % 1e6 * 10, c: loc.c, w: loc.w, p: [...p] }; loc.mine.push(loc.cur); loc.att = [...p];
      };
      cv.onpointermove = e => {
        const t = loc.cur; if (!t) return; if (!permis()) { cv.onpointerup(e); return; }
        const p = pt(e), n = t.p.length; if (Math.hypot(p[0] - t.p[n - 2], p[1] - t.p[n - 1]) < 2) return;
        t.p.push(...p); loc.att.push(...p);
      };
      cv.onpointerup = cv.onpointercancel = () => { flush(); loc.cur = null; };
      clearInterval(loc.fl); loc.fl = setInterval(() => { if ($("gr-cv") !== cv) { clearInterval(loc.fl); return; } flush(); }, 150);
    } else {
      const f = $("gr-form"), inp = $("gr-in");
      f.onsubmit = e => { e.preventDefault(); const t = inp.value.trim(); if (!t) return; signe({ action: "devine", t }); inp.value = ""; inp.focus(); };
    }
  },
  sonReveal(S) { return S.revele.reussi ? "gagne" : "rate"; },
  sonFin(S) { return !S.abandon && S.reussites >= SEUIL ? { son: "fanfare", pluie: ["★", "✎", "●", "▲", "◆", "■"] } : { son: "triste" }; }
};

export default grib;
