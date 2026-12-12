# Simulateur multijoueur

12 décembre 2026. Reprise à 3eacd30. Je coordonne le lanceur, les sessions isolées, l’horloge des tests, la CI, les jeux historiques et les mesures. Les agents traitent les [jeux sociaux](e2e-social.md), les [programmes](e2e-party.md) et les [incidents](e2e-incidents.md). Conserver les tests navigateur Pest existants. Un scénario Playwright utilise une TV et un contexte Chromium indépendant par téléphone. Aucun point d’entrée de test dans les routes du jeu.

Premier bilan. Les 5 tests sociaux et les 3 programmes passent avec des sessions distinctes, les 8 incidents également après relance. Les 11 jeux arrivent aux résultats en petit groupe et à huit. Corrections du simulateur pour le cache audio entre requêtes, les podiums paginés et les 24 mots nécessaires à huit dessinateurs. Deux quiz dans le même salon valident la revanche. Reste à valider le serveur à quatre processus, les diagnostics, la CI et les durées.

## Lancer en local

Utiliser le checkout Plummo, PHP 8.4 avec pdo_mysql, Docker, Node de .node-version, Bun 1.3.14 et les dépendances verrouillées du README. Une fois par installation, lancer `bunx playwright install chromium`. Arrêter le serveur Vite et compiler avec `bun run build` après toute modification du frontend. Le lanceur refuse une configuration Laravel en cache ou un serveur Vite actif.

| Objectif | Commande |
|---|---|
| Vérifier le quiz sur TV et deux téléphones | `bun run test:quick` |
| Relancer à volonté en gardant MySQL ouvert | `bun run test:e2e --ui` |
| Vérifier les 52 tests standard | `bun run test:e2e` |
| Paralléliser sur une machine disposant de suffisamment de mémoire | `bun run test:e2e --workers=2` |
| Cibler la soirée à huit | `bun run test:e2e -g 'Express with 8'` |
| Filmer en cas d’échec et répéter un scénario | `E2E_VIDEO=1 bun run test:e2e -g 'Secret vote' --repeat-each=3` |
| Vérifier les tailles intermédiaires et écrans compacts | `E2E_EXTENDED=1 bun run test:e2e` |
| Vérifier brièvement les chronomètres naturels | `E2E_MINUTES=1 bun run test:e2e endurance.spec` |
| Enchaîner les revanches pendant au moins une heure | `bun run test:endurance` |

Le lanceur prépare un conteneur MySQL 8.4 éphémère avec la seule base plummo_testing et un répertoire temporaire pour les sessions, les extraits sonores et le cache. Il génère une clé locale, applique explicitement les migrations de test et crée des contenus synthétiques. Le nettoyage est exécuté à la sortie du lanceur. Sous GitHub Actions, chaque lot dispose de son propre service MySQL. Ne pas définir GITHUB_ACTIONS à la main.

## Ce qui est vérifié

- Les scénarios dédiés à la soirée sur mesure couvrent la confirmation du programme, la confidentialité des pronostics et la roue finale. Le Confessionnal vérifie le passage, le partage volontaire et la révélation de l’auteur. Express à trois vérifie aussi le vote des missions.
- Les 22 rotations standard couvrent les onze autres jeux avec un petit groupe puis huit personnes. Les joueurs ratent volontairement des tours. Tous les écrans doivent afficher la fin du même jeu et le même podium lorsqu’il existe. La campagne étendue remplace ces 22 rotations par 136 variantes de 2 à 8 joueurs selon le jeu, sur deux paires de formats TV et téléphones. Les 18 autres tests restent identiques.
- Les programmes font jouer chaque téléphone à chaque manche. Les incidents exercent les sessions indépendantes, les doubles actions, la prise de relais, la file d’attente, les salons concurrents et les coupures. Les tests sociaux contrôlent les données réseau et les écrans. Les trois journaux liés ci-dessus donnent le détail.
- Les pages utilisent les routes normales de Laravel, le polling et quatre processus PHP. Les appels sync demandent une actualisation anticipée avec l’événement online. La commande CLI control.php avance uniquement l’échéance de la phase courante sous verrou. Les règles, réponses et scores restent gérés par le serveur. Aucune route spéciale. La vidéo, les traces et les captures ne contiennent que des parties de test. Utiliser uniquement des données fictives.
- L’endurance joue au moins deux quiz dans le même salon. Elle compare les identités et les gains cumulés après chaque partie, fait varier les temps de réaction et relève la durée et une estimation du tas JavaScript par écran. Au-delà de zéro minute, les chronomètres restent naturels, les traces et vidéos sont coupées pour limiter le coût. Les relevés dans la sortie du job ne suffisent pas à exclure une fuite mémoire.

## Diagnostic et CI

En cas d’erreur, ouvrir le fichier indiqué par Playwright avec `bunx playwright show-trace chemin/trace.zip`. Les fichiers sont dans test-results/e2e-PORT. Les tests détectent les exceptions de page, les erreurs HTTP 5xx et les limitations 429. Les réponses d’erreur attendues font l’objet de vérifications ciblées. Les tirages du jeu restent aléatoires.

Le workflow multiplayer.yml est appelé par la CI sur les PR et main. Six lots standard alimentent le contrôle quality. Une fois sur la branche par défaut, le workflow prévoit dix lots étendus du lundi au samedi à 02 h 15 UTC, puis une heure d’endurance le dimanche à la même heure. Déclenchement manuel possible. Vidéo activée en CI hors endurance, conservation des fichiers des lots en échec pendant trois jours.

## Reprise après validation locale du 12 décembre

Les 40 tests passent en trois groupes de 9, 22 et 9, dont une minute d’endurance réelle et une exécution avec vidéos. Les onze rotations compactes à cinq joueurs passent aussi. Le contrôle rapide a pris 16,7 s au total, dont 2,9 s de jeu, dépendances et image MySQL déjà présentes. Un échec volontaire temporaire a confirmé trois vidéos WebM, trois captures et une trace. Le scénario de diagnostic a été retiré.

Le premier passage de la PR #115 a révélé que PHP avec GPCS ne transmettait pas LARAVEL_STORAGE_PATH au serveur intégré. Playwright impose EGPCS pour partager le stockage temporaire avec le chargement des données. Les deux blind tests à 2 et 8 joueurs ont repassé en local (17,6 s). La campagne étendue complète et une heure d’endurance restent à mesurer. Les tests en anglais utilisent Chromium avec mouvement réduit, sessions indépendantes et MySQL. Reverb, les téléphones physiques, les réseaux mobiles et le ressenti des joueurs restent à vérifier séparément.
