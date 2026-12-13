// Point d'entrée : inscrit les jeux, charge leurs données et styles, puis démarre.
import { E } from "./core/etat.js";
import { lire } from "./core/reglages.js";
import { $ } from "./core/outils.js";
import { initUI, rendre } from "./core/ui.js";
import { entrer, signe } from "./core/salon.js";
import { debloquer, jouer } from "./core/son.js";
import { JEUX, enregistrer } from "./jeux/registre.js";

import { initVoix } from "./core/voix.js";
import { initReactions } from "./core/reactions.js";

// Les jeux sont trouvés tout seuls : js/jeux/liste.json est écrit par outils/liste-jeux.mjs (lancé par Netlify à chaque mise en ligne).
// Pour ajouter un jeu, il suffit donc de déposer son fichier dans js/jeux/. Un jeu cassé est ignoré, les autres restent jouables.
const SECOURS = ["pif", "juge", "flop", "rondpoint"];
async function inscrire() {
  let liste = SECOURS;
  try { const r = await fetch("js/jeux/liste.json", { cache: "no-cache" }); if (r.ok) liste = await r.json(); } catch (e) { console.warn("p2t : liste.json illisible, liste de secours"); }
  const casses = [];
  const mods = await Promise.all(liste.map(id => import(`./jeux/${id}.js`).catch(e => { casses.push(id); console.warn("p2t : jeu ignoré (" + id + ") :", e.message); return null; })));
  mods.forEach(m => { if (m && m.default && m.default.id) enregistrer(m.default); });
  return casses;
}
const jeuxCasses = await inscrire();

/** Charge un fichier de données (3 essais). Renvoie le contenu ou lève une erreur qui nomme le fichier. */
async function lireJson(url) {
  let derniere;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { cache: "no-cache" });
      if (!r.ok) throw new Error(r.status + "");
      const texte = await r.text();
      try { return JSON.parse(texte); }
      catch (e) { throw Object.assign(new Error(url + " : erreur dans le fichier (" + e.message + "). Cherche une virgule oubliée ou en trop, ou un guillemet manquant près de ce point."), { definitif: true }); }
    } catch (e) { if (e.definitif) throw e; derniere = e; await new Promise(ok => setTimeout(ok, 700 * (i + 1))); }
  }
  throw new Error(url + " (" + derniere.message + ")");
}

/** Charge styles et données de chaque jeu. Un jeu dont les données manquent est retiré, les autres restent jouables. */
async function charger() {
  const manques = [];
  await Promise.all(Object.values(JEUX).map(async g => {
    const feuille = g.css && new Promise(ok => {
      const l = document.createElement("link");
      l.rel = "stylesheet"; l.href = g.css; l.onload = l.onerror = ok;
      document.head.append(l);
    });
    try { if (g.donnees) g.D = await lireJson(g.donnees); }
    catch (e) { manques.push(e.message); delete JEUX[g.id]; }
    await feuille;
  }));
  if (!Object.keys(JEUX).length) throw new Error(manques.join(", "));
  if (manques.length) console.warn("p2t : jeux retirés, données manquantes :", manques.join(", "));
}

try {
  await charger();
} catch (e) {
  const ecran = $("chargement");
  ecran.querySelector("p").innerHTML = `Impossible de charger les jeux.<br><small>Fichier en échec : ${String(e.message).replace(/[<>&]/g, "")}</small><br><small>Si tu es l'administrateur : vérifie que le dossier <b>data</b> est bien dans le site en ligne.</small><br><button id="reessayer" style="margin-top:12px">Réessayer</button>`;
  $("reessayer").onclick = () => location.reload();
  throw e;
}

initUI();
initVoix();
initReactions();
debloquer();
// Chaque bouton fait un petit bruit (ou celui indiqué par data-son).
document.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (b && !b.disabled) jouer(b.dataset.son || "clic");
});
// Les touches du clavier sont envoyées au jeu en cours.
document.addEventListener("keydown", e => {
  if ($("regles").open || !E.S || E.S.phase !== "question") return;
  const g = JEUX[E.S.jeu];
  if (g && g.surTouche) g.surTouche(e);
});
// Retour après veille du téléphone ou changement d'application.
document.addEventListener("visibilitychange", () => { if (!document.hidden && E.code) { E.recu = Date.now(); signe(); } });

E.invite = (new URLSearchParams(location.search).get("salon") || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12);
const ancien = lire("p2t-salon");
if (ancien && (!E.invite || E.invite === ancien)) entrer(ancien, false); else rendre();

const ecran = $("chargement");
ecran.classList.add("fini");
setTimeout(() => ecran.remove(), 500);
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
window.P2T = { E, JEUX }; // pratique pour les tests
