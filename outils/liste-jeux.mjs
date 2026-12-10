// Écrit site/js/jeux/liste.json : la liste des jeux, trouvée toute seule.
// Un jeu = un fichier site/js/jeux/<nom>.js qui contient « export default ».
// Les fichiers commençant par _ et les fichiers d'aide (sans « export default ») sont ignorés.
// Lancé automatiquement par Netlify à chaque mise en ligne (voir netlify.toml). À la main : node outils/liste-jeux.mjs
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dossier = join(dirname(fileURLToPath(import.meta.url)), "..", "site", "js", "jeux");
const jeux = readdirSync(dossier)
  .filter(f => f.endsWith(".js") && !f.startsWith("_") && f !== "registre.js")
  .filter(f => /export\s+default/.test(readFileSync(join(dossier, f), "utf8")))
  .map(f => f.slice(0, -3)).sort();
writeFileSync(join(dossier, "liste.json"), JSON.stringify(jeux, null, 1) + "\n");
console.log("Jeux trouvés :", jeux.join(", ") || "(aucun)");
