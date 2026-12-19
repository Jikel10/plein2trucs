// Mytho (versus) : un joueur, le Mytho, voit si sa boîte contient quelque chose ou si elle est vide. Tout le monde parle (en vocal ou en vrai),
// puis les autres jugent : « laisser » la boîte (je crois qu'il y a quelque chose) ou « l'échanger » (je crois qu'elle est vide).
// Si la majorité se trompe (ou en cas d'égalité), le Mytho gagne la manche. Il y a autant de manches que de joueurs : chacun est Mytho une fois.
import { E } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $, echap, melange } from "../core/outils.js";
import { ligne, chrono, rebours, pion, nom } from "../core/joueurs.js";
import { SONS, note, souffle } from "../core/son.js";

const VOIR = 12, PARLE = 60, VOTE = 15;
const OBJETS = [["🪙", "une pièce d'or"], ["🔑", "une clé"], ["💎", "un diamant"], ["🦆", "un canard en plastique"], ["🧦", "une chaussette"], ["🍪", "un cookie"], ["🎲", "un dé"], ["🪲", "un scarabée"], ["🍬", "un bonbon"], ["📎", "un trombone"], ["🧲", "un aimant"], ["🕯️", "une bougie"]];
const loc = { anim: "" };
const joue = S => Object.entries(S.joueurs).filter(([, j]) => j.joue);
const presents = S => joue(S).filter(([, j]) => j.la && !j.parti);
const votants = (S, m) => presents(S).filter(([id]) => id !== m);

Object.assign(SONS, {
  ouvre: () => { note(180, 0, 0.35, { type: "sawtooth", vol: 0.07, vers: 420 }); souffle(0, 0.25, 800, 2500, 0.08); },
  tresor: () => [784, 988, 1175, 1568].forEach((f, i) => note(f, 0.05 + i * 0.07, 0.16, { type: "triangle", vol: 0.12 })),
  vide: () => { note(300, 0, 0.45, { type: "triangle", vol: 0.1, vers: 120 }); },
  verrou: () => { note(240, 0, 0.06, { type: "square", vol: 0.1 }); note(160, 0.07, 0.1, { type: "square", vol: 0.1 }); }
});

/** La boîte en carton : le couvercle se soulève, l'objet apparaît (CSS, uniquement transform et opacity). */
function boite(plein, objet, ouverte) {
  return `<div class="my-boite${ouverte ? " ouverte" : ""}" id="my-boite">
  <div class="my-contenu">${plein ? `<span class="my-obj">${objet[0]}</span>` : `<span class="my-obj vide">🕸️</span>`}</div>
  <svg viewBox="0 0 200 170" aria-hidden="true">
    <path d="M30 76L46 58H154L170 76Z" fill="#5b3a1e" stroke="#1F2A44" stroke-width="4" stroke-linejoin="round"/>
    <path d="M30 76H170V150Q170 156 164 156H36Q30 156 30 150Z" fill="#d9a35e" stroke="#1F2A44" stroke-width="4" stroke-linejoin="round"/>
    <path d="M88 76V104H112V76" fill="#f3d9a8" stroke="#1F2A44" stroke-width="3"/><path d="M40 122H60M140 130H162" stroke="#a8742f" stroke-width="3" stroke-linecap="round"/>
    <g class="my-couv"><path d="M24 78H176L164 52H36Z" fill="#e8b66d" stroke="#1F2A44" stroke-width="4" stroke-linejoin="round"/><path d="M92 52L88 78H112L108 52Z" fill="#f3d9a8" stroke="#1F2A44" stroke-width="3" stroke-linejoin="round"/></g>
  </svg></div>`;
}

const mytho = {
  id: "mytho", nom: "Mytho", resume: "Une boîte pleine ou vide : saura-t-il vous embobiner ?", mode: "versus", manches: 3,
  conseil: "🗣️ Jeu fait pour la voix : lance le chat vocal (🎤 Voix) ou jouez dans la même pièce. Le Mytho cache son écran, et les autres ne montrent pas leur vote.",
  css: "css/jeux/mytho.css", D: {},
  aide: `<li>Autant de manches que de joueurs : chacun est le <b>Mytho</b> une fois.</li>
<li>Le Mytho <b>regarde dans sa boîte</b> : elle contient un objet, ou elle est vide. Il est le seul à le savoir.</li>
<li>Pendant <b>60 secondes</b>, tout le monde parle à voix haute (chat vocal 🎤 ou même pièce) : le Mytho raconte ce qu'il veut, <b>vrai ou faux</b>, les autres le cuisinent. Tout le monde peut appuyer sur « Passer au vote » pour aller plus vite.</li>
<li>Puis les autres votent en secret : <b>laisser la boîte</b> (« il y a quelque chose ») ou <b>l'échanger</b> (« elle est vide »).</li>
<li>Le Mytho gagne la manche si <b>la majorité se trompe</b> (en cas d'égalité, il gagne aussi). Un bon vote vaut <b>1 point</b> ; le Mytho marque <b>1 point par joueur trompé</b>, plus <b>1</b> s'il gagne.</li>
<li>Le plus haut score gagne la partie (1 point pour la série).</li>`,

  preparer(S) {
    const ids = melange(Object.entries(S.joueurs).filter(([, j]) => !j.parti).map(([id]) => id)), objs = melange(OBJETS.length);
    return ids.map((m, k) => ({ m, p: Math.random() < 0.5, o: objs[k % objs.length] }));
  },
  duree() { return VOIR; },
  nouvelleManche(S) {
    S.u = { etape: "voir", pret: {}, vu: false };
    Object.values(S.joueurs).forEach(j => { if (j.joue) { j.rep = ""; j.ok = false; } });
    E.fin = Date.now() + VOIR * 1000;
  },
  tic(S, t) {
    const u = S.u, e = S.ids[S.i]; if (S.fini || !u) return false;
    const my = S.joueurs[e.m];
    if (!my || my.parti || !my.la || !votants(S, e.m).length) { S.fini = true; return true; }
    if (u.etape === "voir") { if (u.vu || t > E.fin) { u.etape = "parle"; E.fin = t + PARLE * 1000; u.pret = {}; return true; } return false; }
    if (u.etape === "parle") {
      if (t > E.fin || presents(S).every(([id]) => u.pret[id])) {
        u.etape = "vote"; E.fin = t + VOTE * 1000;
        Object.entries(S.joueurs).forEach(([id, j]) => { if (j.joue) { j.rep = ""; j.ok = id === e.m; } });
        return true;
      }
      return false;
    }
    if (t > E.fin) { S.fini = true; return true; }
    return false;
  },
  action(S, j, m) {
    const u = S.u, e = S.ids[S.i]; if (!u || S.fini) return false;
    if (m.action === "vu") { if (u.etape !== "voir" || m.id !== e.m || u.vu) return false; u.vu = true; return true; }
    if (m.action === "pret") { if (u.etape !== "parle" || u.pret[m.id]) return false; u.pret[m.id] = 1; return true; }
    if (m.action === "vote") {
      if (u.etape !== "vote" || m.id === e.m || j.ok || (m.v !== "laisser" && m.v !== "echanger")) return false;
      j.rep = m.v; j.ok = true; return true;
    }
    return false;
  },
  reveler(S) {
    const e = S.ids[S.i];
    const votes = joue(S).filter(([id, j]) => id !== e.m && (!j.parti || j.rep !== "")).map(([id, j]) => ({ id, c: j.c, nom: j.nom, rep: j.rep, juste: j.rep !== "" && (j.rep === "laisser") === e.p }));
    const right = votes.filter(v => v.juste).length, wrong = votes.length - right, gagne = votes.length > 0 && wrong >= right;
    votes.forEach(v => { if (v.juste && S.joueurs[v.id]) S.joueurs[v.id].score++; });
    const pts = wrong + (gagne ? 1 : 0);
    if (S.joueurs[e.m]) S.joueurs[e.m].score += pts;
    S.revele = { m: e.m, p: e.p, o: e.o, votes, right, wrong, gagne, pts };
  },
  suivante(S) { if (S.i + 1 < S.ids.length) { S.i++; return "manche"; } return "fin"; },

  vueQuestion({ S, j, reste }) {
    const u = S.u, e = S.ids[S.i], moi = E.moi.id, total = S.ids.length, my = S.joueurs[e.m], lui = moi === e.m;
    const haut = `<div class="haut"><span>Manche ${S.i + 1} sur ${total}</span><span>${j.score} point(s)</span></div>${chrono(reste)}`;
    const qui = `${pion(my.c)}${echap(my.nom)}`, obj = OBJETS[e.o];
    if (u.etape === "voir") {
      if (lui) return `${haut}<h2 class="my-titre">Tu es le Mytho !</h2>${boite(e.p, obj, true)}
        <div class="carte my-secret"><p>${e.p ? `Ta boîte contient <b>${obj[1]}</b>.` : "Ta boîte est <b>vide</b>."}</p><p>Les autres vont te croire... ou pas. Ton but : <b>les faire se tromper</b>.</p></div>
        <button class="fort" id="my-vu" data-son="verrou">J'ai vu, je referme</button>`;
      return `${haut}<h2 class="my-titre">${qui} regarde dans sa boîte...</h2>${boite(e.p, obj, false)}<p class="my-info">Silence, ne regardez pas ! Il y a peut-être quelque chose dedans, peut-être pas.</p>`;
    }
    if (u.etape === "parle") {
      const prets = presents(S).filter(([id]) => u.pret[id]).length, nb = presents(S).length;
      return `${haut}<h2 class="my-titre">${lui ? "Raconte ce que tu veux !" : `Cuisinez ${qui} !`}</h2>${boite(e.p, obj, false)}
      <p class="my-info">${lui ? `Tu sais que ta boîte est <b>${e.p ? "pleine (" + obj[1] + ")" : "vide"}</b>. Convaincs-les du contraire... ou de la vérité, à toi de voir.` : `${echap(my.nom)} dit-il la vérité ? Parlez à voix haute (🎤 ou en vrai) et posez des questions pièges.`}</p>
      ${u.pret[moi] ? `<p class="fluo my-info">Prêt à voter ! (${prets} sur ${nb})</p>` : `<button class="fort" id="my-pret" data-son="valide">Passer au vote</button><p class="my-info">${prets} sur ${nb} prêts</p>`}`;
    }
    const vot = votants(S, e.m), faits = vot.filter(([, p]) => p.ok).length;
    if (lui) return `${haut}<h2 class="my-titre">Les autres votent...</h2>${boite(e.p, obj, false)}<p class="my-info">${faits} sur ${vot.length} ont voté. Croise les doigts !</p>`;
    if (j.ok) return `${haut}<h2 class="my-titre">Vote verrouillé</h2>${boite(e.p, obj, false)}<p class="my-info fluo">On attend les autres (${faits} sur ${vot.length}).</p>`;
    return `${haut}<h2 class="my-titre">Que fais-tu de la boîte de ${qui} ?</h2>${boite(e.p, obj, false)}
    <button class="my-vote laisser" data-v="laisser" data-son="verrou"><b>🔒 Laisser la boîte</b><small>« Il y a quelque chose dedans »</small></button>
    <button class="my-vote echanger" data-v="echanger" data-son="verrou"><b>🔄 Échanger la boîte</b><small>« Elle est vide »</small></button>`;
  },
  vueReveal({ S, reste, hote }) {
    const r = S.revele, total = S.ids.length, my = S.joueurs[r.m], obj = OBJETS[r.o], moi = E.moi.id;
    return `<h1 class="${r.gagne ? "" : "fluo"}">${r.gagne ? "Le Mytho a gagné !" : "Mytho démasqué !"}</h1>
    ${boite(r.p, obj, true)}
    <p class="my-info">${my ? pion(my.c) + echap(my.nom) : "Le Mytho"} avait ${r.p ? `<b>${obj[1]}</b>` : "<b>une boîte vide</b>"}.</p>
    ${r.votes.map((v, i) => `<div class="my-vot ${v.juste ? "ok" : "ko"}" style="--i:${i}">${ligne(pion(v.c) + echap(v.nom) + (v.id === moi ? " (toi)" : ""), v.rep === "" ? "pas de vote · +0" : `${v.rep === "laisser" ? "a laissé" : "a échangé"} · ${v.juste ? "+1" : "+0"}`, "", v.c)}</div>`).join("")}
    <p class="my-info">${r.right} bon(s) vote(s), ${r.wrong} mauvais. Le Mytho marque <b>+${r.pts}</b>.</p>
    ${hote ? `<button class="fort" id="suite">${S.i + 1 < total ? "Manche suivante" : "Voir le classement"}</button>` : ""}
    <p>Suite automatique dans ${rebours(reste)} s</p>`;
  },
  vueFin({ S, tous }) {
    const cl = tous.filter(([, p]) => p.joue), haut = Math.max(...cl.map(([, p]) => p.score)), bas = Math.min(...cl.map(([, p]) => p.score));
    return `<h1>${S.abandon ? "Partie interrompue" : "Qui est le meilleur menteur ?"}</h1>
    ${cl.map(([id, p]) => ligne((p.score === haut && haut !== bas && !S.abandon ? '<span class="couronne" aria-hidden="true">♛</span> ' : "") + nom(id, p), `${p.score} point(s)`, "", p.c)).join("")}
    ${S.abandon ? "" : haut === bas ? "<p class='fluo'>Égalité parfaite : personne ne marque le point de la série.</p>" : "<p>Le point de la série va au plus haut score.</p>"}`;
  },
  effets(S) {
    const cl = joue(S), sc = cl.map(([, p]) => p.score), haut = Math.max(...sc), bas = Math.min(...sc);
    if (haut === bas) return [];
    const de = v => cl.filter(([, p]) => p.score === v).map(([id]) => id);
    return [{ type: "recompense", titre: "Langue d'Or", texte: "tu peux affirmer une chose complètement fausse une fois, et personne n'a le droit de te contredire", ids: de(haut) },
            { type: "gage", titre: "Je Le Jure", texte: "tu commences chaque phrase par « Je jure sur la boîte » jusqu'à la fin de la prochaine partie", ids: de(bas) }];
  },

  lier() {
    const S = E.S;
    const vu = $("my-vu"); if (vu) vu.onclick = () => { vu.disabled = true; signe({ action: "vu" }); };
    const pr = $("my-pret"); if (pr) pr.onclick = () => { pr.disabled = true; signe({ action: "pret" }); };
    $("app").querySelectorAll("[data-v]").forEach(b => { b.onclick = () => { if (S && !S.pause && !S.attente) signe({ action: "vote", v: b.dataset.v }); }; });
  },
  /** La boîte s'ouvre en douceur (transition CSS) quand on a le droit de voir. */
  surRendu(S) {
    if (S.jeu !== "mytho") { loc.anim = ""; return; }
    const cle = S.phase + (S.u ? S.u.etape : "") + S.serie.n + "-" + S.i;
    if (loc.anim === cle) return; loc.anim = cle;
    const b = $("my-boite"); if (b && b.classList.contains("ouverte")) { b.classList.remove("ouverte"); setTimeout(() => { b.classList.add("ouverte"); }, 60); }
  },
  sonReveal(S, moi) {
    const r = S.revele;
    if (moi.id === r.m) return r.gagne ? "gagne" : "rate";
    const v = r.votes.find(x => x.id === moi.id); return v && v.juste ? "gagne" : "rate";
  },
  sonFin(S, moi) {
    const cl = Object.values(S.joueurs).filter(p => p.joue), me = S.joueurs[moi.id];
    const haut = Math.max(...cl.map(p => p.score)), bas = Math.min(...cl.map(p => p.score));
    if (S.abandon) return { son: "triste" };
    if (haut === bas) return { son: "gagne" };
    if (me.score === haut) return { son: "fanfare", pluie: ["🎁", "★", "♛", "🪙"] };
    return { son: me.score === bas ? "triste" : "gagne" };
  }
};

export default mytho;
