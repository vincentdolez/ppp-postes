// Séance 4 : l'IA m'interroge. Partagé par la page (onglet « Ce que je sais faire ») et le deck.
import { POSTES } from "./data.js";

export const FORMAT_S4 = ["Je sais ", "[ce que je sais faire]", " — preuve : ", "[un fait vécu, que quelqu’un pourrait vérifier]", " — poste : ", "[un des 8 postes]"];

export const EXEMPLE_S4 = {
  flou: "J’aime l’informatique et je suis curieux·se.",
  prouve: ["Je sais ", "trouver la cause d’une panne en testant une piste à la fois", " — preuve : ", "j’ai remis en marche le Wi-Fi de ma grand-mère en vérifiant la box, puis le câble, puis un réglage", " — poste : ", "Technicien·ne support"],
};

export const QUESTIONS_S4 = [
  "Raconte un moment récent où tu as réglé un problème, même petit : du code, du bricolage, un jeu, une association…",
  "Une fois où quelqu’un est venu te demander de l’aide : sur quoi ?",
  "Ce que tu fais de toi-même, sans qu’on te le demande, et depuis quand.",
  "Depuis septembre, un moment en cours ou en SAÉ où tu t’es dit « ça, je sais faire ».",
  "Une fois où tu as été fier ou fière de toi : qu’est-ce que tu as fait, toi ?",
];

export const PROMPT_S4 = `Tu vas m’aider à dire ce que je sais faire, à partir de ce que j’ai vécu. Je suis en 1re année de BUT informatique.

Règles :
1. Pose-moi les 5 questions ci-dessous, une seule à la fois, dans l’ordre. Attends ma réponse avant de continuer.
2. Après chaque réponse, tu peux poser au plus une relance, toujours celle-ci : « Qu’as-tu fait, toi, précisément ? ». Ensuite, passe à la question suivante.
3. Ne commente pas mes réponses, ne me félicite pas, ne me donne pas de conseils.
4. Après ma réponse à la 5e question, rends exactement 3 lignes, et rien d’autre, au format :
Je sais … — preuve : … — poste : …
5. Le poste est l’un de ces 8 : ${POSTES.map((p) => p.nom).join(", ")}.

Les 5 questions :
${QUESTIONS_S4.map((q, i) => `${i + 1}. ${q}`).join("\n")}

Commence par la question 1.`;

export const ANCRAGE_S4 = [
  { question: "La double compétence, c’est…", choix: ["Coder dans deux langages", "L’informatique plus un domaine", "Occuper deux postes à la fois"], bonne: 1 },
  { question: "Tu as un badge Airbus, un bureau chez Airbus, tu travailles sur une appli Airbus. Ton contrat est signé avec Capgemini. Ton employeur est…", choix: ["Un éditeur de logiciels", "Une ESN", "Le service informatique d’Airbus"], bonne: 1 },
  { question: "L’IA a retravaillé la phrase d’une table. Les détails qu’elle a ajoutés sur le secteur…", choix: ["Venaient des phrases du site", "Étaient devinés : elle ne sait pas s’ils sont vrais", "Étaient vérifiés sur Internet"], bonne: 1 },
];
