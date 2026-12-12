# Spectacle — journal de reprise

12 décembre 2026 · Démarrage de l’interface L1, L4, L5, L6b et L13. Vérifier AGENTS, règles de salon, contrat serveur et composants de préparation avant intégration.

## Contrat et tests initiaux
- Lecture de PRODUCT, AGENTS, règles de salon et composants Vue. Le serveur fournit room.party, les transitions, le tirage et les gains. Les téléphones utilisent POST party avec id de soirée et game_id. Injection postParty pour les souvenirs.
- Trois tests Vue utilitaires rouges observés avec Bun 1.3.14 avant implémentation (roue, reprise temporelle, ex æquo). Fonctions et types ajoutés dans lib/party.ts et types/rooms.ts.
- Étape suivante : brancher PartyShow, roue, commandes, écrans et traductions, puis valider les géométries.

Après implémentation, Bun 1.3.14 valide 3 tests, 164 assertions. PartyWheel.vue positionne le secteur issu du serveur sous le pointeur et se cale sur le temps restant sans rejouer un tirage passé. Les animations sont évitées en mouvement réduit.

## Branchement sur la soirée serveur
- L1, L4, L5, L6b et L13 branchés à Join.vue et Screen.vue dans le worktree isolé. PartyLauncher garde les confirmations libres séparées de la préparation de soirée. PartyMission utilise la projection privée du téléphone. PartyShow affiche roue, programme, interludes, scores et objectif collectif. PartyProgress reste discret en jeu. MemoryStage et MemoryControls sont raccordés aux vues.
- Restent à vérifier les libellés, les tailles critiques, le comportement à la reconnexion et les résultats des contrôles statiques.

## Contrôle visuel des scènes isolées

- Chromium headless, composants compilés par Vite avec la feuille de style de l'application et les traductions françaises. Roue, programme, interlude et cérémonie rendus avec huit participants à 1366 × 768, 390 × 844 et 320 × 568. Vérification du secteur sous le pointeur et de la lisibilité de l'annonce.
- Sur 320 × 568, les commandes de confirmation sortaient du premier écran. Densité ajustée et commandes indépendantes du défilement. Les zones de scène n'ont plus de dépassement externe dans le banc de test. Options du volet de lancement défilables, validation fixe.
- Ajout des annonces des seules missions publiées dans l'en-tête TV, récapitulatif dépliable sur téléphone, jauge collective et revanche depuis la cérémonie. Étape suivante, essais des pages intégrées et derniers contrôles de types.

## Pages et contrôles

- Contrôlé les vues intégrées Join et Screen en Chromium avec réponses de salon simulées à 1366 × 768, 390 × 844 et 320 × 568. Salon, quiz, résultats, programme et cérémonie. Le QR de test nécessite le serveur. Le bouton souvenir masquait des scores, déplacé dans phone-status en coordination avec le composant MemoryControls. Vérifier ce dernier ajustement dans la passe navigateur centralisée.
- Nouvelle recette tests/Browser/PartyTest.php, vérification syntaxique seule ici. Lancement PHP avec accès à la base confié au responsable de l'intégration.
- Bun 1.3.14 valide à nouveau trois tests et 164 assertions. ESLint ciblé, vue-tsc --noEmit --incremental false, php -l sur les deux traductions et git diff --check sur les vues et types passent.

Dernière vérification Chromium des pages intégrées après déplacement du bouton souvenir. Les essais à 1280 × 720, 1024 × 768, 390 × 844 et 320 × 568 ne montrent plus d'empiètement sur le podium ni sur la quatrième place. Mission privée simulée lisible à l'ouverture du tiroir sur les deux téléphones, absente des deux TV. L'en-tête et le programme ne débordent pas. Les avatars, la roue et les commandes de revanche ont été contrôlés sur captures.

## Bilan

Le responsable d'intégration confirme le succès de la passe centralisée des deux tests navigateur, dont PartyTest (deux téléphones, confirmations et progression coopérative sur TV). Contrôles de format Prettier, ESLint ciblé, vue-tsc, parité des clés FR/EN et git diff --check validés. Aucune validation sur téléphone ou téléviseur physique. Pas de modification SQL, de commit ni de publication par cet agent.
