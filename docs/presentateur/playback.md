# Lecture des répliques sur la TV

## 12 décembre 2026

- Lecture du cadrage et du circuit Soundscape. Contrat partagé avec la détection et la TV. Les événements portent une clé, une liste de prises possibles et un temps disponible en millisecondes.
- Tests en préparation pour contrôler la sélection, la mémoire et les annulations de chargement. Aucune opération sur la base de données.
- Échec initial confirmé avec Bun 1.3.14 sur presenter-playback.test.ts, module presenterPlayback absent.
- Les tests de sélection passent. Second échec initial confirmé pour le lecteur Web Audio absent, puis ajout du lecteur et des contrôles de chargement tardif.
- Intégration dans usePresenter avec le contexte Web Audio déverrouillé au clic sur la TV. Le manifeste local facultatif /audio/presenter/fr/manifest.json est chargé pour le français uniquement. La voix se coupe lors d’un changement de scène, d’une déconnexion, d’un passage en arrière-plan ou d’une phase interdite. La première synchronisation après reconnexion sert de référence silencieuse.
- Préférences locales dans `plummo.presenter` (normal, volume 1 par défaut, multiplié par le volume TV). Intervalles minimaux de 45 s, 18 s ou 7,5 s selon la fréquence. Historique par salon en session, limité à 100 événements et 10 prises. Une réplique doit laisser au moins 150 ms libres et commencer sous 1,2 s.
- Test complémentaire en échec sur un démarrage Web Audio refusé, puis correction pour ne jamais arrêter une source avant son démarrage. Contrôles locaux réussis avec Bun 1.3.14, 9 tests de lecture et 41 assertions, ESLint et Prettier ciblés, vue-tsc --noEmit. Web Audio simulé dans ces tests. Vérification navigateur et écoute réelle à suivre séparément.
