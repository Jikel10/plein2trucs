// Liste des jeux disponibles. Chaque jeu s'y inscrit depuis main.js.
export const JEUX = {};
export const enregistrer = jeu => { JEUX[jeu.id] = jeu; return jeu; };
