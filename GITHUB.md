# Mettre Plein2trucs sur GitHub (une fois), puis juste « commit »

Après cette mise en place, **tu ne glisses plus jamais de dossier sur Netlify** : tu modifies dans VS Code, tu fais « Commit » puis « Sync », et le site se met à jour tout seul en 30 secondes.

## 1. Installer (une seule fois)
1. **Git** : https://git-scm.com/downloads (tout laisser par défaut).
2. **VS Code** : https://code.visualstudio.com
3. Un compte gratuit sur https://github.com

## 2. Ouvrir le projet dans VS Code
1. Dézipper `plein2trucs-v3.zip`. Tu obtiens un dossier `plein2trucs` (il contient `site`, `outils`, `netlify.toml`...).
2. VS Code → *Fichier → Ouvrir le dossier* → choisis `plein2trucs`.
3. Copie ton `config.js` (URL + clé **publique** Supabase) dans `plein2trucs/site/`. Cette clé publique peut aller sur GitHub. **Jamais** la clé secrète.

## 3. Envoyer sur GitHub (une seule fois)
1. Icône « Source Control » (la 3e à gauche, 3 ronds reliés) → **Initialize Repository**.
2. En bas, écris un message (par exemple « premier envoi ») → **Commit** (accepte « Stage all »).
3. **Publish Branch** → connecte-toi à GitHub si on te le demande → choisis **Private** (ou Public, comme tu veux) → valide.

## 4. Relier Netlify à GitHub (une seule fois)
1. Netlify → *Add new site → Import an existing project → GitHub* → choisis le dépôt `plein2trucs`.
2. Ne change rien : `netlify.toml` fournit déjà la commande de build (`node outils/liste-jeux.mjs`) et le dossier publié (`site`). Clique **Deploy**.
3. Garde le même nom de site que d'habitude si tu veux garder ton adresse : tu peux aussi relier le dépôt à ton site existant (*Site configuration → Build & deploy → Link repository*).

## 5. Ensuite, à chaque modification
1. Modifier ou ajouter des fichiers dans VS Code (ou me donner le concept d'un jeu et coller les fichiers que je te rends).
2. Source Control → message → **Commit** → **Sync Changes**.
3. Netlify met en ligne tout seul. Tu peux suivre ça dans l'onglet *Deploys*.

## Ajouter un jeu
Voir `AJOUTER-UN-JEU.md` : un jeu = un fichier dans `site/js/jeux/` (+ ses données et son style). **Aucun autre fichier à modifier** : la liste des jeux est refaite automatiquement à chaque mise en ligne.
En cas de doute, tu peux la refaire toi-même : `node outils/liste-jeux.mjs` (dans le terminal de VS Code) puis commit.

## Chat vocal : si certains joueurs n'entendent personne
Le chat vocal est direct de joueur à joueur et gratuit. Sur certains réseaux (4G d'opérateurs stricts, wifi d'entreprise), la connexion directe est bloquée. Remède gratuit : un relais « TURN ».
1. Crée un compte gratuit chez un fournisseur TURN (par exemple Metered : https://www.metered.ca/tools/openrelay/, ou Cloudflare Calls).
2. Recopie ce qu'il te donne dans `site/config.js` :
   `turn: [{ urls: "turn:...", username: "...", credential: "..." }]`
3. Commit + Sync. Les identifiants TURN sont visibles dans le site : ce sont des identifiants jetables prévus pour ça, jamais ton mot de passe de compte.
