# Plein2trucs

Des mini-jeux à plusieurs, dans le navigateur (PC, Android, iPhone), gratuits.
Jeux actuels : **Le Juste Pif** (versus), **On juge ?**, **Money Flop** et **Le carrefour infernal** (coop).

## Comment se joue un salon

- À la création, l'hôte choisit **salon coop** ou **salon versus**. Le salon dure **5 parties**, puis il est clôturé.
- **Coop** : on joue ensemble ; 3 victoires sur 5 = série gagnée (grande fête). **Versus** : 1 point par partie gagnée, podium à la fin (les ex æquo partagent la marche).
- Les **gages et récompenses** gagnés restent affichés pendant toute la vie du salon.
- Pendant les 5 dernières secondes d'une question, une musique de suspense se lance.

## Où est quoi

```
site/                      ← le dossier à mettre en ligne
  index.html               page unique (coquille)
  config.js                TES clés Supabase (à créer, voir plus bas)
  solo.html                Juste Pif en solo
  css/                     base.css, ecrans.css, serie.css, animations.css, jeux/…
  js/main.js               point d'entrée : liste des jeux
  js/core/                 noyau commun : salon, série de parties, réseau, écrans, sons, animations
  js/jeux/                 un fichier par jeu (pif.js, juge.js, flop.js, carrefour.js + carrefour-moteur.js et carrefour-dessin.js) + _modele.js
  data/                    questions et cartes (pif.json, juge.json, flop.json)
  sw.js, manifest…, icônes installation sur le téléphone
AJOUTER-UN-JEU.md          mode d'emploi pour créer un nouveau jeu
```

## Modifier le contenu sans toucher au code

- **Questions du Juste Pif** : `site/data/pif.json`. Chaque ligne : `["question", bonne réponse, secondes, écart « très proche », écart « pas loin »]`.
- **Cartes de On juge ?** : `site/data/juge.json`. Une phrase par ligne.
- **Questions de Money Flop** : `site/data/flop.json`. Chaque ligne : `["question", "bonne réponse", "fausse 1", "fausse 2", "fausse 3"]`.

Attention aux virgules : chaque ligne finit par une virgule, sauf la dernière. Après un changement, recharge la page deux fois (la première met à jour le cache).

## Mise en ligne

1. Copie ton `config.js` (avec l'URL et la clé **publique** Supabase) dans `site/`. Le modèle est `config.exemple.js`. Jamais la clé secrète.
2. **Netlify** : ouvre ton site, onglet **Deploys**, glisse le dossier `site` lui-même (celui qui contient `index.html`, `js`, `css` et `data`). Après la mise en ligne, `https://ton-site.netlify.app/data/pif.json` doit afficher du texte : sinon le dossier `data` manque et l'écran affiche « Impossible de charger les jeux » avec le nom du fichier en échec.

## Avec GitHub (conseillé maintenant)

1. Crée un dépôt (gratuit, il peut être privé) sur github.com.
2. « Add file » puis « Upload files » : envoie tout le contenu de ce dossier (y compris ton `config.js` dans `site/`). La clé publique Supabase peut y figurer, la clé secrète jamais.
3. Sur Netlify : « Add new site » puis « Import from Git », choisis le dépôt et mets **`site`** comme dossier à publier (publish directory). Aucune commande de build.
4. À chaque changement envoyé sur GitHub, le site se met à jour tout seul, et l'historique permet de revenir en arrière.

## Tester chez soi

Dans `site` : `python3 -m http.server 8123`, puis `http://localhost:8123` dans plusieurs onglets (mode essai sans Supabase).

## Le carrefour infernal
- Le moteur (`js/jeux/carrefour-moteur.js`) ne touche pas à l'écran : cartes, voitures et colère se règlent en haut du fichier (`CARTES`, constante `CHARGE` pour la difficulté globale).
- Pour ajouter une carte : une ligne dans `CARTES` (flux par bras, probabilités de prioritaires/pannes/bus/piétons, bras fermés) et son décor dans `decor()` de `carrefour-dessin.js`.

## Version 3
- **Jeux ajoutés sans toucher au reste** : voir `AJOUTER-UN-JEU.md`.
- **GitHub + Netlify automatique** : voir `GITHUB.md` (commit = mise en ligne).
- **Chat vocal** : bouton « 🎤 Voix » dans la barre du haut, une fois dans un salon. Micro / muet, quitter, et toucher un joueur pour ne plus l'entendre. Le joueur qui parle a un halo. Voix directe de joueur à joueur (WebRTC), gratuite ; sans micro, on peut juste écouter. Relais TURN facultatif dans `config.js` pour les réseaux bloquants (voir `GITHUB.md`). Sur iPhone, le micro demande une autorisation au premier appui.
