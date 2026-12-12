# Expressions du présentateur

## 12 décembre 2026

Le test des expressions a échoué avant implémentation car le module manquait. Il vérifie la famille de chaque identifiant de FR001 à FR600 et le repli neutre hors catalogue.

Six visages accompagnent les gestes existants. Plummo accueille avec les sourcils levés, se concentre au lancement et au chrono, regarde vers la bulle pendant la roue et les jeux, ouvre de grands yeux aux révélations et retournements, fait un clin d’œil pour les bonus, revanches et répliques rares, puis sourit au podium.

Les expressions fixes emploient les pivots SVG du présentateur seul. En mouvement réduit, les gestes sont désactivés par la feuille commune et la bouche ne suit plus le son. La réplique reste lisible.

Vérifications locales réussies sur les tests des expressions, événements et lecture, Prettier, ESLint, vue-tsc et git diff --check. Reste à observer le rendu en partie, avec et sans mouvement réduit. Le test des identifiants couvre le choix du visage et du geste, sans contrôler la disponibilité des MP3.

## 12 décembre 2026 · Vérification multijoueur

Le scénario Express de `tests/E2E/presenter.spec.mjs` utilise une TV en français et trois téléphones. Le premier essai a expiré en attendant la requête audio de préparation. Après recompilation et ajout d’une synchronisation explicite de la TV après activation du son, le scénario est passé puis les deux scénarios ont réussi deux fois de suite (`bun run test:e2e presenter.spec.mjs --repeat-each=2`, 4/4 en 16,1 s sous Chromium, MySQL éphémère plummo_testing libéré).

Une prise de préparation répond en 404. Le quiz suivant affiche la bonne bulle avec le rebond et la bouche animée. Le passage au mouvement réduit coupe les mouvements en gardant le sourcil levé et le sous-titre. Les trois téléphones répondent et la révélation fait disparaître la bulle. Le test utilise un signal WAV synthétique décodé par Web Audio. Il ne valide pas les enregistrements ElevenLabs.
