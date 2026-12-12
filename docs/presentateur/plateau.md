# Plateau TV

## Journal du 12 décembre 2026

1. Étape 2. Tests de signaux ajoutés dans `tests/Frontend/studio.test.ts`. Premier lancement rouge car le module manquait.
2. `StudioStage` et `useStudio` réagissent aux changements des états publics. Générique de 2,2 s à la préparation de la Grande Soirée, cartouche avec icône et titre du jeu pendant 1,35 s au lancement. Les deux sont non interactifs et le mouvement réduit conserve une présentation fixe. Le premier instantané et la reconnexion restent silencieux.
3. `ScreenSound` réutilise le contexte Web Audio et le volume des effets de `Soundscape`. Les notes de suspense suivent les trois dernières secondes de réponse ou de vote, sauf pendant une intervention vocale ou un blind test. Le podium mêle une mélodie et des applaudissements synthétisés. Aucun téléchargement supplémentaire. Les effets suivent l’atténuation de la voix.
4. Le grand écran échelonne les avatars des répondants au quiz et au blind test puis les places du podium et le classement de fin de soirée. Les ex æquo arrivent ensemble. Aucun changement de délai, de score ni de règle.
5. Contrôles réussis avec Bun 1.3.14. Quatre tests ciblés, vue-tsc, ESLint et Prettier ciblés, syntaxe PHP des traductions FR et EN, git diff --check. Vérification ponctuelle dans Chromium avec Vite en mémoire et des états simulés. Le générique, la transition quiz et la disparition du cartouche ont été observés. OfflineAudioContext a rendu sept signaux non silencieux sans saturation, dont les applaudissements après une seconde. Pas d’écoute sur téléviseur réel ni de partie multijoueur dans cette vérification isolée.

Pour reprendre, lancer `bun test tests/Frontend/studio.test.ts`, puis vérifier en partie le confort du mixage sur les enceintes du salon avec le présentateur actif.
