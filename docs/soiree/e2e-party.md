# Soirées complètes avec Playwright

12 décembre 2026. Lot de vérification de bout en bout sur la branche de Grande Soirée. Projet lu dans le même worktree, à partir de ses consignes et du plan. Objectif de ce lot, traverser une soirée Express de trois et huit téléphones, vérifier les missions privées et leur publication, la cérémonie, la revanche puis le parcours coopératif.

Le responsable d'intégration fournit le serveur, les données de test et la fixture party. L'agent spectacle écrit uniquement ce journal et tests/E2E/party.spec.mjs. Aucun accès SQL direct.

## Première implémentation

Trois parcours rédigés. Express à trois et huit participants, coop à deux. Chaque joueur envoie sa réponse depuis le navigateur à chacune des cinq manches de chaque jeu. Seules les phases passives sont accélérées. À trois, la mission est vérifiée dans les réponses réseau TV et pairs, puis au rechargement du volontaire et à la publication. En attente de la fixture et de la première exécution intégrée.

## Exécution intégrée

Le 12 décembre 2026, `bash tests/E2E/run.sh party.spec` a validé les trois parcours en 51,8 s sur la base temporaire plummo_testing. Express à trois a duré 18,5 s, Express à huit 25,1 s et le défi coopératif à deux 6,8 s. Les deux parties Express contrôlent le tirage commun, le doublement des pas de finale, les points conservés, la cérémonie et le renouvellement des confirmations à la revanche. La coopération compare le compteur commun aux résultats des dix manches et vérifie le retour au salon. La vérification de confidentialité à trois a réussi.

Le contrôle reste une simulation Chromium en anglais. Le tirage des épreuves est aléatoire et ces parcours accélèrent les délais passifs. Ils ne mesurent donc ni le rythme réel de la soirée ni le confort sur les téléphones physiques. Pour reprendre, relancer la même commande après compilation de l'interface et installation des dépendances du projet.
