# La Grande Soirée Plummo

Plan de développement pour une IA · 12 décembre 2026 · Propositions à tester

Le [journal de reprise](soiree/README.md) et le [guide de recette](soiree/regles.md) précisent ce qui est implémenté et ce qui reste à observer. Les cases ci-dessous servent à la recette en groupe.

**But** — Donner au groupe une raison de se parler, un souvenir qui lui appartient et l’envie de prendre sa revanche. Conserver les parties libres. Le premier public à observer réunit 3 à 8 personnes autour d’une TV.

**Première démo à viser** — Après le quiz, la roue hésite entre trois jeux compatibles et s’arrête sur « Qui est le plus susceptible de… ? ». Chacun pronostique en secret qui raterait son avion pour finir son dessert. La TV révèle le verdict. Au podium, le présentateur rappelle que cinq personnes sur six avaient choisi Camille. Quelqu’un réclame une revanche.

## Consigne à donner à l’IA

> Réalise le premier lot non livré de docs/plan-grande-soiree-plummo.md, ou uniquement le lot indiqué dans ma demande. Vérifie son état dans le code et sur la branche principale à jour. Lis AGENTS.md, PRODUCT.md, docs/metier-plummo.md et les passages pertinents du README. Préserve les travaux locaux. Commence par un test métier en échec pertinent. Livre le parcours complet sur TV et téléphone, la documentation des règles et les preuves de validation. Garde le jeu libre fonctionnel. N’anticipe pas les lots suivants. Signale les écarts, les vérifications manquantes et le prochain lot jouable. Aucun déploiement, aucune fusion ni publication sans demande explicite.

Les règles et valeurs ci-dessous sont des hypothèses de départ. Le périmètre d’un lot correspond à une expérience jouable. Une grosse évolution peut se découper en plusieurs PR cohérentes. Charge relative à l’existant, sans engagement de délai.

## Étape 1 — Tester le plaisir avant l’automatisation

### L1 · Roue des surprises et revanche — petite à moyenne

- [ ] Au résultat d’un jeu libre, le chef peut choisir « Rejouer », « Faire tourner la roue » ou le retour habituel. Rejouer reprend les réglages, vérifie les inédits et repasse par les confirmations habituelles.
- [ ] Pour la roue, Laravel calcule les jeux réellement prêts à être configurés avec un préréglage valide. Tenir compte de l’effectif, du contenu inédit, des titres et de l’audio. Écarter le dernier mode si possible. Si aucun jeu ne convient, expliquer pourquoi. Si un seul convient, proposer un raccourci direct.
- [ ] Sous le verrou du salon, enregistrer le tirage une fois par résultat avant diffusion. TV animée environ trois secondes, résultat immédiat en mouvement réduit. Le chef peut accepter ou revenir au choix manuel. Aucun point ni malus. Respecter l’objectif global atteint avant de proposer une suite.
- [ ] **Recette** — Deux appuis simultanés et une reconnexion donnent le même jeu. Un invité ne peut pas tirer. Si un joueur part, revérifier la compatibilité au lancement. Les scores du salon sont inchangés.

### L2 · « Qui est le plus susceptible de… ? » — moyenne

- [ ] Dès trois joueurs, cinq questions légères administrables avec packs et historique. Préparer quinze exemples FR/EN importables, sans insertion automatique en production. Exemple — « Qui emporterait une valise entière pour une seule nuit ? »
- [ ] 15 s pour voter secrètement, soi-même inclus, ou passer. Clore dès que tous ont agi. Afficher les totaux sur TV pendant 6 s, jamais le détail des votants. Un vote pour un premier, ex æquo compris, vaut 65 points. Si moins de deux votes ou tous les candidats à égalité, manche neutre. Aucun point pour le simple fait d’être désigné.
- [ ] Figer les candidats par identifiant de manche. Un départ avant révélation retire la candidature et neutralise les votes concernés. Sous trois présents, annuler sans points et attendre. Tester homonymes, égalité, abstention, retard, départ, anonymat des données réseau et double envoi.
- [ ] Partir du vote du Tribunal et de la sélection du Bluff. Réutiliser les bonus de vote compatibles. Exclure les effets liés à la création, au dessin ou à l’audio. Vérifier spécifiquement la lisibilité et la stabilité des identités pendant les farces.

### L3 · Premier souvenir, Plummo Awards et présentateur — moyenne

- [ ] Reprendre les résultats déjà publics. Commencer par trois distinctions positives — meilleure remontée, bluff ayant convaincu le plus de votants, plus forte majorité du vote social. N’afficher que les distinctions justifiées. Partager les ex æquo. Éviter les répétitions.
- [ ] Afficher un seul rappel en fin de jeu, avec le Plummo présentateur et une réplique localisée fondée sur les faits. Exemple — « Cinq voix sur six pour Camille. On lui garde du dessert ? » Utiliser des textes préparés, sans synthèse vocale ni service externe. Permettre de passer.
- [ ] Conserver le minimum utile dans le salon, sans brouillon, vote individuel, chat ou mission secrète. Avant L4, limiter les souvenirs à la partie terminée et les effacer au lancement suivant. Prévoir le retrait d’une personne et la purge du salon. Tester l’absence de faux prix, le recalcul après retrait et le rechargement sans rejouer la scène.

**Point de décision** — Faire essayer L1 à L3 avant d’investir dans un long parcours. Observer si la roue accélère le choix, si les joueurs discutent du vote et si quelqu’un réclame spontanément une autre partie.

## Étape 2 — Assembler la Grande Soirée

### L4 · Grande Soirée Express — élevée, dépend de L1 à L3

- [ ] Une seule formule au départ. Quiz de cinq questions, vote social de cinq sujets, roue entre deux épreuves visuelles disponibles des Mini jeux puis cinq manches de l’épreuve tirée, cérémonie et revanche. Afficher le programme. Viser 10 à 15 minutes et mesurer avant de promettre une durée. Garder les réglages libres actuels.
- [ ] Vérifier les contenus au départ. Proposer les Mini jeux si le quiz manque. Si les sujets sociaux manquent, proposer le jeu libre avec une explication. Ne jamais autoriser silencieusement les répétitions. Si un objectif de points existe, proposer de le conserver en jeu libre ou de le suspendre explicitement pendant la soirée, puis le restaurer.
- [ ] Le groupe confirme une fois le programme complet et ses options. Le chef lance. Un changement de programme exige une nouvelle confirmation. Une transition automatique ne doit jamais pouvoir être appelée comme un lancement libre sans autorisation.
- [ ] Étendre la durée de vie des souvenirs L3 à la soirée en cours. Ajouter un état de soirée rattaché au salon. Conserver programme, étape, partie associée, échéance, tirage et scores de départ. Enchaîner préparation → jeu → résultat court → éventuelle roue → jeu suivant → cérémonie. Réutiliser les moteurs de jeu. Déduire le score de soirée des gains depuis l’entrée, sans recompter les points dans le cumul du salon.
- [ ] **Recette** — Jouer à 3 et 8. Simuler pause, perte TV, transfert du chef, arrivée tardive à l’étape suivante après confirmation, abandon et reprise. Deux lectures concurrentes ne lancent jamais deux parties. En sous-effectif, attendre ou laisser le chef revenir au salon. La revanche démarre une nouvelle soirée avec les identités conservées.

### L5 · Grande finale — moyenne, après L4

- [ ] Transformer la dernière série visuelle en course de cinq manches. Exemple de barème de finale à tester — 2 pas d’avance pour le premier, 1 pour le deuxième, 0 pour les autres, même avance à rang égal. Deux pas par réussite. Tous jouent jusqu’au bout. Égalité finale partagée.
- [ ] Montrer cette règle avant l’engagement. Distinguer visuellement le vainqueur de la course et les scores globaux. Garder le cumul classique disponible. Tester une remontée possible, l’avantage du leader et l’absence de double crédit.

### L6 · « Tu me connais vraiment ? » et missions secrètes — deux livraisons moyennes

- [ ] **L6a** — Chacun devient à tour de rôle le sujet d’une question à quatre choix. Il répond en privé, les autres devinent, puis on révèle. 65 points par bonne prédiction. Passage sans justification. Tester qu’aucune réponse ne fuite avant révélation.
- [ ] **L6b** — Missions facultatives pendant la soirée, une par volontaire. Exemple — « Fais applaudir la salle ». Révélation volontaire, sans effet sur le score. Aucun enregistrement audio ou vidéo. Tester confidentialité, refus, reconnexion et expiration en fin de soirée.

## Étape 3 — Faire revenir les créations du groupe

Découper chaque ligne en livraison indépendante. Commencer par L7 avant d’étendre le catalogue.

| Lot | Expérience à livrer | Condition de réussite |
|---|---|---|
| L7 · Mémoire entre jeux · élevée | Avec accord de l’auteur, un dessin déjà révélé devient une pièce à conviction dans un débat du Tribunal. Prévoir un sujet ordinaire de secours. | Le dessin revient une fois dans la même soirée, jamais après retrait ou dans un autre salon. Purger les médias dérivés. |
| L8 · Personnalités · moyenne | Trois tempéraments visuels au choix pour les Plummos, limités à l’entrée, la victoire et la défaite. | Aucun avantage de jeu. Tester huit personnages, accessoires, mouvement réduit et reconnexion. |
| L9 · Photo de groupe · petite à moyenne | Composer localement une image des avatars avec poses et prix, téléchargeable à la demande. | Aperçu avant téléchargement, pseudos facultatifs, aucune publication automatique. |
| L10 · Best-of · élevée | Rejouer jusqu’à trois souvenirs autorisés, en moins de 30 secondes, avec passage immédiat. | Chaque scène repose sur un fait réel, les contenus retirés disparaissent, aucun écran vide si rien n’est disponible. |
| L11 · Imposteur Plummo · moyenne | Dès quatre joueurs, mots proches privés, indices oraux, vote puis révélation. Une manche sans élimination permanente. | Rôle secret absent de la projection TV. Prévoir égalité et annulation si l’imposteur part. |
| L12 · Téléphone cassé · élevée | Dès quatre joueurs, chaînes parallèles phrase → dessin → description → dessin, puis révélation sur TV. | Chaque personne agit à chaque étape. Un retard ne bloque aucune chaîne. Aucun dessin secret sur la TV avant le dénouement. |
| L13 · Tous contre Plummo · élevée | Combiner quiz et épreuves visuelles autour d’une jauge commune. Commencer par un objectif de 60 % de bonnes réponses sur cinq manches. | Tester à 2, 4 et 8, sans pénaliser une absence avant le départ d’une manche. Désactiver les farces nuisibles aux alliés et documenter les compatibilités. |

Pour L11 à L13, fixer avant développement le barème, les délais, les départs et les bonus dans des exemples de tests. Ces lots sont des pistes à détailler après les premiers essais.

## Points d’intégration et contrôles pour chaque livraison

- **Laravel** — Vérifier les noms sur la branche cible. Partir de `RoomService::locked/state`, `GameSetup`, `GameEngine::start/tick/control/view`, `RoomContentCatalog` et `Scoring`. Garder les règles, tirages, autorisations, échéances et projections privées côté serveur. Les choix figés survivent aux reconnexions. Une action expirée ne peut toucher la manche courante.
- **Vue** — Examiner `resources/js/pages/rooms/Screen.vue`, `GameSetup.vue`, `GameReadiness.vue`, `GamePlay.vue`, `GameWinners.vue`, `useRoom.ts` et `types/rooms.ts`. TV passive, chef sur téléphone. Préserver chat, zoom, mouvement réduit et commandes accessibles. Textes FR/EN via Inertia.
- **Bonus** — Pour tout nouveau mode, établir la matrice par phase de jeu, intégrer effets compatibles, défenses, sons et tests, justifier les exclusions. Pour tout ajout ou changement de bonus, appliquer [le contrat de présentation](bonus-presentation.md), y compris scène TV, alternative statique, son local crédité et vidéo avec son.
- **Vérification** — Suivre [le README](../README.md) et les versions du dépôt. Tests métier dans `tests/Feature/Rooms`, navigateur dans `tests/Browser`, MySQL `plummo_testing` exclusivement et migrations explicites. Exécuter les contrôles concernés, dont `bun run test:unit`, `bun run test:bonuses`, `bun run test:viewport`, types, analyse et build. Distinguer résultats locaux, CI et essais physiques.
- **Retour terrain** — Comparer la formule libre et Express avec des groupes de tailles différentes. Chronométrer la première action et les temps morts. Distinguer suite automatique, revanche proposée spontanément et revanche réellement lancée. Le lendemain, demander « Quel moment raconterais-tu à quelqu’un qui n’était pas là ? ». Aucun suivi nominatif nécessaire.
