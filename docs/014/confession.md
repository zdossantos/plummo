# Confessionnal — 12 décembre 2026
Début du lot, inspection des contrats, tests à écrire avant la logique. Aucun déploiement.

Tests rouges confirmés. Un type inconnu et des réglages rejetés renvoient 422, le catalogue des bonus est vide. Choix de réutiliser l’épreuve auteur, avec un tour distinct par contribution explicitement validée. Aucun brouillon envoyé. Mode libre dès trois, sans pack. Une question familiale ou plus personnelle selon le choix du chef.

## Intégration locale

- Jeu libre `confession` dès trois joueurs, sans pack. Une question parmi huit par niveau (`light` ou `bold`), traduite en français et anglais. Les programmes Entre potes et Complicité utilisent le niveau léger.
- Écriture pendant 30 secondes, 80 caractères maximum. Seule la validation explicite transmet le texte, passer envoie une chaîne vide. Le grand écran et les autres joueurs ignorent le texte pendant la saisie.
- Le serveur mélange les contributions non vides et affiche un texte par tour. L’auteur ne vote pas sur son texte. La révélation dure quatre secondes et donne le prénom. Purge des textes à la fin ou à l’arrêt. Le seuil de points du salon peut écourter la file.
- Réemploi du moteur et de la présentation de l’épreuve auteur. Bonus communs, éclair, dé, squatteur, alphabet et rideau pendant les réponses, avec les effets Vue, versions à mouvement réduit et sons locaux existants. L’emprunt de temps tient compte du nombre réel de confidences. Les effets de dessin, de musique ou de transformation de phrase ne s’appliquent pas. Pas de mot manquant sur les noms. Aucun nouveau bonus.
- [25 répliques proposées](voix-confession.md), FR651 à FR675. Aucun enregistrement ni changement du catalogue audio.

## Vérifications locales

- Après correction de l’initialisation du dé pour rendre son test indépendant, ConfessionTest et MiniGamesTest passent ensemble sur plummo_testing, 18 tests et 3 303 assertions. Contrôles de l’ordre mélangé, des passages, des anciens votes, de la révélation et du nettoyage. Le dé est bloqué pendant la rédaction puis actif sur un autre téléphone, sans altérer la confidence.
- Playwright `confession.spec.mjs`, grand écran et trois téléphones simulés, 1 scénario réussi en 6,8 secondes. Vérification du passage, de l’auteur et de la révélation. Compilation, vue-tsc, lint ciblé et formatage effectués. Pas de validation sur appareils physiques, publication ou déploiement. Suite complète confiée au coordinateur.
