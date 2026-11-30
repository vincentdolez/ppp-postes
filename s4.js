// Séance 4 : l'IA m'interroge. Partagé par l'atelier (atelier.html) et le deck.
import { POSTES } from "./data.js";
import { SECTEURS } from "./secteurs.js";

export const FORMAT_S4 = ["Je sais ", "[ce que je sais faire]", " — preuve : ", "[un fait vécu, que quelqu’un pourrait vérifier]", " — poste : ", "[un des 8 postes]"];

export const EXEMPLE_S4 = {
  flou: "J’aime l’informatique et je suis curieux·se.",
  prouve: ["Je sais ", "trouver la cause d’une panne en testant une piste à la fois", " — preuve : ", "j’ai remis en marche le Wi-Fi de ma grand-mère en vérifiant la box, puis le câble, puis un réglage", " — poste : ", "Technicien·ne support"],
};

export const QUESTIONS_S4 = [
  "Raconte un moment récent où tu as réglé un problème, même petit : du code, un projet de SAÉ, du bricolage, un jeu, une association…",
  "Une fois où quelqu’un est venu te demander de l’aide : sur quoi ?",
  "Une fois où tu as été fier ou fière de toi : qu’est-ce que tu as fait, toi ?",
];

const LISTE_POSTES = POSTES.map((p) => p.nom).join(", ");
const LISTE_SECTEURS = SECTEURS.map((s) => s.nom).join(" ; "); // certains noms contiennent une virgule

// Les 4 prompts de l'atelier (atelier.html), envoyés comme messages de l'étudiant, dans l'ordre.
export const PROMPTS_S4 = {
  expansion: `Tu vas m’aider à trouver ce que je sais faire, à partir de ce que j’ai vécu. Je suis en 1re année de BUT informatique.
Interroge-moi comme dans une vraie conversation : pose-moi ces 3 questions dans l’ordre, une seule à la fois, avec tes mots, sans les numéroter, en attendant ma réponse. Après chaque réponse, tu peux poser au plus une relance, qui me demande ce que j’ai fait, moi, précisément, en reprenant un détail de ma réponse. Ne me félicite pas.
${QUESTIONS_S4.map((q) => `- ${q}`).join("\n")}
Après ma 3e réponse, propose 6 compétences possibles, très différentes les unes des autres, chacune sur une ligne au format : Je sais … — preuve : … — poste : …
Le poste est l’un de ces 8 : ${LISTE_POSTES}.
Commence par la première question.`,
  convergence: `Parmi tes 6 lignes, garde les 3 dont la preuve est la plus concrète. Numérote-les de 1 à 3. Pour chacune, cite mot pour mot la phrase de mes réponses qui sert de preuve. Si aucune de mes phrases ne la prouve, écris « aucune preuve dans tes réponses ».`,
  ciblage: (ligne) => `Voici ma compétence, corrigée par moi : « ${ligne} ».
Propose 4 couples poste × secteur où cette compétence est à la fois utile et rare. Postes parmi : ${LISTE_POSTES}. Secteurs parmi : ${LISTE_SECTEURS}.
Pour chaque couple, une phrase : pourquoi elle y est rare. Termine par ce que tu ne peux pas savoir sur ces secteurs.`,
  contreEpreuve: (poste, secteur) => `Joue un recruteur exigeant qui cherche un stagiaire ${poste} dans le secteur ${secteur}. Qu’est-ce qui manque à ma compétence pour que tu y croies ? Donne 3 manques, du plus important au moins important. Puis une seule action que je peux faire cette semaine pour combler le premier.`,
};

export const ANCRAGE_S4 = [
  { question: "La double compétence, c’est…", choix: ["Coder dans deux langages", "L’informatique plus un domaine", "Occuper deux postes à la fois"], bonne: 1 },
  { question: "Tu as un badge Airbus, un bureau chez Airbus, tu travailles sur une appli Airbus. Ton contrat est signé avec Capgemini. Ton employeur est…", choix: ["Un éditeur de logiciels", "Une ESN", "Le service informatique d’Airbus"], bonne: 1 },
  { question: "Une IA décrit un secteur avec des détails précis et assurés. Ces détails…", choix: ["Sont vrais : elle a lu tout Internet", "Sont plausibles, mais elle ne sait pas s’ils sont vrais", "Sont faux : une IA invente toujours"], bonne: 1 },
];
