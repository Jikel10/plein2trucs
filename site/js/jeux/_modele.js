// MODÈLE DE JEU : copie ce fichier (ex. js/jeux/monjeu.js), renomme-le, puis suis AJOUTER-UN-JEU.md.
// Ce fichier n'est pas chargé tant qu'il n'est pas importé dans js/main.js.
//
// Rappel : l'hôte fait tourner les règles, les autres joueurs envoient leurs actions et affichent l'état reçu.
// S = l'état partagé de la partie. Tu peux y ranger ce que tu veux (nombres, listes, textes) : il est envoyé à tout le salon.
// Pendant la question, les réponses des autres sont masquées ; elles apparaissent quand tu les mets dans S.revele.
import { E } from "../core/etat.js";
import { signe } from "../core/salon.js";
import { $, echap, melange } from "../core/outils.js";
import { ligne, chrono, rebours, pastilles, pion, nom } from "../core/joueurs.js";

const modele = {
  id: "modele",                       // identifiant unique, sans espace
  nom: "Mon jeu",                     // affiché sur l'accueil
  resume: "Une phrase qui donne envie.",
  mode: "versus",                     // "versus" : jouable dans les salons versus ; "equipe" : jouable dans les salons coop
  manches: 8,
  donnees: "data/modele.json",        // facultatif : questions, cartes... chargées au démarrage dans modele.D
  css: "css/jeux/modele.css",         // facultatif : styles propres au jeu
  D: [],
  aide: `<li>Les règles, une ligne par idée. La pause et les coupures sont expliquées automatiquement.</li>`,

  // ----- Règles (obligatoire) -----
  preparer(S) { return melange(modele.D.length).slice(0, modele.manches); }, // renvoie S.ids : le contenu de chaque manche
  duree(S) { return 30; },                                                    // secondes pour la manche S.i
  reveler(S) { S.revele = {}; },                                              // calcule le résultat, met à jour j.score...
  // Fin de partie, lue par le salon pour la série de 5 parties :
  //  - jeu "equipe" (coop) : gagne(S) renvoie true si l'équipe a gagné ;
  //  - jeu "versus" : rien à écrire, le plus haut j.score marque 1 point (égalité parfaite : personne).
  // gagne(S) { return false; },
  effets(S) { return []; },   // gages et récompenses gardés dans le salon : [{ type: "recompense" | "gage", titre, texte, ids: [ids des joueurs] }]

  // ----- Règles (facultatif) -----
  // nouvelleManche(S) {},            // prépare l'état au début de chaque manche
  // action(S, j, m) { return true; } // traite un message d'un joueur ; renvoie true si l'état a changé
  // suivante(S) { return "manche"; } // "manche" ou "fin" ; sinon on passe simplement à la manche suivante

  // ----- Écrans : renvoient du HTML. c = { S, j (moi), tous, reste (secondes), hote } -----
  vueQuestion(c) { return `<h2>Question ${c.S.i + 1}</h2>${chrono(c.reste)}<button class="fort" id="ok" data-son="valide">Valider</button>${pastilles(c.tous)}`; },
  vueReveal(c) { return `<h2>Résultats</h2>${c.hote ? `<button class="fort" id="suite">Suite</button>` : ""}<p>Suite automatique dans ${rebours(c.reste)} s</p>`; },
  // Pas de bouton ici : « Partie suivante » et « Quitter » sont ajoutés par le salon, avec les gages et la série.
  vueFin(c) { return `<h1>Fin !</h1>${c.tous.map(([id, p]) => ligne(nom(id, p), `${p.score} point(s)`, "", p.c)).join("")}`; },

  // ----- Facultatif : boutons propres au jeu, clavier, sons, effets -----
  // lier(c) { $("app").querySelectorAll("[data-x]").forEach(b => { b.onclick = () => signe({ action: "x" }); }); },
  // surTouche(e) {},
  // surRendu(S) {},                                 // appelé à chaque affichage
  // effetReveal(S, moi) {},                         // effet visuel à l'arrivée des résultats (voir tampon, eclair, chuteBillets, pluie dans core/anim.js)
  // sonReveal(S, moi) { return "gagne"; },          // clic valide debut revele gagne rate fanfare triste pause reprise billet trappe boom atchoum
  // sonFin(S, moi) { return { son: "fanfare", pluie: ["★", "●"] }; }
};

export default modele;
