// Copie ce fichier sous le nom config.js puis remplis les deux valeurs de TON projet Supabase.
// Uniquement l'URL et la clé PUBLIQUE (« publishable » ou « anon »).
// Ne mets JAMAIS ici la clé secrète (« secret » ou « service_role »).
window.P2T_CONFIG = {
  url: "",
  cle: "",
  // Suggestions : ton numéro WhatsApp au format international sans + (ex. "261340000000") : le bouton ouvre WhatsApp avec le message prêt.
  whatsapp: "",
  // Ou un lien Google Forms / Google Docs ouvert en secours :
  formulaire: ""
  // Facultatif : relais TURN pour le chat vocal sur les réseaux qui bloquent la connexion directe (voir GITHUB.md).
  // turn: [{ urls: "turn:exemple.com:3478", username: "...", credential: "..." }]
};
// Tant que c'est vide, le jeu fonctionne en mode essai : entre onglets du même navigateur.
