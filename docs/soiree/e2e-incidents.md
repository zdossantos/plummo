# Recette des incidents en multijoueur

12 décembre 2026 — Préparation des tests Playwright avec un contexte indépendant par téléphone et un écran partagé. Périmètre initial : huit personnes, rechargements, arrivées tardives, départ et relais du chef, doubles actions et étanchéité des salons. Utiliser uniquement le serveur de test et la fixture du coordinateur.

- Sept scénarios écrits dans tests/E2E/incidents.spec.mjs. Les actions passent par la vraie interface, avec lecture des réponses du serveur. L’essai des deux onglets diffère un envoi déjà parti pour reproduire une réponse concurrente, puis vérifie conflit et attribution unique.
- À vérifier sur le serveur de test : sélecteurs des manettes, reprise de place après départ, succession du chef, conservation de la réponse à travers la pause, isolation du chat et des parties. Aucun résultat annoncé avant exécution.
- Ajout d’un huitième cas, perte de l’écran jusqu’à expiration réelle de sa présence puis reprise de la manche par la même session. Connexions successives pour garantir l’ordre d’arrivée lors du relais. Syntaxe Node et lint ciblé sans diagnostic.
- Premier passage via `bash tests/E2E/run.sh incidents.spec` en environnement MySQL temporaire, exécution locale et isolée.
- Premier résultat Playwright local, 8 scénarios réussis en 1,3 min. Le lanceur a changé sur disque pendant son exécution et a émis une erreur de syntaxe après la synthèse, malgré une sortie 0. Le nouveau script passe `bash -n`. Deuxième passage complet lancé sur le lanceur stabilisé. Prettier et ESLint ciblés OK.
- Deuxième exécution complète, 8/8 en 1,4 min, sortie 0 et aucune erreur de syntaxe. Validation locale sur Chromium avec sessions indépendantes, sans appareils physiques.
