// État du joueur sur cet appareil. S = état de la partie, décidé par l'hôte et partagé avec tout le salon.
import { lire, ecrire } from "./reglages.js";
import { pseudo } from "./outils.js";
import { JEUX } from "../jeux/registre.js";

export const E = {
  S: null,            // état partagé (joueurs, phase, manche...)
  code: null,         // code du salon
  canal: null,        // connexion au salon
  connecte: false,
  depuis: 0,          // heure à laquelle la connexion est devenue prête
  recu: 0,            // dernière nouvelle de l'hôte
  fin: 0,             // heure de fin de la manche
  boucles: [],
  message: "",
  vus: {},            // id -> dernier signe de vie entendu
  brouillon: { m: -1, rep: "", ok: false }, // ce que je saisis avant d'envoyer
  invite: "",         // code reçu par lien d'invitation
  moi: null,
  rendre: () => {}    // branché par ui.js
};
E.moi = lire("p2t-moi") || { id: Math.random().toString(36).slice(2, 10), nom: pseudo(), essais: 3 };
ecrire("p2t-moi", E.moi);

export const hote = () => !!E.S && E.S.hote === E.moi.id;
export const places = () => Object.entries(E.S.joueurs).filter(([, j]) => !j.parti);
export const actifs = () => Object.entries(E.S.joueurs).filter(([, j]) => j.joue && j.la);
export const jeu = () => JEUX[E.S && E.S.jeu];
/** Jeux jouables dans un salon : coop = jeux « equipe », versus = jeux « versus ». */
export const jeuxDe = regle => Object.values(JEUX).filter(g => (g.mode === "equipe") === (regle === "coop"));
