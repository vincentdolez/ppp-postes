// Atelier IA de la séance 4 : une conversation sur 4 étapes, gardée sur l'appareil.
import { POSTES } from "./data.js";
import { SECTEURS } from "./secteurs.js";
import { PROMPTS_S4 } from "./s4.js";

const PROXY = location.hostname === "localhost" ? "http://localhost:3000/api/chat" : "https://ppp-atelier.vercel.app/api/chat";
const ENVOI = PROXY.replace(/chat$/, "envoi");
const CLE = "ppp-atelier-s4";
const CLE_ENVOI = "ppp-atelier-envoi"; // un seul envoi par appareil (F13)
const MAX = 1200;
const MIN = 20; // en dessous, on demande un fait plutôt qu'un « jsp »
const SEUIL_COMPTEUR = 1000;
const VERDICTS = { vrai: "Vrai", exagere: "Exagéré", invente: "Inventé" };
const ETAPES = [
  null,
  { nom: "Expansion", consigne: "L’IA vous interroge. Répondez avec des faits, même petits." },
  { nom: "Convergence", consigne: "On trie : l’IA doit montrer d’où vient chaque ligne. Vous jugez." },
  { nom: "Ciblage", consigne: "Ne cherchez pas à être moyen partout : trouvez où votre compétence est rare." },
  { nom: "Contre-épreuve", consigne: "Demandez-lui de vous contredire, plutôt que de vous rassurer." },
];
const MSG = {
  code: "Code inconnu. Vérifiez le code affiché au tableau.",
  ferme: "L’atelier est fermé. Utilisez “Copier le prompt” avec votre propre IA.",
  sature: "L’IA est saturée. Nouvel essai dans 20 secondes…",
  panne: "L’IA ne répond pas. Réessayez, ou utilisez “Copier le prompt”.",
  tropCourt: "Un peu court. Racontez un fait, même petit : ce que vous avez fait, avec qui, comment. Pas d’exemple ? Dites-le en une phrase.",
  horsSujet: (n) => `Message écarté. Ici, on fait l’exercice pour de vrai : répondez à la question avec un fait que vous avez vécu. ${n > 1 ? `Encore ${n} messages écartés et elle vous sera coupée.` : "Encore un message écarté et elle vous sera coupée."}`,
  quota: "Vous avez utilisé tous vos messages. Continuez avec “Copier le prompt” dans votre propre IA.",
  exclu: "Trop de messages écartés : l’IA intégrée est coupée. Continuez avec “Copier le prompt” dans votre propre IA.",
  ligneVide: "Écrivez d’abord votre ligne corrigée (étape 2).",
};

const $ = (sel) => document.querySelector(sel);
// Typographie française pour les textes de l'interface (pas pour les prompts).
const fr = (s) => s.replace(/ ([:;?!»])/g, " $1").replace(/« /g, "« ");

// État, gardé dans localStorage quand il est disponible
const vide = () => ({
  code: "",
  etape: 0,
  messages: [], // { role, content, etape, prompt? }
  envoyes: {}, // n° d'étape → prompt envoyé
  copies: {}, // n° d'étape → prompt copié pour sa propre IA (secours)
  champs: { v1: "", v2: "", v3: "", ligne: "", poste1: "", secteur1: "", poste2: "", secteur2: "", verifie: false, levier: "" },
});
let etat = charger();
let attente = false;
let ferme = ""; // message affiché quand l'IA intégrée n'est plus disponible
let retour = 1;
const bulles = new WeakMap(); // message → sa bulle dans le fil
const appareil = idAppareil();

// Identifiant de l'appareil, pour le quota du proxy ; « Tout recommencer » le garde.
function idAppareil() {
  try {
    let id = localStorage.getItem("ppp-atelier-appareil");
    if (!id) localStorage.setItem("ppp-atelier-appareil", (id = crypto.randomUUID()));
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

function charger() {
  try {
    const s = JSON.parse(localStorage.getItem(CLE));
    if (s) return { ...vide(), ...s, champs: { ...vide().champs, ...s.champs } };
  } catch {}
  return vide();
}
function sauver() {
  try {
    localStorage.setItem(CLE, JSON.stringify(etat));
  } catch {}
}

// Prompts et conditions de passage
function promptEtape(n) {
  const c = etat.champs;
  if (n === 1) return PROMPTS_S4.expansion;
  if (n === 2) return PROMPTS_S4.convergence;
  if (n === 3) return c.ligne.trim() ? PROMPTS_S4.ciblage(c.ligne.trim()) : "";
  if (n === 4) return c.poste1 && c.secteur1 ? PROMPTS_S4.contreEpreuve(c.poste1, c.secteur1) : "";
  return "";
}
// Les champs d'une étape n'apparaissent qu'une fois que l'IA y a répondu, ou en secours.
function champsOuverts(n) {
  return n === 1 || Boolean(ferme) || Boolean(etat.copies?.[n]) || etat.messages.some((m) => m.etape === n && m.role === "assistant");
}
function complete(n) {
  const c = etat.champs;
  if (!champsOuverts(n)) return false;
  if (n === 1) return etat.messages.some((m) => m.etape === 1 && m.role === "assistant" && /je sais/i.test(m.content) && /preuve/i.test(m.content));
  if (n === 2) return Boolean(c.v1 && c.v2 && c.v3 && c.ligne.trim());
  if (n === 3) return Boolean(c.poste1 && c.secteur1 && c.verifie);
  if (n === 4) return Boolean(c.levier.trim());
  return false;
}

function carte() {
  const c = etat.champs;
  const v = (k) => VERDICTS[c[k]] || "…";
  let cible = `${c.poste1 || "…"} × ${c.secteur1 || "…"}`;
  if (c.poste2 && c.secteur2) cible += ` (et ${c.poste2} × ${c.secteur2})`;
  return [
    `Ma compétence : ${c.ligne.trim()}`,
    `Mes 3 lignes de l’IA : ${v("v1")} · ${v("v2")} · ${v("v3")}`,
    `Ma cible : ${cible}`,
    `Mon levier cette semaine : ${c.levier.trim()}`,
  ].map(fr).join("\n");
}

// Affichage
function afficher() {
  const n = etat.etape;
  $("#accueil").hidden = n !== 0;
  $("#etape").hidden = !(n >= 1 && n <= 4);
  $("#carte").hidden = n !== 5;
  if (n === 0) {
    $("#code").value = etat.code;
    return;
  }
  if (n === 5) {
    $("#texte-carte").textContent = carte();
    afficherEnvoi();
    return;
  }

  $("#numero").textContent = `Étape ${n} sur 4`;
  document.querySelectorAll(".progression li").forEach((li, i) => {
    li.classList.toggle("fait", i < n - 1);
    li.classList.toggle("actif", i === n - 1);
  });
  $("#nom-etape").textContent = ETAPES[n].nom;
  $("#consigne").textContent = fr(ETAPES[n].consigne);

  const prompt = etat.envoyes[n] || promptEtape(n);
  const lancee = Boolean(etat.envoyes[n]);
  $("#lancer").hidden = lancee;
  $("#lancer").disabled = !prompt || attente || ferme;
  const aide = !lancee && n === 3 && !prompt ? MSG.ligneVide : "";
  $("#lancer-aide").hidden = !aide;
  $("#lancer-aide").textContent = fr(aide);
  $("#texte-prompt").textContent = prompt;
  $("#copier-prompt").disabled = !prompt;

  for (const k of [2, 3, 4]) $(`#champs-${k}`).hidden = k !== n || !champsOuverts(n);
  $("#precedent").hidden = n === 1;
  $("#suivant").disabled = !complete(n);
  $("#passer-zone").hidden = n !== 1 || complete(1);

  majEnvoi();
}

function majEnvoi() {
  const long = $("#reponse").value.length;
  const compteur = $("#compteur");
  compteur.hidden = long <= SEUIL_COMPTEUR;
  compteur.textContent = `${long} / ${MAX}`;
  compteur.classList.toggle("trop", long > MAX);
  const lancee = Boolean(etat.envoyes[etat.etape]);
  $("#reponse").disabled = !lancee || Boolean(ferme);
  $("#reponse").placeholder = lancee ? "" : "Lancez d’abord l’étape.";
  $("#envoyer").disabled = attente || Boolean(ferme) || long > MAX || !lancee;
  $("#reste").hidden = typeof etat.reste !== "number";
  $("#reste").textContent = `Messages restants : ${etat.reste}`;
}

function remplirChamps() {
  document.querySelectorAll("[data-champ]").forEach((el) => {
    const v = etat.champs[el.dataset.champ];
    if (el.type === "radio") el.checked = el.value === v;
    else if (el.type === "checkbox") el.checked = Boolean(v);
    else el.value = v;
  });
  if (etat.champs.poste2 || etat.champs.secteur2) $(".cible2").open = true;
}

const nettoyer = (s) => s.replace(/\*\*/g, "").replace(/^#+\s*/gm, "");

// Une nouvelle réponse de l'IA s'affiche mot à mot, comme dans une messagerie d'IA.
function ecrireAuFil(p, texte) {
  const morceaux = texte.split(/(\s+)/);
  let i = 0;
  const pas = () => {
    p.textContent += morceaux.slice(i, i + 3).join("");
    i += 3;
    defiler();
    if (i < morceaux.length) setTimeout(pas, 30);
  };
  pas();
}

function ajouterBulle(m, anime = false) {
  const div = document.createElement("div");
  div.className = `bulle ${m.role === "user" ? "moi" : "ia"}`;
  const qui = document.createElement("span");
  qui.className = "qui";
  qui.textContent = m.role === "user" ? "Vous" : "IA";
  div.appendChild(qui);
  if (m.prompt) {
    const d = document.createElement("details");
    const s = document.createElement("summary");
    s.textContent = `Prompt de l’étape ${m.etape} (${ETAPES[m.etape].nom})`;
    const p = document.createElement("p");
    p.textContent = m.content;
    d.append(s, p);
    div.appendChild(d);
  } else {
    const p = document.createElement("p");
    const texte = m.role === "user" ? m.content : nettoyer(m.content);
    div.appendChild(p);
    if (anime && !matchMedia("(prefers-reduced-motion: reduce)").matches) ecrireAuFil(p, texte);
    else p.textContent = texte;
  }
  bulles.set(m, div);
  $("#fil").appendChild(div);
  defiler();
}
// La page défile pour garder le dernier message juste au-dessus du champ de réponse, collé en bas.
function defiler() {
  const bas = $("#fil").getBoundingClientRect().bottom + scrollY;
  const visible = innerHeight - ($("#form-reponse")?.offsetHeight || 0) - 16;
  if (bas - visible > scrollY) scrollTo({ top: bas - visible });
}

function montrerErreur(texte, reessayer = false) {
  $("#erreur-ia").hidden = !texte;
  $("#erreur-texte").textContent = texte ? fr(texte) : "";
  $("#reessayer").hidden = !reessayer;
}

function retirerDernier() {
  const m = etat.messages.pop();
  if (m) bulles.get(m)?.remove();
  if (m?.prompt) delete etat.envoyes[m.etape];
  sauver();
  return m;
}

// Échanges avec le proxy
function versProxy() {
  return etat.messages.map(({ role, content }) => ({ role, content }));
}

async function envoyer(message) {
  etat.messages.push(message);
  if (message.prompt) etat.envoyes[message.etape] = message.content;
  sauver();
  ajouterBulle(message);
  await appeler(0);
}

async function appeler(essai) {
  attente = true;
  montrerErreur("");
  $("#ecrit").hidden = false;
  afficher();
  defiler();

  let res;
  const ctrl = new AbortController();
  const minuterie = setTimeout(() => ctrl.abort(), 40000);
  try {
    const r = await fetch(PROXY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: etat.code, appareil, messages: versProxy() }),
      signal: ctrl.signal,
    });
    res = { status: r.status, ...(await r.json().catch(() => ({}))) };
  } catch {
    res = { status: 0 };
  } finally {
    clearTimeout(minuterie);
  }

  $("#ecrit").hidden = true;
  if (typeof res.reste === "number") etat.reste = res.reste;
  const etapeEnvoi = etat.messages.at(-1)?.etape || etat.etape;

  if (res.status === 200 && res.reply) {
    const m = { role: "assistant", content: res.reply, etape: etapeEnvoi };
    etat.messages.push(m);
    sauver();
    ajouterBulle(m, true);
  } else if (res.status === 403 && res.error === "code") {
    retirerDernier();
    attente = false;
    retour = etat.etape;
    etat.etape = 0;
    sauver();
    afficher();
    $("#erreur-code").textContent = fr(MSG.code);
    $("#erreur-code").hidden = false;
    $("#code").focus();
    return;
  } else if (res.status === 403 && res.error === "ferme") {
    retirerDernier();
    ferme = MSG.ferme;
    montrerErreur(ferme);
  } else if ((res.status === 403 && res.error === "exclu") || (res.status === 429 && res.error === "quota")) {
    const m = retirerDernier();
    if (m && !m.prompt) $("#reponse").value = m.content;
    ferme = res.error === "exclu" ? MSG.exclu : MSG.quota;
    montrerErreur(ferme);
  } else if (res.status === 422) {
    const m = retirerDernier();
    if (m && !m.prompt) $("#reponse").value = m.content;
    if (res.ecarts === 0) ferme = MSG.exclu;
    montrerErreur(ferme || MSG.horsSujet(res.ecarts));
  } else if (res.status === 429 && essai === 0) {
    montrerErreur(MSG.sature);
    afficher();
    setTimeout(() => appeler(1), 20000);
    return;
  } else {
    montrerErreur(MSG.panne, true);
  }
  attente = false;
  afficher();
}

// Envoi anonyme et volontaire pour l'analyse de la classe (F13) : exactement ce que montre l'aperçu.
const FLATTERIE = /(?<!\p{L})(bravo|super|génia(?:l|le|ux|les)|impressionnant(?:e|s|es)?|excellent(?:e|s|es)?|félicitations?|formidables?)(?!\p{L})/giu;
let envoye = (() => {
  try {
    return localStorage.getItem(CLE_ENVOI) === "1";
  } catch {
    return false;
  }
})();
let envoiRefuse = false;

function jourLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function contenuEnvoi() {
  const c = etat.champs;
  const ia = etat.messages.filter((m) => m.role === "assistant");
  const propositions = ia.filter((m) => m.etape === 1).reverse().find((m) => /je sais/i.test(m.content) && /preuve/i.test(m.content));
  const cibles = [{ poste: c.poste1, secteur: c.secteur1 }];
  if (c.poste2 && c.secteur2) cibles.push({ poste: c.poste2, secteur: c.secteur2 });
  return {
    groupe: etat.code.trim().toUpperCase(),
    jour: jourLocal(),
    propositions: propositions ? propositions.content : null,
    sansPreuve: ia.filter((m) => m.etape === 2).reduce((n, m) => n + (m.content.toLowerCase().match(/aucune preuve dans tes réponses/g) || []).length, 0),
    verdicts: ["v1", "v2", "v3"].map((k) => ({ vrai: "vrai", exagere: "exagéré", invente: "inventé" })[c[k]]),
    cibles,
    verifieCarte: Boolean(c.verifie),
    longueursReponses: etat.messages.filter((m) => m.role === "user" && !m.prompt).map((m) => m.content.length),
    flatterie: ia.reduce((n, m) => n + (m.content.match(FLATTERIE) || []).length, 0),
    mode: ia.length ? "intégré" : "secours",
  };
}

function afficherEnvoi(message = "") {
  const fini = envoye || envoiRefuse;
  $("#choix-envoi").hidden = fini;
  $("#envoi-etat").hidden = !fini && !message;
  $("#envoi-etat").textContent = fr(envoye ? "Merci, c’est envoyé." : envoiRefuse ? "Rien n’a été envoyé." : message);
  if (fini) return;
  const e = contenuEnvoi();
  const lignes = [
    ["Groupe", e.groupe],
    ["Jour", e.jour],
    ["Ce que l’IA a proposé (étape 1)", e.propositions],
    ["Lignes « aucune preuve dans tes réponses » (étape 2)", String(e.sansPreuve)],
    ["Vos verdicts", e.verdicts.join(" · ")],
    ["Vos cibles", e.cibles.map((x) => `${x.poste} × ${x.secteur}`).join(" ; ")],
    ["Vérifié sur la carte", e.verifieCarte ? "oui" : "non"],
    ["Longueur de vos réponses, en caractères (pas leur texte)", e.longueursReponses.join(", ") || "aucune"],
    ["Mots flatteurs dans les messages de l’IA", String(e.flatterie)],
    ["Mode", e.mode],
  ];
  $("#apercu").replaceChildren(
    ...lignes.flatMap(([titre, valeur]) => {
      const dt = document.createElement("dt");
      dt.textContent = fr(titre);
      const dd = document.createElement("dd");
      dd.textContent = valeur ?? "absent : atelier fait sans l’IA intégrée";
      if (valeur === null) dd.className = "absent";
      return [dt, dd];
    })
  );
}

$("#envoi-oui").addEventListener("click", async (e) => {
  const bouton = e.currentTarget;
  bouton.disabled = true;
  afficherEnvoi("Envoi…");
  let statut = 0;
  let erreur = "";
  try {
    const r = await fetch(ENVOI, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(contenuEnvoi()) });
    statut = r.status;
    erreur = (await r.json().catch(() => ({}))).error || "";
  } catch {}
  bouton.disabled = false;
  if (statut === 201) {
    envoye = true;
    try {
      localStorage.setItem(CLE_ENVOI, "1");
    } catch {}
    afficherEnvoi();
  } else if (statut === 403 && erreur === "code") afficherEnvoi(MSG.code);
  else if (statut === 403 && erreur === "ferme") afficherEnvoi("L’envoi est fermé.");
  else afficherEnvoi("L’envoi n’a pas abouti. Réessayez.");
});
$("#envoi-non").addEventListener("click", () => {
  envoiRefuse = true;
  afficherEnvoi();
});

// Événements
const params = new URLSearchParams(location.search);
if (params.has("demo")) document.body.classList.add("demo");

for (const id of ["poste1", "poste2"]) {
  const sel = $(`#${id}`);
  sel.add(new Option(id === "poste1" ? "Choisir un poste" : "Aucun", ""));
  POSTES.forEach((p) => sel.add(new Option(p.nom, p.nom)));
}
for (const id of ["secteur1", "secteur2"]) {
  const sel = $(`#${id}`);
  sel.add(new Option(id === "secteur1" ? "Choisir un secteur" : "Aucun", ""));
  SECTEURS.forEach((s) => sel.add(new Option(s.nom, s.nom)));
}

$("#form-code").addEventListener("submit", (e) => {
  e.preventDefault();
  const code = $("#code").value.trim();
  if (!code) return;
  etat.code = code;
  etat.etape = retour;
  $("#erreur-code").hidden = true;
  sauver();
  afficher();
  scrollTo(0, 0);
});

$("#lancer").addEventListener("click", () => {
  const n = etat.etape;
  const texte = promptEtape(n);
  if (!texte || etat.envoyes[n] || attente || ferme) return;
  envoyer({ role: "user", content: texte, etape: n, prompt: true });
});

$("#reessayer").addEventListener("click", () => {
  if (!attente && etat.messages.at(-1)?.role === "user") appeler(0);
});

$("#form-reponse").addEventListener("submit", (e) => {
  e.preventDefault();
  const champ = $("#reponse");
  const texte = champ.value.trim();
  if (!texte || texte.length > MAX || attente || ferme || !etat.envoyes[etat.etape]) return;
  if (texte.length < MIN) return montrerErreur(MSG.tropCourt);
  champ.value = "";
  envoyer({ role: "user", content: texte, etape: etat.etape });
});
$("#reponse").addEventListener("input", majEnvoi);
$("#reponse").addEventListener("focus", (e) => setTimeout(() => e.target.scrollIntoView({ block: "center" }), 300));

document.querySelectorAll("[data-champ]").forEach((el) => {
  el.addEventListener(el.type === "radio" || el.type === "checkbox" || el.tagName === "SELECT" ? "change" : "input", () => {
    if (el.type === "radio" && !el.checked) return;
    etat.champs[el.dataset.champ] = el.type === "checkbox" ? el.checked : el.value;
    sauver();
    afficher();
  });
});

async function copier(texte, bouton, cible, libelle) {
  try {
    await navigator.clipboard.writeText(texte);
    bouton.textContent = libelle;
  } catch {
    const details = cible.closest("details");
    if (details) details.open = true;
    getSelection().selectAllChildren(cible);
    bouton.textContent = fr("Texte sélectionné : copiez-le");
  }
}
$("#copier-prompt").addEventListener("click", (e) => {
  const texte = $("#texte-prompt").textContent;
  if (!texte) return;
  copier(texte, e.currentTarget, $("#texte-prompt"), fr("Copié : collez-le dans votre IA"));
  etat.copies = { ...etat.copies, [etat.etape]: true };
  sauver();
  afficher();
});
$("#copier-carte").addEventListener("click", (e) => copier(carte(), e.currentTarget, $("#texte-carte"), "Carte copiée"));

function aller(n) {
  etat.etape = n;
  sauver();
  montrerErreur(ferme);
  $("#copier-prompt").textContent = "Copier le prompt";
  $("#copier-carte").textContent = "Copier ma carte";
  afficher();
  scrollTo(0, 0);
}
$("#precedent").addEventListener("click", () => aller(etat.etape - 1));
// Passer à l'étape suivante lance son prompt : l'étudiant n'a pas à trouver le bouton.
function avancer(n) {
  aller(n);
  const texte = promptEtape(n);
  if (n <= 4 && texte && !etat.envoyes[n] && !attente && !ferme) envoyer({ role: "user", content: texte, etape: n, prompt: true });
}
$("#suivant").addEventListener("click", () => complete(etat.etape) && avancer(etat.etape + 1));
$("#passer").addEventListener("click", () => aller(2)); // secours : l'étape 1 s'est faite ailleurs, on ne relance rien
$("#retour").addEventListener("click", () => aller(4));

$("#recommencer").addEventListener("click", () => {
  $("#confirmer").hidden = false;
  $("#recommencer").hidden = true;
});
$("#non").addEventListener("click", () => {
  $("#confirmer").hidden = true;
  $("#recommencer").hidden = false;
});
$("#oui").addEventListener("click", () => {
  etat = { ...vide(), code: etat.code, reste: etat.reste };
  ferme = "";
  retour = 1;
  sauver();
  $("#fil").replaceChildren();
  $("#reponse").value = "";
  montrerErreur("");
  remplirChamps();
  $("#confirmer").hidden = true;
  $("#recommencer").hidden = false;
  afficher();
  scrollTo(0, 0);
});

// Démarrage
if (!etat.code) etat.etape = 0;
retour = etat.etape || 1;
etat.messages.forEach(ajouterBulle);
remplirChamps();
// Page rechargée pendant que l'IA répondait : proposer de réessayer.
if (etat.messages.at(-1)?.role === "user") montrerErreur(MSG.panne, true);
afficher();
