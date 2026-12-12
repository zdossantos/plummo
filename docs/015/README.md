# Plummo 0.15.0 · reprise du 12 décembre 2026

Base 99d7fb6, branche codex/feature/duos-015. Développement local autorisé. Aucune mise en production ni synthèse payante à ce stade.

- connexion.md — Connexion et duos, intégration moteur, bonus et E2E.
- spectacle.md — rivalités, duels et surprises.
- finale.md — vote, trophées et carte individuelle.
- Coordination — contrôle du son après rechargement, sélection Famille, réactions, rythme, mesure et voix. Dépendances verrouillées installées, base MySQL locale isolée plummo_testing migrée.
- Reprise — lire les journaux, git status, puis relancer les commandes du README. Ne pas toucher au checkout historique.

Premiers rouges puis verts pour la sélection Famille par étiquette plummo-family à la programmation et au tirage, la garde du blind test et les réactions collectives. Migration play_counts uniquement sur plummo_testing. Tests de transitions, anonymat et durée réussis. Suggestions de rythme sur la roue libre, après deux jeux de même catégorie ou 45 min. Audio 700 restauré localement depuis 0.14 sans génération.

## Point de contrôle avant la dernière intégration

- Premier passage complet de 568 tests PHP unitaires et fonctionnels (10 903 assertions) et de 56 scénarios multijoueurs. Depuis, ajout du duel direct et des titres au choix. Rejouer les suites sur l’ensemble.
- 118 tests front, TypeScript, ESLint, Prettier, PHPStan et contrôles de 38 sons et 164 scènes réussis. Pint a signalé un import, corrigé. Film de revue local de 64,4 s pour les effets réutilisés.
- Autorisation de Zacharie pour FR701 à FR770 et cinq essais FR771 à FR775 uniquement. Réactions en attente de revue, aucune autre synthèse autorisée. Voir voix.md et studio.md. Les interventions du présentateur respectent le silence, les fenêtres de jeu et la disponibilité des fichiers.
- Famille exige l’étiquette plummo-family sur les contenus concernés. Audit éditorial à effectuer avant étiquetage. Les créations des joueurs ne sont pas modérées.

## Contrôle croisé

Le premier passage Browser est vert (96 tests, 1 842 assertions). Les titres, les duels directs et le compteur de revanche sont désormais intégrés. La suite PHP unitaire et fonctionnelle a repassé 571 tests. Une lacune supplémentaire de la roue libre a été reproduite puis corrigée, avec 12 tests de programmation verts. La Connexion est disponible à deux et exclue en solo. La commande plummo:stats est vérifiée sur des données de test. Voir controle.md et les règles de docs/metier-plummo.md.

Pour reprendre le son, vérifier les associations avant tout nouvel export payant. Le lot privé lot015 doit conserver les originaux et rendus séparés. Importer seulement les 70 phrases validées dans le manifeste existant, préserver les 700 fichiers antérieurs, vérifier les 770 décodages dans Chromium avec PRESENTER_PACK=1. Les cinq rires restent hors manifeste.

## Recette locale du 12 décembre 2026

Commits 035a207 et bad1525. Suite groupée Unit, Feature et Browser sur plummo_testing, 667 tests verts et 12 792 assertions, dont 96 scénarios Browser. Playwright multijoueur, 57 scénarios réussis avec deux processus. Les ajustements ultérieurs du présentateur et les intitulés FR/EN sont contrôlés séparément. 119 tests front réussis, Pint, PHPStan, ESLint, Prettier, types, compilation et contrôles bonus verts. Les intitulés de La Connexion manquaient dans le lecteur des règles. Après correction, 520 contrôles de préparation et de règles des treize jeux en français et anglais et 200 contrôles de mise en page passent sur dix formats de 320×568 à 1920×1080.

Limites. Recette sur navigateurs simulés. Aucune mesure auprès de groupes réels. Pas de publication, de CI hébergée ni de déploiement. La migration play_counts reste à appliquer explicitement lors d’une livraison autorisée. Les nouveaux fichiers ElevenLabs restent à produire, voir studio.md.

Après reconstruction, PRESENTER_PACK=1 avec les scénarios voice-local, presenter, connection, duel, direct-duel, reactions et party a donné 17 succès en 1 min 24 s. Chromium a décodé les 700 prises installées. Ce sous-ensemble recoupe la suite de 57 scénarios. La base temporaire plummo-015-tests a été arrêtée et supprimée automatiquement. Pour reprendre les tests PHP, recréer une base locale plummo_testing sur le port 33315 et migrer explicitement en environnement testing. Le banc Playwright crée sa propre base isolée.
