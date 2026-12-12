# Duels express et réalisation TV

12 décembre 2026. Reprise dans le worktree duos-015. Contrats lus, repérage effectué dans PartyExtras, PartyService, PartyController, PartyShow et le banc E2E. Les interludes des soirées personnalisées offrent une fenêtre de jeu facultative. Pas de modification des bonus, des jeux classiques ou des scores. Étape en cours : tests rouges sur la détection et la projection.

Test rouge constaté avec vendor/bin/pest tests/Unit/PartyDuelTest.php, classe PartyDuel absente. La projection doit refuser tout accès aux solutions, pronostics et réponses des autres joueurs.

Étape serveur. Le service PartyDuel arbitre les phases, le contrôle du dernier jeu et les réponses uniques sous verrou du salon. Premier passage vert PartyDuelTest et PartyExtrasTest, 5 tests et 34 assertions. Étape suivante, écran de confrontation et manettes.

Étape jouable. La pause de soirée personnalisée propose aux deux rivaux un défi parmi calcul, réflexe, feinte, mémoire flash, intrus et bluff oral. Les autres pronostiquent depuis leur manette. Les règles surprises restent limitées à la pause. La TV présente le face-à-face puis le verdict, avec une version statique en mouvement réduit. Les étoiles du duel et les pronostics restent distincts des points du programme. Une étoile peut être offerte. Aucun inventaire de bonus ou malus ne s’applique à cet interlude hors classement.

Les pauses éligibles suivent les manches 1, 4, 7 et 10 avec priorité à l’oracle existant, pour trois participants ou plus. Les ambiances famille et détente restent tranquilles. Le duel peut être passé par l’hôte. Après sept secondes de présentation, le jeu dure au plus neuf secondes (sept en chaos). Le verdict part dès la dernière réponse puis reste quatre secondes. Test rouge puis vert sur cette clôture anticipée.

Contrôles locaux sur plummo_testing. PartyDuelTest et PartyExtrasTest passent ensemble (21 tests et 110 assertions). Le parcours Chromium compact avec TV et trois téléphones couvre la confidentialité, la reconnexion, le verdict et le retour au programme. Trois répétitions réussies puis un dernier passage réussi après la clôture anticipée (7,1 s). PHPStan, Pint et Prettier ciblés et git diff --check passent. Le contrôle global de la branche et le suivi du coffre sont centralisés par le coordinateur. Aucune publication.

Extension salon. Test rouge sur la proposition de duel direct (409 au lieu de 422 pour un type inconnu) dans un conteneur MySQL éphémère dédié à plummo_testing. L’hôte invite un rival, le rival confirme puis l’hôte lance. Les spectateurs peuvent pronostiquer.

Accès direct terminé. Le bouton Duel express du salon ouvre le choix de l’adversaire et de l’une des six épreuves, ou le tirage au sort au départ. Le serveur réserve l’invitation à l’hôte et l’acceptation au rival connecté. Le mode duel utilise une invitation identifiée par UUID puis le même moteur de pause (sans game_id). L’hôte peut annuler, et le verdict ou le départ d’un rival rend la main au salon. Le duel direct ne crée ni partie classée ni manche, n’attribue aucun point du salon et ne modifie pas la cible. Les bonus et malus liés au barème, au chronomètre de manche, aux choix et aux inventaires restent indisponibles pour ces six épreuves hors classement. Ni consommation ni distribution ni effet reporté. Les surprises restent réservées aux soirées.

Validation locale après l’extension. 22 tests ciblés, 137 assertions sur une seconde base plummo_testing éphémère. PHPStan, Pint, vue-tsc, ESLint, Prettier et git diff --check vérifiés. Scénario tests/E2E/direct-duel.spec.mjs écrit pour deux téléphones et la TV. Exécution confiée au coordinateur après reconstruction groupée, aucun changement local du build ou de la configuration.
