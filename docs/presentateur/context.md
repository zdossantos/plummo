# Interventions du présentateur sur la TV

12 décembre 2026. Lecture du contrat, des règles, de la projection TV et du catalogue. Le détecteur reçoit deux instantanés publics successifs (`Snapshot`) et l’heure serveur en secondes. Aucun accès aux réponses privées ni aux contenus saisis. La lecture audio et l’anti-répétition sont confiées au lecteur.

Les dix tests de transitions ont été exécutés avant implémentation avec Bun 1.3.14. Échec attendu par absence du module `presenterEvents`.

## État après intégration du détecteur

Le module pur `resources/js/lib/presenterEvents.ts` exporte `presenterAllowed` et `presenterEvents`. Un seul événement est proposé à chaque transition, avec plusieurs prises possibles et une fenêtre en millisecondes limitée par l’échéance publique. Sa clé identifie le salon, la partie ou la soirée, puis la manche ou l’étape et l’intervention. L’accueil initial est réservé au salon vide. Un rechargement en cours de jeu reste silencieux.

Les transitions prises en charge couvrent les arrivées et retours, la roue et les étapes de soirée, les introductions, le franchissement des cinq dernières secondes, les effets visibles, les révélations, les changements de tête et les podiums. Le téléphone, les extraits musicaux, les prises de parole, les pauses et les états d’attente restent silencieux. Le classement comparé est celui du jeu affiché par GamePlay. Il faut retrouver les mêmes participants entre les deux instantanés. Les votes sociaux masqués et la chaîne sont exclus de ce calcul.

Le détecteur de base est complété par la [mémoire de soirée](memoire.md) pour les séries de victoires observées. Les phrases qui demandent une information privée restent exclues. Le lecteur décide quelles variantes tiennent dans le temps disponible et évite les répétitions. L’écoute sur TV et la validation de la couverture audio relèvent de l’intégration.

Après le premier passage des dix tests, un onzième test a reproduit l’absence des remontées de classement avant leur ajout. Vérification finale du 12 décembre 2026 avec `bun test tests/Frontend/presenter-events.test.ts` sous Bun 1.3.14, 11 tests réussis et 62 assertions. ESLint ciblé et `vue-tsc --noEmit` réussis.

## Essai multijoueur du 12 décembre 2026

Le scénario `tests/E2E/presenter.spec.mjs`, marqué `@quick`, utilise la fixture Playwright existante avec une TV francophone et deux téléphones indépendants. La TV reçoit un manifeste minimal et un signal WAV synthétique par interception réseau. Chromium décode ce signal avec Web Audio. Le scénario vérifie la légende et la mascotte au lancement du quiz, l’arrêt de la voix sans couper le son du jeu, la conservation de la fréquence et du volume après rechargement, l’absence de relecture et la correction des réponses des deux joueurs. Il ne valide pas la qualité de la voix enregistrée.

Après compilation, `bun run test:e2e presenter.spec.mjs` a réussi sur MySQL 8.4 éphémère, base `plummo_testing` (5,4 s Playwright). Deux passages supplémentaires avec `E2E_VIDEO=1` et `--repeat-each=2` ont réussi (11,8 s). ESLint ciblé réussi. La découverte locale Playwright donne 41 scénarios standard, dont ce test dans le lot 2/6 du workflow multijoueur appelé par la CI. Aucun lancement distant à ce stade.
