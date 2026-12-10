// À remplir avec les informations de TON projet Supabase.
// Uniquement l'URL et la clé PUBLIQUE (« publishable » ou « anon »).
// Ne mets JAMAIS ici la clé secrète (« secret » ou « service_role »).
window.P2T_CONFIG = {
  url: "https://fzdaoppwpikadzrfewdu.supabase.co",
  cle: "sb_publishable_xKdrvWY-T8klA50Lnc12nA_FywR4G-p",
  turn: [
      {
        urls: "stun:stun.relay.metered.ca:80",
      },
      {
        urls: "turn:global.relay.metered.ca:80",
        username: "6dc85e13b325c2a4057f4f77",
        credential: "bDJkuNgXdWAc2iGP",
      },
      {
        urls: "turn:global.relay.metered.ca:80?transport=tcp",
        username: "6dc85e13b325c2a4057f4f77",
        credential: "bDJkuNgXdWAc2iGP",
      },
      {
        urls: "turn:global.relay.metered.ca:443",
        username: "6dc85e13b325c2a4057f4f77",
        credential: "bDJkuNgXdWAc2iGP",
      },
      {
        urls: "turns:global.relay.metered.ca:443?transport=tcp",
        username: "6dc85e13b325c2a4057f4f77",
        credential: "bDJkuNgXdWAc2iGP",
      },
  ]
};
// Tant que c'est vide, le jeu fonctionne en mode essai : entre onglets du même navigateur.
