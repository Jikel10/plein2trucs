// Petits outils sans dépendance, utilisables partout.
export const $ = id => document.getElementById(id);
export const echap = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const hasard = a => a[Math.floor(Math.random() * a.length)];
/** Mélange équitable. Avec un nombre n : les entiers 0..n-1 dans le désordre. */
export const melange = x => {
  const a = typeof x === "number" ? [...Array(x).keys()] : [...x];
  for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; }
  return a;
};
export const euros = n => n.toLocaleString("fr-FR") + " €";
export const pseudo = () =>
  hasard(["Licorne", "Loutre", "Patate", "Banane", "Girafe", "Tortue", "Moufle", "Chaussette"]) + " " +
  hasard(["Magique", "Pressée", "Zinzin", "Farceuse", "Majestueuse", "Rigolote", "Timide", "Volante"]);
/** Branche une action sur un bouton s'il est à l'écran. */
export const clic = (id, fn) => { const e = $(id); if (e) e.onclick = fn; };
