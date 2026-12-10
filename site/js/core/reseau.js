// Transport : Supabase Realtime en ligne (avec reconnexion automatique), BroadcastChannel en mode essai (entre onglets).
import { E } from "./etat.js";
import { CFG, EN_LIGNE } from "./reglages.js";

const ATTENTE_MAX = 6000; // un canal qui n'est pas prêt après 6 s est recréé

export function ouvrir(salon, surMessage) {
  E.depuis = 0;
  if (EN_LIGNE) {
    const client = ouvrir.client || (ouvrir.client = window.supabase.createClient(CFG.url, CFG.cle, { realtime: { params: { eventsPerSecond: 20 } } }));
    let c = null, ferme = false, essai = 0, veille = null;

    const lancer = () => {
      if (ferme) return;
      const ce = c = client.channel("p2t-" + salon, { config: { broadcast: { self: false } } });
      ce.on("broadcast", { event: "m" }, ({ payload }) => surMessage(payload));
      clearTimeout(veille);
      veille = setTimeout(() => { if (c === ce && !E.connecte) relancer(); }, ATTENTE_MAX);
      ce.subscribe(statut => {
        if (ferme || c !== ce) return; // ancien canal : on ignore
        if (statut === "SUBSCRIBED") {
          clearTimeout(veille);
          if (!E.connecte) E.depuis = Date.now();
          E.connecte = true; essai = 0;
        } else if (statut === "CHANNEL_ERROR" || statut === "TIMED_OUT" || statut === "CLOSED") {
          E.connecte = false;
          relancer();
        }
        E.rendre();
      });
    };
    // Recrée le canal après une courte attente (1 s, 2 s, 3 s... jusqu'à 5 s).
    const relancer = () => {
      if (ferme) return;
      const vieux = c; c = null; E.connecte = false;
      if (vieux) { try { client.removeChannel(vieux); } catch (e) {} }
      essai++;
      setTimeout(lancer, Math.min(5000, 1000 * essai));
    };
    const retour = () => { if (!ferme && !E.connecte) { essai = 0; relancer(); } };
    window.addEventListener("online", retour);

    lancer();
    return {
      envoyer: m => { if (E.connecte && c) c.send({ type: "broadcast", event: "m", payload: m }); },
      fermer: () => {
        ferme = true; clearTimeout(veille); window.removeEventListener("online", retour);
        E.connecte = false;
        if (c) client.removeChannel(c);
      }
    };
  }
  const b = new BroadcastChannel("p2t-" + salon);
  E.connecte = true; E.depuis = Date.now();
  b.onmessage = e => surMessage(e.data);
  return { envoyer: m => b.postMessage(m), fermer: () => b.close() };
}
