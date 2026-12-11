// Cher guide : les 7 mini-jeux des guides. Chacun se monte dans une zone vide et appelle fin(true | false) une seule fois.
// Tous sont jouables d'un doigt, sans clavier, et gagnent en difficulté avec le niveau n (0 = premier, 6 = dernier).

/** Hasard reproductible : même graine, même mini-jeu. */
export function graineRnd(a) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h | 0; };

const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];
const entier = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1));
const melanger = (rnd, a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const bouton = (txt, cb, cls = "") => { const b = el("button", "cg-btn " + cls, txt); b.onclick = cb; return b; };
const secoue = b => { b.classList.remove("secoue"); void b.offsetWidth; b.classList.add("secoue"); };
/** 4 propositions distinctes dont la bonne, mélangées. */
function options(rnd, bonne, proches) {
  const s = new Set([bonne]);
  for (const p of proches) { if (s.size >= 4) break; if (p !== bonne && Number.isFinite(p)) s.add(p); }
  let k = 1; while (s.size < 4) { s.add(bonne + k); k = k > 0 ? -k : -k + 1; }
  return melanger(rnd, [...s]);
}

/* 1. Questions pièges : la réponse évidente est souvent la mauvaise. */
const PIEGES = [
  ["Combien de fois peut-on soustraire 10 de 100 ?", "Une seule fois", "10 fois", "9 fois"],
  ["Un fermier a 17 moutons. Tous sauf 9 meurent. Combien lui en reste-t-il ?", "9", "8", "0"],
  ["Combien de mois de l'année ont au moins 28 jours ?", "12", "1", "2"],
  ["Tu as 3 pommes et tu en prends 2. Combien en as-tu ?", "2", "1", "3"],
  ["Qu'est-ce qui pèse le plus lourd ?", "Pareil, c'est un kilo dans les deux cas", "Un kilo de plomb", "Un kilo de plumes"],
  ["Une maison a ses quatre murs orientés plein sud. Un ours passe. De quelle couleur est-il ?", "Blanc", "Brun", "Noir"],
  ["Dans une course, tu doubles le deuxième. Tu es maintenant...", "Deuxième", "Premier", "Troisième"],
  ["Le docteur te donne 3 comprimés, à prendre toutes les demi-heures. Ça dure combien de temps ?", "1 heure", "1 h 30", "2 heures"],
  ["Quelle est la moitié de 2 + 2 ?", "3", "2", "4"],
  ["Dans le noir, tu as une allumette, une bougie et un poêle à bois. Que allumes-tu en premier ?", "L'allumette", "La bougie", "Le poêle"],
  ["Combien d'animaux de chaque espèce Moïse a-t-il emmenés dans l'arche ?", "Aucun : c'était Noé", "Deux", "Sept"],
  ["5 chats attrapent 5 souris en 5 minutes. Combien de minutes pour 100 chats et 100 souris ?", "5 minutes", "100 minutes", "1 minute"],
  ["Un train électrique va vers l'est. De quel côté part sa fumée ?", "Il n'y a pas de fumée", "Vers l'ouest", "Vers l'est"],
  ["Quel jour vient juste après « avant-hier » ?", "Hier", "Aujourd'hui", "Demain"],
  ["Un coq pond un œuf en haut d'un toit pointu. De quel côté tombe l'œuf ?", "Un coq ne pond pas", "À gauche", "À droite"],
  ["Combien font 0 × 1000 + 1 ?", "1", "0", "1001"]
];
const pieges = {
  nom: "Question piège", consigne: "Attention : la réponse évidente est souvent fausse !", duree: () => 25,
  monter(z, n, rnd, fin) {
    const qs = melanger(rnd, PIEGES).slice(0, n >= 5 ? 3 : n >= 3 ? 2 : 1); let i = 0;
    const suite = () => {
      z.innerHTML = ""; const [q, bon, ...mauv] = qs[i];
      z.append(el("p", "cg-q", q), el("p", "cg-petit", qs.length > 1 ? `Question ${i + 1} sur ${qs.length}` : ""));
      melanger(rnd, [bon, ...mauv]).forEach(t => z.append(bouton(t, () => { if (t === bon) { if (++i >= qs.length) fin(true); else suite(); } else fin(false); })));
    };
    suite();
  }
};

/* 2. Séquence : regarde, puis refais. */
const COULEURS = [["#E5484D", "▲"], ["#3B82F6", "●"], ["#2FBF5B", "■"], ["#FFB020", "◆"]];
const sequence = {
  nom: "Séquence", consigne: "Regarde la suite de lumières, puis refais-la dans le même ordre.", duree: n => 20 + (3 + Math.floor(n / 2)) * 2,
  monter(z, n, rnd, fin) {
    const len = 3 + Math.floor(n / 2), suite = Array.from({ length: len }, () => entier(rnd, 0, 3));
    const msg = el("p", "cg-petit", "Regarde..."), grille = el("div", "cg-pads"); z.append(msg, grille);
    const pads = COULEURS.map(([c, s], i) => { const b = el("button", "cg-pad", s); b.style.setProperty("--c", c); b.disabled = true; grille.append(b); return b; });
    const flash = i => { pads[i].classList.add("allume"); setTimeout(() => pads[i].classList.remove("allume"), 380); };
    let k = 0;
    suite.forEach((p, t) => setTimeout(() => { if (z.isConnected) flash(p); }, 700 + t * 650));
    setTimeout(() => {
      if (!z.isConnected) return;
      msg.textContent = "À toi !"; pads.forEach((b, i) => { b.disabled = false; b.onclick = () => { flash(i); if (i !== suite[k]) return fin(false); if (++k >= suite.length) fin(true); }; });
    }, 700 + len * 650);
  }
};

/* 3. Dans l'ordre : touche les numéros de 1 à N le plus vite possible. */
const ordre = {
  nom: "Dans l'ordre", consigne: "Touche les numéros dans l'ordre : 1, 2, 3...", duree: n => 12 + 5 + n + Math.round((5 + n) * 1.2),
  monter(z, n, rnd, fin) {
    const N = 5 + n, grille = el("div", "cg-ordre"); z.append(grille);
    const cases = melanger(rnd, Array.from({ length: 20 }, (_, i) => i)).slice(0, N), nums = melanger(rnd, Array.from({ length: N }, (_, i) => i + 1));
    let suivant = 1;
    for (let i = 0; i < 20; i++) {
      const k = cases.indexOf(i);
      if (k < 0) { grille.append(el("span")); continue; }
      const v = nums[k], b = bouton(String(v), () => { if (v === suivant) { b.classList.add("fait"); b.disabled = true; if (++suivant > N) fin(true); } else secoue(b); }, "cg-rond");
      grille.append(b);
    }
  }
};

/* 4. L'intrus : un seul symbole est différent des autres. */
const PAIRES = [["O", "Q"], ["M", "N"], ["E", "F"], ["b", "d"], ["p", "q"], ["🙂", "🙃"], ["▲", "△"], ["6", "9"], ["I", "l"]];
const intrus = {
  nom: "L'intrus", consigne: "Un seul symbole est différent des autres : touche-le !", duree: n => 20 + (1 + (n >= 3) + (n >= 5)) * 5,
  monter(z, n, rnd, fin) {
    const manches = 1 + (n >= 3) + (n >= 5), g = 4 + Math.floor(n / 2); let m = 0;
    const suite = () => {
      z.innerHTML = ""; const [a, b] = rnd() < 0.5 ? pick(rnd, PAIRES) : pick(rnd, PAIRES).slice().reverse(), bon = entier(rnd, 0, g * g - 1);
      z.append(el("p", "cg-petit", manches > 1 ? `Grille ${m + 1} sur ${manches}` : ""));
      const gr = el("div", "cg-intrus"); gr.style.setProperty("--g", g); z.append(gr);
      for (let i = 0; i < g * g; i++) gr.append(bouton(i === bon ? b : a, () => { if (i === bon) { if (++m >= manches) fin(true); else suite(); } else fin(false); }, "cg-sym"));
    };
    suite();
  }
};

/* 5. Anagramme : remets les lettres dans l'ordre pour retrouver le mot. */
const MOTS = { 4: ["lune", "pain", "miel", "bois", "vent", "rose", "nuit", "sable"], 5: ["pomme", "plage", "livre", "fleur", "nuage", "chien", "table", "pizza"], 6: ["souris", "jardin", "maison", "orange", "cheval", "tortue", "ballon", "soleil"], 7: ["fromage", "musique", "voyage", "horloge", "cuisine", "chateau"] };
const anagramme = {
  nom: "Anagramme", consigne: "Touche les lettres dans le bon ordre pour écrire un mot.", duree: n => 25 + [4, 4, 5, 5, 6, 6, 7][n],
  monter(z, n, rnd, fin) {
    const mot = pick(rnd, MOTS[[4, 4, 5, 5, 6, 6, 7][n]]);
    let lettres; do { lettres = melanger(rnd, mot.split("")); } while (lettres.join("") === mot);
    const sortie = el("div", "cg-mot", ""), bac = el("div", "cg-lettres"); z.append(sortie, bac);
    let saisi = []; const boutons = lettres.map((l, i) => { const b = bouton(l.toUpperCase(), () => { saisi.push(i); b.disabled = true; maj(); }, "cg-lettre"); bac.append(b); return b; });
    const rendre = () => { sortie.textContent = saisi.map(i => lettres[i].toUpperCase()).join(" ") || "·"; };
    const maj = () => {
      rendre();
      if (saisi.length === mot.length) {
        if (saisi.map(i => lettres[i]).join("") === mot) return fin(true);
        secoue(sortie); saisi = []; boutons.forEach(b => { b.disabled = false; }); setTimeout(rendre, 300);
      }
    };
    z.append(bouton("Effacer", () => { saisi = []; boutons.forEach(b => { b.disabled = false; }); rendre(); }, "cg-petit-btn")); rendre();
  }
};

/* 6. Suite logique : quel est le nombre suivant ? */
function suiteLogique(rnd, n) {
  const t = Math.min(6, Math.floor(rnd() * (n + 2)));
  let s = [], d;
  if (t === 0) { d = entier(rnd, 2, 5); const a = entier(rnd, 1, 9); s = [0, 1, 2, 3, 4, 5].map(i => a + d * i); }
  else if (t === 1) { d = entier(rnd, 3, 9); const a = entier(rnd, 10, 40); s = [0, 1, 2, 3, 4, 5].map(i => a - d * i); }
  else if (t === 2) { const a = entier(rnd, 1, 3), f = pick(rnd, [2, 3]); s = [0, 1, 2, 3, 4, 5].map(i => a * f ** i); d = s[5] - s[4]; }
  else if (t === 3) { const a = entier(rnd, 1, 8), x = entier(rnd, 2, 5), y = entier(rnd, 6, 9); s = [a]; for (let i = 1; i < 6; i++) s.push(s[i - 1] + (i % 2 ? x : y)); d = 2; }
  else if (t === 4) { const a = entier(rnd, 1, 4); s = [0, 1, 2, 3, 4, 5].map(i => (a + i) ** 2); d = 2 * (a + 5) + 1; }
  else if (t === 5) { const a = entier(rnd, 1, 9); s = [a]; for (let i = 1; i < 6; i++) s.push(s[i - 1] + i + 1); d = 7; }
  else { const a = entier(rnd, 1, 3), b = entier(rnd, 2, 5); s = [a, b]; for (let i = 2; i < 6; i++) s.push(s[i - 1] + s[i - 2]); d = s[4]; }
  const bonne = s[5];
  return { vus: s.slice(0, 5), bonne, ch: options(rnd, bonne, [bonne + 1, bonne - 1, bonne + d, bonne - d, bonne + 2, bonne + 10]) };
}
const suiteJeu = {
  nom: "Suite logique", consigne: "Quel nombre continue la suite ?", duree: () => 25,
  monter(z, n, rnd, fin) {
    const manches = 1 + (n >= 3) + (n >= 5); let m = 0;
    const suite = () => {
      z.innerHTML = ""; const q = suiteLogique(rnd, n);
      z.append(el("p", "cg-q", q.vus.join("  ·  ") + "  ·  ?"), el("p", "cg-petit", manches > 1 ? `Suite ${m + 1} sur ${manches}` : ""));
      q.ch.forEach(v => z.append(bouton(String(v), () => { if (v === q.bonne) { if (++m >= manches) fin(true); else suite(); } else fin(false); })));
    };
    suite();
  }
};

/* 7. Calcul éclair : trois calculs de tête d'affilée. */
function calcul(rnd, n) {
  let txt, r;
  const a = entier(rnd, 2, 9), b = entier(rnd, 2, 9), c = entier(rnd, 2, 9), d = entier(rnd, 2, 9);
  if (n === 0) { const x = entier(rnd, 8, 29), y = entier(rnd, 5, 19); txt = `${x} + ${y}`; r = x + y; }
  else if (n === 1) { const x = entier(rnd, 20, 60), y = entier(rnd, 6, 19); txt = `${x} − ${y}`; r = x - y; }
  else if (n === 2) { txt = `${a} × ${b}`; r = a * b; }
  else if (n === 3) { txt = `${a} × ${b} + ${c}`; r = a * b + c; }
  else if (n === 4) { const x = a * b + c; txt = `${x} − ${c} − ${b}`; r = x - c - b; }
  else if (n === 5) { txt = `(${a} + ${b}) × ${c}`; r = (a + b) * c; }
  else { txt = `${a} × ${b} + ${c} × ${d}`; r = a * b + c * d; }
  return { txt, r, ch: options(rnd, r, [r + 1, r - 1, r + 10, r - 10, r + 2, r - 2]) };
}
const calculJeu = {
  nom: "Calcul éclair", consigne: "Trois calculs de tête d'affilée. Une erreur et c'est perdu !", duree: () => 25,
  monter(z, n, rnd, fin) {
    let m = 0;
    const suite = () => {
      z.innerHTML = ""; const q = calcul(rnd, n);
      z.append(el("p", "cg-q cg-gros", q.txt + " = ?"), el("p", "cg-petit", `Calcul ${m + 1} sur 3`));
      const g = el("div", "cg-choix4"); z.append(g);
      q.ch.forEach(v => g.append(bouton(String(v), () => { if (v === q.r) { if (++m >= 3) fin(true); else suite(); } else fin(false); })));
    };
    suite();
  }
};

export const DEFIS = [pieges, sequence, ordre, intrus, anagramme, suiteJeu, calculJeu];
