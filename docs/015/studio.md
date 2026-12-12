# Studio Plummo 0.15.0

## 12 décembre 2026

Les 30 réactions sont validées. FR771A est le rire étouffé retenu à +3 demi-tons. FR771B reste exclu. Les deux interprétations de FR772 à FR800 sont disponibles. Chaque numéro a un seul sous-titre français. Le pack local contient 700 annonces inchangées et 59 nouvelles prises. Les 70 phrases FR701 à FR770 restent absentes et aucune synthèse supplémentaire n’a été lancée lors de cette intégration.

Les réactions reprennent les événements publics existants du salon, des manches et du podium. Elles restent désactivées en mode discret. Quand une phrase et une réaction conviennent toutes deux, la probabilité d'une réaction est de 25 % en mode normal et de 45 % en mode animé. Le volume de la voix est multiplié par 0,75 pour une réaction. La même réaction ne se répète pas immédiatement, même avec une autre prise. La bouche suit l'amplitude du son sans articuler la légende.

## Compléter le pack

Garder les sources et rendus hors Git. Pour ajouter des originaux Simon v4 (stabilité 50, similarité 75), nommer chaque prise selon le catalogue et exécuter `python3 scripts/build-presenter.py /chemin/vers/ajouts --extend` depuis la racine du dépôt. Le script applique +3 demi-tons à durée constante et refuse les collisions. Le mode `--partial` remplace le manifeste et doit être réservé à un aperçu séparé. Vérifier les fichiers en lançant `bun run build` puis `PRESENTER_PACK=1 bun run test:e2e voice-local.spec.mjs presenter.spec.mjs reactions.spec.mjs`. Le pack complet compterait 829 fichiers.

## Recette locale

Les 700 empreintes SHA-256 sont inchangées. Les 59 MP3 ajoutés sont identiques aux rendus validés. Tests front (122), compilation, types, formatage et lint ciblés réussis. Huit scénarios Playwright sur plummo_testing dont le décodage des 759 fichiers. Après un premier échec du scénario de rire, le test attend la disponibilité audio et la confirmation des réactions avant synchronisation. Trois répétitions supplémentaires réussies avec le pack local. Aucune livraison en production.
