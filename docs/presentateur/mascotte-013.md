# Plummo prend vie · 0.13.0

12 décembre 2026. Départ sur 90f8a2b. Branche codex/feature/mascotte-013. 100 tests front réussis avant travaux avec Bun 1.3.14. Le pack local de 600 voix reste hors Git.

- Intégration TV et tests en groupe dans ce journal. Réactions à partir des états publics. Aucun changement de règle, de score ni de durée.
- Animation et regards dans actes.md, articulation dans levres.md, musique dans musique.md.
- Vérifications locales terminées. Pour reprendre, vérifier les réactions silencieuses sans pack vocal et la priorité de la parole avec le pack, le mouvement réduit, les formats TV et les contrôles de qualité. Aucune publication en production prévue à cette étape.

Quatre tests de sélection ajoutés avant implémentation (échec initial sur module absent). Les quatre passent. Premier quiz Chromium réussi avec deux joueurs, vérification de la direction, de la disparition et du rechargement. Correction après relecture du minuteur de sieste pour qu’un rafraîchissement HTTP sans changement ne le réarme pas. Relancer sur le build final.

## Comportement livré sur la branche

Le présentateur occupe l’espace libre de l’en-tête du grand écran pendant trois secondes. La voix, une pause, la fermeture ou la perte de connexion retirent la pose. Le mode « off » désactive aussi les gestes. Le son général peut rester coupé pendant les réactions visuelles. En dessous de 124 pixels de largeur disponible, la pose est masquée.

- Nouvelle arrivée dans le salon, regard vers la place du joueur. Après 45 secondes dans un salon occupé sans changement de préparation, une sieste unique. Agrandissement dans le salon à partir de 1200 × 700 si la place suffit.
- Quiz, à la révélation uniquement. Plummo se couvre les yeux si toutes les réponses sont fausses, encourage le seul joueur juste ou applaudit les réponses unanimement justes. Pas de geste sans réponse.
- Tribunal ou imposteur, une chance sur cinq de sortir le pop-corn au vote. Après un éclair, une frappe ou une piñata non déviés, 15 % de chances de porter un pansement. Espacement minimal de 15 secondes pour ce dernier. Seules les actions déjà publiques servent de déclencheurs. Aucun bonus ni effet de jeu modifié.
- Dans le montage local de 15 secondes, les six poses sont raccourcies et les indicatifs normalisés pour l’écoute. Fichiers hors Git dans storage/app/private. Le jeu garde ses propres délais et niveaux.

## Vérification

111 tests front passés. Types, ESLint, Prettier et build réussis. Décodage de la vidéo de présentation vérifié sur 360 images avec piste audio AAC. Essai sur TV physique à faire pour juger la taille et le volume. Suites longues terminées.

Après agrandissement dans le salon, build isolé et 7 scénarios présentateur réussis en 42,6 s sur plummo_testing, pack local activé. Y compris la sieste avec horloge accélérée, la bouche fixe en mouvement réduit et le repli sans fichier. Commande de reprise après build avec le pack installé : PRESENTER_PACK=1 bun run test:e2e presenter-act.spec.mjs voice-local.spec.mjs presenter.spec.mjs. La suite lancée avant cette retouche du salon contient 50 scénarios et le test de sieste a été ajouté séparément.

Bilan du 12 décembre 2026 pour 526cb31. La campagne de 50 scénarios multijoueurs a réussi en 8,6 minutes. Les 7 scénarios ciblés sur le build final incluent le test supplémentaire de sieste. Les deux campagnes se recouvrent. Les contrôles de présentation ont validé 200 cas sur dix formats, 440 cas de préparation et règles FR/EN, 38 sons de bonus et 164 scènes. Les 111 tests front, le typage, ESLint, Prettier et la compilation sont verts. Les voix reposent sur une estimation phonétique, sans horodatage individuel des phonèmes. Aucun nouveau crédit consommé. Reste la revue sur vrai téléviseur et la livraison, sans PR, CI distante ou déploiement à ce stade.
