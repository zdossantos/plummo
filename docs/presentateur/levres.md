# Synchronisation de la bouche du présentateur

12 décembre 2026 · 0.13.0. Les prises déjà décodées par Web Audio et les sous-titres du manifeste suffisent. Aucun nouveau fichier ni crédit. La bouche actuelle suit uniquement le niveau sonore. Je conserve le pivot SVG et j’ajoute une estimation des formes françaises sur le temps de parole. Le son reste prioritaire, le mouvement réduit garde la bouche statique. Intégration par le parent via la propriété mouth dans ScreenSound.

Étape rouge. Les tests de lecture et de bouche échouent comme prévu sur la progression absente et le module presenterMouth à créer. Le test utilise une horloge Web Audio indépendante des frames.

Étape verte. PresenterVoice suit le temps du contexte Web Audio et mesure une fois par prise les tranches vocalisées de 20 ms. La pression sonore pilote la mâchoire. Les voyelles, groupes de lettres et fermetures labiales estimés dans presenterMouth.ts modulent largeur et hauteur du groupe SVG. Ce procédé estime la prononciation, sans alignement forcé ni horodatage fourni par ElevenLabs. Le mode réduit conserve la bouche fixe.

Contrôles locaux sous Bun 1.3.14. Les 15 tests ciblés de bouche et de lecture réussissent, ainsi que le contrôle des types et les contrôles ESLint et Prettier ciblés. Les 600 textes ont produit des formes bornées sur 75 936 positions simulées. Avec le pack local installé et le build actuel, PRESENTER_PACK=1 bun run test:e2e voice-local.spec.mjs a réussi les deux scénarios sur plummo_testing. Décodage réel des clips, variation effective des deux axes de la bouche à l’accueil puis bouche statique avec mouvement réduit. Aucun fichier audio modifié.
