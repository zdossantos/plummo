# Plummo · Audit Ponytail du 13 décembre 2026

Plummo anime une soirée sur un écran partagé. Chaque invité utilise son téléphone pour rejoindre un salon, répondre et suivre son score. Laravel décide des droits, des phases et des résultats. Vue présente le jeu. Une réponse privée, un délai ou un classement incorrect affecte toute la table.

L’audit part du commit local `1bb7cab`. Les références renvoient à la version corrigée, sauf mention contraire. Le scénario de référence réunit une TV et jusqu’à huit téléphones, avec pertes de connexion et joueurs en attente. La simulation à 201 salons sert à mesurer une limite technique. Elle ne constitue pas un objectif commercial de capacité.

## À corriger en priorité

1. **Un chef temporaire pouvait conserver le salon** (`app/Http/Controllers/Rooms/PlayerController.php:61-72`).
   Le chef de remplacement pouvait se désigner lui-même et écraser le propriétaire. Le serveur refuse désormais cette cible avec une erreur 422. Le test vérifie que le propriétaire récupère la main à son retour. Sans cette règle, une coupure suffisait pour perdre la direction du salon.

2. **Un joueur sorti pouvait retoucher le classement** (`app/Http/Controllers/Rooms/PlayerController.php:27-33`, `tests/Feature/Rooms/RoomActionsTest.php:20-39`).
   Le cookie restait reconnu après le départ. Une modification de profil recevait une réponse 200. Le serveur exige maintenant le retour du joueur et renvoie 403 en son absence. Un invité en attente garde le droit de préparer son avatar. Le classement conserve ainsi l’identité affichée au départ.

3. **Une sauvegarde pouvait déborder sur la manche suivante** (`resources/js/components/useRoundDraft.ts:43-113`).
   Trois écrans géraient indépendamment les réponses tardives et les minuteries. Un identifiant de partie et de manche protège désormais le brouillon local, et Vue annule le délai à la fermeture. Confession et Connexion exigent toujours un envoi explicite. Sans ces protections, un retour réseau tardif pouvait modifier la saisie suivante.

4. **Les notifications pouvaient rester ignorées après reconnexion** (`resources/js/lib/room-presence.ts:24-45,63-75`).
   Une reprise interrompue conservait le délai de réessai. Le téléphone attendait le prochain rafraîchissement HTTP. La reprise réinitialise ce délai. Dans le test à horloge contrôlée, une notification déclenche le rafraîchissement à 150 ms au lieu de 2 s. Les actions de jeu ne sont jamais rejouées automatiquement.

5. **Le stockage local bloqué perturbait le thème** (`resources/js/composables/useAppearance.ts:6-43`).
   Un navigateur peut refuser la lecture ou l’écriture des préférences. La préférence reste utilisable en mémoire et le thème système fournit la valeur initiale. Sans ce repli, une préférence facultative pouvait interrompre l’initialisation de la page.

## Robustesse et coût des opérations

Les points 6 et 7 décrivent la première passe. Le complément en fin de rapport présente leurs corrections et les nouvelles mesures.

6. **Le planificateur dépasse encore une seconde à 201 salons** (`app/Console/Commands/TickGames.php:22-46`, `app/Services/GameEngine.php:59-98`).
   Le planificateur parcourt les salons actifs avec une transaction par salon. Les lectures des joueurs sont déjà partagées sous verrou. La limite reste ouverte. Avant de modifier le verrouillage, mesurer séparément l’attente MySQL et les transitions sous charge HTTP, puis tester une sélection des seules échéances utiles, déconnexions comprises. En l’état, un passage lent peut retarder la manche suivante.

7. **Plusieurs tables sur une même IP partagent un quota** (`routes/web.php:36`, `tests/E2E/control.php:23-32`).
   Deux processus Playwright simultanés sur localhost ont reçu des réponses 429 de présence pendant une soirée à huit. La relance isolée passe. La suite configure un seul processus et réinitialise le quota entre scénarios. Conserver cette isolation et mesurer plusieurs salons derrière un même routeur avant un usage événementiel. Augmenter arbitrairement la limite masquerait la saturation et réduirait la protection.

8. **Chaque gagnant provoquait une écriture** (`app/Models/Room.php:36-62`, `app/Services/Scoring.php:12-32`).
   Deux ex æquo produisaient deux mises à jour du classement. Une requête paramétrée, bornée au salon et aux bénéficiaires, applique tous les gains sous verrou. Le calcul du rang et des ex æquo est partagé entre jeux de rapidité. Sans regroupement, la durée de la transaction croissait avec les gagnants.

9. **La disponibilité et l’historique multipliaient les accès SQL** (`app/Services/RoomContentCatalog.php:20-65`).
   Deux décomptes lisaient le même catalogue et chaque révélation écrivait séparément. Une agrégation limitée au salon calcule le total et l’inédit. Un seul insert enregistre le lot. Pour trois contenus, le test passe de trois écritures à une. Il contrôle aussi l’isolation entre salons et le comportement des répétitions dans la suite catalogue.

10. **Le serveur préparait les textes de toute l’application** (`app/Http/Middleware/HandleInertiaRequests.php:10-40`).
    Chaque requête web construisait les dix groupes, y compris les réponses JSON de présence. La traduction est désormais différée jusqu’au rendu Inertia et limitée aux groupes de la page. Sans ce changement, chaque téléphone répétait un travail inutile et l’administration recevait tous les textes de jeu.

11. **La fermeture audio pouvait lancer des téléchargements** (`resources/js/lib/soundscape.ts:47-70,88-110,167-173`).
    La reprise du contexte audio pouvait finir après la fermeture. Un signal d’annulation interrompt les requêtes en cours et empêche le chargement tardif des 41 ressources dans le scénario de régression. Le cache partage les chargements simultanés. Sans ce garde-fou, quitter la TV consommait encore du réseau.

12. **La purge chargeait tous les identifiants expirés** (`app/Services/ContentImports.php:64-80`).
    La purge lit maintenant les candidats par lots de 200 et revérifie l’expiration sous verrou. La mémoire consacrée aux identifiants ne dépend plus de toute la file. Le coût des suppressions de fichiers reste proportionnel au volume.

## Abstractions et code à retirer

13. **Le seuil de joueurs était défini à plusieurs endroits** (`resources/game-modes.json:1-15`, `app/Services/GameModes.php:32-35`).
    Le sélecteur, la création, les options et les soirées recopiaient les seuils. Le fichier partagé contient les valeurs des 13 modes, l’ordre et les valeurs initiales. Laravel conserve la validation. Le test de registre détecte un mode absent. Une future modification isolée pouvait proposer un jeu que le serveur refuserait.

14. **Les contrôleurs répétaient le traitement de 24 actions** (`app/Http/Controllers/Rooms/RoomActionController.php:12-34`).
    Neuf contrôleurs reprennent le même verrou, l’identification du joueur et la réponse privée. Chaque action conserve ses règles de présence et de rôle. Les centraliser sans distinction empêcherait notamment le retour des joueurs sortis.

15. **Phrases et Bluff dupliquaient les transitions** (`app/Services/WritingGame.php:45-197`).
    Le cycle commun couvre le tirage, la rédaction, la présentation, le vote et la révélation. Les deux modes conservent leurs règles de soumission, d’anonymat, de durée et de calcul des gains. Un test ajouté pendant la revue a détecté une régression de la mutualisation. Dans Bluff, le joueur ayant trouvé la vérité recevait une erreur 422 pour un identifiant inconnu au lieu de 403. Le contrôle du droit de vote précède à nouveau la recherche de la réponse.

16. **Les droits de manche et les lectures du Tribunal étaient répétés** (`app/Models/RoomPlayer.php:47-52`, `app/Services/TribunalGame.php:15-40`).
    Une règle commune contrôle connexion, participation et exclusion. Le Tribunal réutilise la même liste ordonnée pour le minimum, le stock et le premier débat. Les restrictions d’auteur et d’avocat restent locales. Les lectures répétées pouvaient rallonger le verrou et les variantes diverger.

17. **Les panneaux de commande répétaient leur structure** (`resources/js/components/RoomDrawer.vue:1-39`, `resources/js/components/GamePlay.vue`).
    Commandes, préparation et prolongation partagent la direction du tiroir, son titre, sa description et la fermeture. Sept vues réutilisent les propriétés de manche. Le contenu métier reste dans chaque écran. Sans ce partage, les corrections de navigation et d’accessibilité devaient être reproduites.

18. **Des composants et styles n’avaient plus d’appelant** (`resources/js/components/ui/drawer/index.ts`, `resources/css/app.css`).
    Suppression des composants DrawerHeader et DrawerFooter, des styles orphelins du sélecteur de dessin, de l’ancien avertissement et de l’ancienne scène Bluff. Les classes générées des transitions et du podium restent en place. Conserver les anciens composants donnait deux modèles de mise en page aux prochains développements.

## Mesures reproductibles

Comparaison Git avec `git diff --numstat 1bb7cab -- app config resources lang tests`. Les fichiers nouvellement créés sont comptés. Les documents et les sorties de build sont exclus.

| Périmètre | Ajouts | Retraits | Solde |
| --- | ---: | ---: | ---: |
| Application et configuration | 909 | 1 374 | −465 |
| Tests | 297 | 4 | +293 |
| Ensemble hors documentation | 1 206 | 1 378 | −172 |

Par rapport à `f207dfe`, avant les quatre étapes de refonte, le solde de l’application est de **−4 lignes** et celui des tests de **+851**. La réduction de 465 lignes concerne uniquement cette passe. Aucun paquet ajouté ou retiré.

Le scénario de `GameOptionsTest` mesure les requêtes Laravel pendant le POST des options de quiz, une fois avec un pack puis avec quatorze. Résultat sur base vierge, **6 et 6**, contre 8 et 8 avant cette passe. Le test permanent compare les deux comptes pour détecter une croissance liée au catalogue.

Taille du seul objet de traductions, en octets JSON UTF-8 sans échappement Unicode et avant compression. Les tailles ne mesurent ni la réponse HTTP entière ni le temps de rendu.

| Langue | Avant, toutes pages | Administration | Accueil et guide | Salon |
| --- | ---: | ---: | ---: | ---: |
| Français | 55 164 | 5 346 | 37 232 | 50 254 |
| Anglais | 49 820 | 4 752 | 33 819 | 45 469 |

Simulation locale MySQL 8.4 sur base vide, quatre joueurs connectés par salon, quiz en phase de réponse, échéance future, horloge de jeu figée. Trois appels séquentiels à `games:tick` par palier, sans trafic HTTP sur cette base. D’autres suites tournaient sur la même machine. Ne pas interpréter les écarts de temps comme un gain ou une régression en production.

| Salons | Requêtes par passage | Durées en ms | Médiane en ms |
| ---: | ---: | --- | ---: |
| 10 | 31 | 75, 47, 45 | 47 |
| 50 | 151 | 312, 301, 282 | 301 |
| 201 | 605 | 1 115, 1 139, 1 442 | 1 139 |

## Vérification locale

Le changement applicatif est enregistré dans `ae67857`. Les tests PHP utilisent exclusivement des bases MySQL temporaires `plummo_testing`. Les premières exécutions ont mélangé des versions de classes pendant les modifications. Les résultats retenus viennent de relances complètes. Le cas supplémentaire de vote interdit a aussi été exécuté seul avant et après correction.

- `vendor/bin/pest tests/Unit tests/Feature` a validé 586 tests et 11 071 assertions.
- `vendor/bin/pest tests/Browser` a validé 96 tests et 1 881 assertions.
- `bun run test:unit` a validé 150 tests et 1 925 assertions.
- `bun run test:bonuses` a validé 164 scènes et le décodage de 38 sons avec leurs crédits.
- PHPStan, Pint, TypeScript, ESLint, Prettier, le build Vite et le contrôle Git des espaces passent.
- `bun run test:e2e` a validé 58 scénarios en série, dont la soirée Express à huit joueurs.
- Le contrôle des dix formats de 320 × 568 à 1 920 × 1 080 a validé 520 vérifications de préparation et de règles en français et anglais, ainsi que 200 contrôles de disposition.

Les suites navigateur et multijoueur ont utilisé le build précédant le retrait des deux composants inutilisés. La comparaison des sorties compilées retrouve le même JavaScript après normalisation des noms de fichiers et une seule règle CSS retirée, `.mt-auto`, sans appelant. Les dix formats ont été rejoués après ce retrait. Le build final est régénéré.

**Verdict de la première passe.** Les parcours testés passent localement. Les deux limites à traiter avant de promettre une capacité événementielle sont la durée du planificateur et la concurrence de plusieurs tables sur une même adresse réseau.

**Allègement.** 465 lignes applicatives nettes retirées et aucune dépendance retirée. Les tests ajoutés protègent surtout les permissions, les courses entre requêtes, le coût SQL et la séparation des textes.

**Hors vérification.** Revue ciblée par parcours et par risque. Les fichiers générés, les ressources artistiques, tous les textes du catalogue et les dépendances tierces n’ont pas été relus ligne à ligne. Aucun essai sur TV ou téléphone physique, aucune mesure Redis ou Reverb en production, aucun test de charge réseau distribué, aucune CI distante ni mise en production.

## Complément du 13 décembre 2026

Le moteur sélectionne les échéances et pertes de présence candidates. Le nettoyage travaille en arrière-plan. Les deux revérifient le salon sous verrou et reportent les salons occupés au passage suivant. Une erreur interne reste visible et empêche le renouvellement du signal de santé du processus concerné. La migration des index doit précéder la nouvelle version du moteur.

Les téléphones et la TV respectent le délai de reprise HTTP 429. Les quotas distinguent les salons, les présences et les actions, avec un plafond commun par adresse IP. Le test du middleware couvre deux salons, la saturation du plafond global et sa réouverture après dix secondes.

Le serveur calcule la vue autorisée avant de comparer les révisions. Le canevas du dessin en cours est réservé à la TV reconnue et au dessinateur connecté. Le classement et le jeu inchangés restent en mémoire côté Vue. Les tests de confidentialité des jeux sociaux demandent ponctuellement une réponse complète sans en-tête de révision pour vérifier les informations reçues par chaque participant.

Mesures locales sur MySQL 8.4 temporaire, base `plummo_testing`, cache en mémoire. Chaque chiffre de durée ci-dessous est une médiane de trois passages sauf pour la présence (onze appels directs au contrôleur). Le point de départ de cette seconde passe est `78b1ef4`.

| Scénario | Avant | Après |
| --- | ---: | ---: |
| Moteur, 201 quiz de quatre joueurs sans échéance | 605 requêtes, 1 598 ms | 1 requête, 2 ms |
| Nettoyage, même charge | 604 requêtes, 1 344 ms | 1 requête, 1 ms |
| Présence inchangée, huit présents et 400 partis | 52 506 octets, 90,56 ms | 1 349 octets, 33,96 ms |
| Présence inchangée, huit présents sans historique | 2 387 octets, 9,36 ms | 1 349 octets, 12,77 ms |

La première réponse et le renouvellement du classement restent complets. Le test après correction avec 400 départs a reçu 52 711 octets au premier échange. Les identifiants ne sont pas strictement identiques dans les deux jeux de données. Le serveur lit encore les anciens joueurs. Le coût des empreintes et le bruit des autres suites exécutées en parallèle interdisent de conclure à un gain de temps pour les petits salons.

Pour un pic de 201 quiz qui passent ensemble de la révélation aux résultats, les trois passages ont pris 1 729, 1 856 et 1 741 ms avec un processus, contre 788, 838 et 689 ms avec quatre. Ces durées incluent le démarrage de PHP avec horloge de jeu figée. Toutes les parties ont atteint les résultats à chaque passage. Les limites du conteneur de production, le trafic des téléphones et la diffusion Reverb restent à mesurer.

Les essais de concurrence sur deux connexions MySQL ont vérifié le passage au salon suivant malgré un verrou et le traitement différé du premier après libération. Le contrôle de santé a réussi pendant le fonctionnement de quatre processus puis échoué après interruption et expiration du signal, avec cache fichier isolé. Les tests de quota utilisent le middleware Laravel et des adresses simulées.

### Validation de la seconde passe

Sur la branche locale, 596 tests PHP unitaires et fonctionnels, 96 tests navigateur Pest et 155 tests du client sont passés. Sur les 58 scénarios Playwright, 53 ont réussi au premier passage et les cinq jeux sociaux ont réussi lors de la relance ciblée après adaptation du contrôle de confidentialité. Les vérifications des bonus couvrent 164 scènes et 38 sons. Les contrôles statiques, le formatage et la compilation du client ont réussi. Ces résultats ne valident ni la capacité du serveur de production ni le comportement d’un réseau Wi-Fi événementiel.
