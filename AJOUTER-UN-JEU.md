# Ajouter un jeu (v3) : un seul fichier à déposer

1. Copie `site/js/jeux/_modele.js` sous le nom `site/js/jeux/monjeu.js` et remplis-le.
2. (Si besoin) ajoute ses données dans `site/data/` et son style dans `site/css/jeux/` : le jeu les déclare lui-même (`donnees`, `css`).
3. Commit + Sync (voir `GITHUB.md`). **Rien d'autre** : le site trouve le jeu tout seul (la liste `site/js/jeux/liste.json` est refaite à chaque mise en ligne par `outils/liste-jeux.mjs`).

Règles du dossier `site/js/jeux/` :
- un fichier qui contient `export default` = un jeu ; un fichier commençant par `_` ou sans `export default` = un fichier d'aide (par exemple `_monjeu-moteur.js`) ;
- un jeu cassé est ignoré (message dans la console), les autres restent jouables ;
- tes sons se déclarent dans ton fichier : `import { SONS, note, souffle } from "../core/son.js"; Object.assign(SONS, { monson: () => note(440, 0, 0.1) });` (voir rondpoint.js).

- options facultatives d'un jeu : `sansSuspense: true` coupe la musique de suspense et l'écran qui bat des 5 dernières secondes (utile si le temps est un indice, comme dans Tic Tac) ; `surRendu(S)` sert aussi à lancer un chrono local au début d'une manche.

La suite de ce fichier décrit l'interface d'un jeu.

---

# Ajouter un jeu à Plein2trucs

Un jeu = **un fichier de règles et d'écrans**, éventuellement un fichier de données et un fichier de styles.
Salons, série de 5 parties, victoires coop, points et podium versus, gages et récompenses gardés, couleurs des joueurs, pause, coupures, relais d'hôte, chrono, musique de suspense, sons et animations sont déjà gérés.

## Les 4 étapes

1. **Copier** `site/js/jeux/_modele.js` vers `site/js/jeux/monjeu.js` et remplir les règles et les écrans.
2. **Inscrire** le jeu dans `site/js/main.js` : une ligne `import monjeu from "./jeux/monjeu.js";` et l'ajouter à la liste `[pif, juge, flop, monjeu]`.
3. **Données** (facultatif) : créer `site/data/monjeu.json` et indiquer `donnees: "data/monjeu.json"` dans le jeu. Le contenu arrive dans `monjeu.D`.
4. **Styles** (facultatif) : créer `site/css/jeux/monjeu.css` et indiquer `css: "css/jeux/monjeu.css"`.

Il n'y a rien d'autre à toucher : l'accueil, l'aide et le choix du jeu dans le salon se mettent à jour tout seuls.

## Ce que le jeu doit fournir

| Champ | Rôle |
|---|---|
| `id`, `nom`, `resume`, `mode`, `manches` | Identité du jeu. `mode: "equipe"` = le jeu apparaît dans les salons **coop** ; `mode: "versus"` = dans les salons **versus** |
| `aide` | Les règles, en `<li>`. La pause et les coupures sont ajoutées automatiquement |
| `preparer(S)` | Choisit le contenu de la partie, le renvoie (il devient `S.ids`) |
| `duree(S)` | Secondes de la manche en cours |
| `reveler(S)` | Calcule le résultat de la manche, met à jour `j.score`, remplit `S.revele` |
| `vueQuestion(c)`, `vueReveal(c)`, `vueFin(c)` | Les trois écrans, en HTML. `c = { S, j, tous, reste, hote }`. `vueFin` ne met **pas** de boutons : le salon ajoute « Partie suivante », « Quitter », la série et les gages |
| `gagne(S)` | **Jeux coop seulement** : `true` si l'équipe a gagné la partie (compte dans les 3 victoires sur 5) |
| `effets(S)` | Gages et récompenses de la partie : `[{ type: "recompense" ou "gage", titre, texte, ids }]`. Ils restent affichés tout le salon |

Facultatif : `nouvelleManche(S)`, `action(S, j, m)`, `suivante(S)`, `lier(c)`, `surTouche(e)`, `surRendu(S)`, `sonReveal(S, moi)`, `sonFin(S, moi)`, `effetReveal(S, moi)`, `tic(S, maintenant)`.

**Jeu versus** : à la fin, le plus haut `j.score` marque 1 point pour la série (égalité parfaite : personne). Remets bien les scores à jour dans `reveler`.

## Règles à respecter

- **Tout ce qui se joue passe par `S`** (l'état partagé). Ne garde rien d'important dans une variable locale : un autre joueur doit pouvoir devenir hôte à tout moment.
- **L'hôte décide** : les joueurs envoient leurs actions avec `signe({ action: "..." })`, l'hôte les reçoit dans `action(S, j, m)`.
- Les réponses des autres joueurs sont **cachées pendant la question**. Elles n'arrivent qu'avec `S.revele`.
- Boutons communs déjà branchés : `id="ok"` (valider) et `"suite"` (manche suivante, hôte). `retour` et `sortir` sont ajoutés par le salon en fin de partie. Un bouton avec `data-son="valide"` joue le son de validation.
- Utilise `pion(c)` et `ligne(...)` pour montrer la couleur et le symbole de chaque joueur.
- Pour afficher un chrono, `chrono(reste)` ; pour un compte à rebours dans une phrase, `rebours(reste)`.

## Tester

Les modules ne se chargent pas en double-cliquant sur `index.html`. Dans le dossier `site` :

```
python3 -m http.server 8123
```

puis ouvrir `http://localhost:8123` dans **plusieurs onglets** du même navigateur (mode essai, sans Supabase).

## Sons disponibles

`clic`, `valide`, `debut`, `revele`, `gagne`, `rate`, `fanfare`, `triste`, `pause`, `reprise`, `billet`, `trappe`, `boom`, `atchoum`.
Un nouveau son se crée dans `site/js/core/son.js` (une ligne dans `SONS`, avec `note(...)`).
La **musique de suspense** des 5 dernières secondes se lance toute seule pour tous les jeux.
Effets visuels (dans `core/anim.js`) : `pluie(symboles)`, `secouer()`, `tampon("PERDU !")`, `eclair()`, `chuteBillets(n)`.

## Jeu en temps réel (exemple : le rond-point)
- `tic(S, maintenant)` est appelé par l'hôte environ 5 fois par seconde pendant la question : fais avancer ta simulation par pas fixes et renvoie `true` si l'état a changé.
- Mets `S.fini = true` pour terminer la manche avant la fin du chrono (le salon passe alors directement aux résultats).
- `vueQuestion` doit renvoyer un HTML **identique** d'un affichage à l'autre (sinon les boutons sont réécrits et les touchers perdus) : dessine dans un `<canvas>` et mets à jour le reste en JS (boucle `requestAnimationFrame` lancée dans `lier`).
