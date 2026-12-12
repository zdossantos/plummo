# Plummo 0.14.0 — journal de reprise
12 décembre 2026. Base cca6f09, branche codex/feature/soiree-014. Développement local, sans publication, déploiement ni synthèse payante.

## Parcours
Dans Grande Soirée, choisir « Soirée sur mesure », un format de 3, 6 ou 12 jeux et l’une des six ambiances. Vérifier la proposition, puis confirmer. Les modes Express et coopératif restent disponibles. Le choix Famille restreint les types de jeux sans certifier le contenu des packs.

- [Programmes et roue](programmes.md)
- [Missions volontaires et vote](missions.md)
- [Confessionnal et bonus compatibles](confession.md)

Sur les formats sur mesure, PartyExtras répartit les huit défis facultatifs entre les pauses, sans répétition, avec rotation des meneurs. Un à trois défis selon l’ambiance et les pauses disponibles. Pour le pronostic secret, choisir qui gagnera le plus de points. Les ex æquo comptent, sauf si personne ne progresse. Les étoiles des oracles ne changent pas le score. La cérémonie retient les premières places et les tandems souvent ex æquo au cours de cette soirée. Aucune analyse du texte des confidences ou des votes privés.

## Studio
[Accueil](voix-programmes.md) · [Missions et pronostics](voix-social.md) · [Confessionnal](voix-confession.md) · [Défis et mémoire](voix-surprises.md).

FR601 à FR700, 100 textes distincts après remplacement d’un doublon FR698, comparés au catalogue français. Attendre la validation éditoriale avant génération, mixage et raccordement au lecteur français du grand écran. Voix Simon, +3 demi-tons.

## Vérification et reprise
Premier test PartyExtras rouge sur la classe manquante, puis tests unitaires et HTTP verts. Après configuration de la langue de test en français, 531 tests PHP réussis, 10 492 assertions sur plummo_testing. 111 tests front, 38 sons et 164 scènes vérifiés. PHPStan, Pint, ESLint, Prettier et vue-tsc passent. Les 52 scénarios Playwright ont réussi en 7 min 36 s. La première passe des tailles d’écran a signalé les intitulés absents dans les règles du Confessionnal. Correction des quatre intitulés dans chaque langue.

Pour reprendre, suivre les prérequis du README du dépôt, uniquement sur plummo_testing. Relancer la compilation puis les scénarios ciblés avec `bun run test:e2e confession.spec.mjs lineup.spec.mjs oracle.spec.mjs party.spec.mjs`. Vérifier aussi `bun run test:viewport` et les tests Browser. Aucune recette sur téléphones physiques ni CI distante à ce stade.

Après correction des règles, 96 tests Browser réussis (1 842 assertions). Compilation de production locale réussie et 10 scénarios multijoueurs ciblés rejoués avec succès sur cette dernière compilation, dont Express de trois à huit joueurs, le Confessionnal, la confirmation du programme, la confidentialité des pronostics et la coopération. La page de relecture locale permet de rechercher puis cocher et exporter les propositions à retravailler. Recherche et téléchargement testés sous Chromium.

Dernier contrôle après correction, 480 vérifications des préparations et règles FR/EN et 200 contrôles sur dix tailles d’écran réussis. Prochaine étape, validation des textes.
