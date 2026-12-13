# La Connexion · 0.15.0

> Historique. Les règles en vigueur figurent dans [Rivalités et équilibrage](../bonus-rivalites.md).

12 décembre 2026. Lot en cours, base 99d7fb6. Réutilisation du moteur MiniGames et de l’écriture soumise explicitement pour un jeu autonome à 2–8 joueurs. Quatre variantes et mode mixte. Les points sont bornés par les 65 points de référence par joueur. Un trio absorbe l’effectif impair. Les saisies privées restent locales avant envoi.
Tests rouges confirmés. ConnectionGame absent, lancement refusé avec 422 et catalogue de bonus vide. Réutilisation de la phase writing et des protections existantes.

Moteur et traductions FR/EN en place, 30 consignes sans répétition par partie. Modes Télépathie, Originalité, Duos improbables, Unanimité, mélange cyclique des quatre. Un duo tente de partager un mot, une personne d’un trio doit être en accord avec au moins un partenaire. Les liens ne modifient pas le classement individuel. Jeu autonome et programmes amis / complicité. Aucun catalogue requis.

Les objets communs et l’éclair sont actifs pendant l’écriture, avec sons, scènes et protections existants. Pas de transformation des textes, qui dénaturerait les comparaisons. Objets audio et dessins, dé, squatteur, alphabet, rideau et mange-mot exclus en l’absence de toile, extrait ou grille de choix. La dette de temps ne redémarre pas à chaque envoi.
Tests PHP 2 unitaires + 3 Feature + GameOptions réussis, poursuite UI et E2E.

Interface terminée sur grand écran et téléphone, sélection des variantes, rappel des équipes, envoi volontaire, passe et révélation simultanée avec gains individuels. Le rapprochement des réponses est local et déterministe (accents, articles, pluriels réguliers et petit dictionnaire de synonymes), sans analyse sémantique. Les duos utilisent la même consigne et tentent de deviner le même mot. La rotation des partenaires privilégie un nouveau binôme sans le garantir. En mode mixte les cycles de quatre variantes ne répètent jamais la dernière à la transition.

Contrôles ciblés du lot au 12 décembre 2026
- Tests unitaires ConnectionTest, 4 réussites et 130 assertions incluant 30 tours FR/EN, trio partiel et passes. Feature ConnectionTest et GameOptionsTest verts.
- Typage Vue, ESLint, PHPStan ciblé, Pint et build de production local réussis.
- Playwright connection.spec.mjs et confession.spec.mjs réussis en 6,3 s avec deux joueurs, reconnexion sur téléphone compact et résultats sur écran partagé. La recette navigateur couvre la variante Duos, les autres variantes sont testées côté moteur.
- Aucun déploiement. La validation globale du code intégré revient au coordinateur 0.15.0.

Revue des bonus du 12 décembre 2026. Export local hors Git `Plummo015/bonus.mp4` avec crédits et licences dans les métadonnées et `credits-bonus.md`. Capture Chromium des composants Vue de BonusPresentation déjà compilés, montage avec les sons locaux indiqués par bonusSoundFile. Éclair, 19 objets communs, puis réactions bouclier, savon et boomerang. Vérification visuelle sur une planche des 23 scènes et contrôle technique de chaque extrait sonore. FFprobe confirme 64,4 s pour les deux pistes, vidéo H.264 1280 × 720 à 25 images/s, audio AAC 48 kHz stéréo. Les 23 extraits de 2,8 s sont audibles au contrôle de niveau, crête globale −6,2 dBFS. Écoute subjective à faire en revue.
