// Suggestions de jeux ou de modifications : ouvre WhatsApp (lien wa.me, message déjà écrit) ou, à défaut, un formulaire/Google Docs.
// Réglage dans config.js : whatsapp: "261XXXXXXXXX" (numéro international, sans + ni espaces) et/ou formulaire: "https://..." (Google Forms/Docs).
import { $, echap } from "./outils.js";
import { E } from "./etat.js";

const cfg = () => window.P2T_CONFIG || {};
export const suggestionsActives = () => true;

export function ouvrirSuggestion() {
  let d = $("suggest");
  if (!d) {
    d = document.createElement("dialog"); d.id = "suggest"; d.setAttribute("aria-labelledby", "suggest-titre");
    document.body.append(d);
  }
  const c = cfg(), wa = String(c.whatsapp || "").replace(/\D/g, ""), form = String(c.formulaire || "");
  d.innerHTML = `<h2 id="suggest-titre">💡 Une idée ? Un souci ?</h2>
  <p>Propose un jeu, une modification, ou signale un bug.</p>
  <select id="sg-type" aria-label="Type de message"><option>Idée de jeu</option><option>Modification d'un jeu</option><option>Bug</option><option>Autre</option></select>
  <textarea id="sg-txt" rows="5" maxlength="800" placeholder="Écris ton message ici..."></textarea>
  <p id="sg-info" class="sg-info"></p>
  ${wa ? `<button class="fort" id="sg-wa">Envoyer par WhatsApp</button>` : ""}
  ${form ? `<a class="sg-lien" href="${echap(form)}" target="_blank" rel="noopener">Ouvrir le formulaire</a>` : ""}
  <button id="sg-copie">Copier le message</button>
  <button id="sg-ferme">Fermer</button>`;
  const msg = () => `[Plein2trucs · ${$("sg-type").value}] ${$("sg-txt").value.trim()} (de ${E.moi ? E.moi.nom : "?"})`;
  const info = t => { $("sg-info").textContent = t; };
  const vide = () => { if (!$("sg-txt").value.trim()) { info("Écris d'abord ton message."); $("sg-txt").focus(); return true; } return false; };
  if (wa) $("sg-wa").onclick = () => { if (vide()) return; window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg())}`, "_blank", "noopener"); info("WhatsApp s'ouvre : appuie sur Envoyer pour finir."); };
  $("sg-copie").onclick = async () => { if (vide()) return; try { await navigator.clipboard.writeText(msg()); info("Message copié !"); } catch (e) { info("Copie impossible : sélectionne le texte à la main."); } };
  $("sg-ferme").onclick = () => d.close();
  if (!wa && !form) info("Le créateur n'a pas encore branché de messagerie : copie ton message et envoie-le lui directement.");
  if (d.showModal) d.showModal(); else d.setAttribute("open", "");
}
