# Journal de reprise — Grande Soirée

12 décembre 2026 · Branche codex/feature/grande-soiree, base cd5f7bc, PR 114 incluse. [Plan](../plan-grande-soiree-plummo.md). Aucune fusion ni livraison en production.

- Coordination et serveur — L1, L4, L5, L6b, L12 et L13, migrations, tests communs. Démarrage sur checkout isolé pour préserver des modifications antérieures.
- [Spectacle](spectacle.md) — TV et téléphone L1, L4, L5, L6b et L13.
- [Social](social.md) — L2, L6a, L11 et raccordement des modes.
- [Souvenirs](souvenirs.md) — L3 et L7 à L10.

Reprise — lire les quatre journaux et git status, contrôler les diff avant toute modification. PHP 8.4, Bun 1.3.14, MySQL isolé plummo_testing, migration explicite. Reprendre au premier test incomplet. Les fichiers non validés restent du travail en cours.

1. Dépendances installées, base dédiée créée. 9 tests sociaux rouges dont enum social absent. Contrat POST /rooms/{code}/party et room.party partagé entre équipes.

2. PartyTest rouge sur route 404. Migration rooms.party et rooms.memories appliquée sur plummo_testing. Moteur branché, instants de score des jeux visuels et quiz reliés. À contrôler avec PartyTest, puis développer L12.

3. L12 rouge confirmé (ChainGame absent). Quatre maillons, décalage d’une place par étape, tracés bornés, aucun crédit de score. Bonus communs à la description seulement, hors dette sans phase de remboursement. Tester la rotation et les délais, contrôler les composants une fois montés.

4. Les suites PartyTest, SocialGameTest et ChainGameTest passent (13 tests, 160 assertions). Début du contrôle de la soirée complète et extension des fixtures viewport aux quatre modes supplémentaires. PHPStan a signalé un typage JSON incomplet sur Room, corrigé, à revérifier.

5. Compilation Vue passée. Test complet en échec pertinent sur la revanche (422) et sur une arrivée tardive incluse à tort dans une deuxième manche. Correction dans Room::participating et validation de la revanche par id de soirée et de partie. Rejouer PartyTest, dont les parcours coop 2/4/8 et Express 3/8.

6. Après interruption, les trois agents ont repris depuis leurs journaux. Les deux tests navigateur de soirée passent sur le build local (43 assertions). PartyTest passe après correction des anciennes commandes de préparation (7 tests, 157 assertions), incluant le seuil de 60 %, la remontée en finale et les confirmations. Ajout du scénario de transfert, pause puis arrêt avec restauration de l’objectif. Relancer la suite métier après la suite navigateur. La purge des faits agrégés entre deux sessions nécessite la même vérification.

7. [Guide des règles et de la recette](regles.md) ajouté. Tests sur bases plummo_testing distinctes pour le navigateur, la suite métier et les reprises ciblées. Les vérifications PHPStan et Pint passent. TypeScript, ESLint, Prettier, 55 tests Bun, 38 sons et 164 scènes passent. Chromium valide le nouveau vote secret de trois téléphones (deux votes, une abstention, totaux sur TV). Le premier passage de ControllerLayoutTest en 320 × 568 a échoué, sa relance ciblée passe. À la reprise, vérifier les bilans complets de la suite navigateur, des dix formats et des tests métier avant toute livraison.

8. Point de reprise 7694b1c. La première suite métier complète passe (501 tests, 9 559 assertions). Deux tests supplémentaires ont ensuite reproduit la conservation de contributions privées après arrêt manuel. Le serveur vide désormais les chaînes et votes et retire les mots, le rôle et la solution en cas d’arrêt. Les 34 tests ciblés passent (557 assertions). Nouvelle suite globale en cours après correction, Pint et PHPStan verts.

9. Reprise après 3952a4c. Sur 95 parcours navigateur, 93 réussites au premier passage. Rétablissement du message du chef et attente de l’arrivée effective des deux téléphones en dessin. Ces deux parcours passent à la relance. Un conflit de révision en préparation a aussi motivé une attente de la sauvegarde et de la confirmation effective avant de changer la durée dans GameReadinessTest. Deux tests métier ont détecté que le nettoyage à l’arrêt réécrivait les scores du dessin avant annulation. GameEngine reprend désormais l’état calculé par cancelRound. Contrôles en cours sur la branche locale.

10. Bilan local du 12 décembre. Les 503 tests PHP Feature et Unit passent avec 9 576 assertions. Relance ciblée des sept fichiers navigateur Room, ControllerLayout, Party, PartyMemories, SocialGame, GameReadiness et Viewport réussie (26 tests, 466 assertions). La suite navigateur entière n’a pas été rejouée après les corrections. Pint, PHPStan, TypeScript, Prettier, ESLint, build Vite et Docker runtime passent. Les contrôles dédiés ont validé 55 tests Bun, 38 sons, 164 scènes, 440 vérifications de préparation et règles FR/EN et 200 de mise en page sur dix formats.

Pour reprendre, suivre [la recette](regles.md) sur une instance isolée et charger une seule langue. Mesurer les temps morts et les revanches spontanées avec un vrai groupe. Migration exécutée uniquement sur plummo_testing. Pas de validation sur appareils physiques, de CI distante, de fusion ou de déploiement.

11. [Simulateur E2E multijoueur](e2e.md) ajouté après 3eacd30. Relancer avec `bun run test:quick`. Les trois journaux de développement et les résultats des 40 scénarios standard sont reliés depuis le guide.
