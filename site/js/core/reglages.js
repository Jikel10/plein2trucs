// Réglages du salon et accès à la mémoire du navigateur.
export const REGLES = {
  MAX: 5,            // joueurs par salon
  PING: 3000,        // signe de vie envoyé toutes les 3 s
  COUPE: 8000,       // sans nouvelles depuis 8 s : joueur « coupé »
  RELAIS: 10000,     // hôte muet depuis 10 s : un autre prend le relais
  PLACE: 90000,      // place gardée 90 s après une coupure
  PAUSE_MAX: 120000, // une pause dure 2 minutes au plus
  REVEL: 12000,      // durée d'affichage des résultats d'une manche
  MARGE: 1500,       // délai accordé aux réponses de dernière seconde
  PARTIES: 5,        // parties dans un salon, puis le salon est clôturé
  VICTOIRES: 3       // salon coop : victoires nécessaires sur ces parties
};
export const CFG = window.P2T_CONFIG || {};
export const EN_LIGNE = !!(CFG.url && CFG.cle && window.supabase);

// Mode essai (sans Supabase) : un joueur par onglet, donc sessionStorage.
const stock = () => { try { return EN_LIGNE ? localStorage : sessionStorage; } catch (e) { return null; } };
export const lire = k => { try { return JSON.parse(stock().getItem(k)); } catch (e) { return null; } };
export const ecrire = (k, v) => { try { stock().setItem(k, JSON.stringify(v)); } catch (e) {} };
export const effacer = k => { try { stock().removeItem(k); } catch (e) {} };
