# Mémoire du présentateur

## Journal de reprise

- 12 décembre 2026. Vérification du snapshot public de GameEngine. Les choix sont publics à la révélation, les heures individuelles restent privées. Travail sur FR441 à FR476, sans audio ni modification de base.
- 12 décembre 2026. Tests écrits avant la classe, premier échec sur le module absent. Un test ajouté ensuite a reproduit une fausse série de bonnes réponses pendant une reconnexion. La vérification des deux instantanés l’a corrigée.
- Contrôles locaux avec Bun 1.3.14. `bun test tests/Frontend/presenter-memory.test.ts` réussit avec 6 tests et 33 assertions. ESLint sur les deux fichiers et `bun run types:check` sans diagnostic. Le branchement de la lecture audio et la disponibilité des prises sont vérifiés séparément.

## Contrat côté écran

Conserver une instance de `PresenterMemory` par écran, restaurée à partir de `JSON.stringify(instance)`. Observer aussi les états silencieux. Le premier instantané, les doublons et les états anciens ne déclenchent aucune parole. Les données conservées se limitent au code du salon, aux identifiants publics et aux compteurs utiles. Aucun pseudo, texte ou choix de réponse n’est conservé.

La tonalité passe de `welcome` à `friendly` dès la deuxième révélation observée et à `teasing` dès la cinquième. La dernière manche, la finale et les résultats prennent la priorité avec `final`. Le retour au salon et la première manche suivante utilisent `encore`.

| Répliques | Situation observée |
| --- | --- |
| FR441–444 | Deux victoires individuelles consécutives |
| FR445–448 | Troisième victoire consécutive ou plus |
| FR449–452 | Un autre joueur met fin à cette série |
| FR453–456 | Un ancien leader reprend seul la tête |
| FR457–460 | Le dernier passe premier parmi au moins trois joueurs |
| FR461–464 | Quiz complet en moins de trois secondes selon l’horloge serveur, sans pause observée ni bonus activés |
| FR465–468 | Même mauvaise réponse de tout le groupe |
| FR469–472 | Deux cartons pleins de suite |
| FR473–476 | Même personne seule à trouver la bonne réponse deux fois de suite |

Les remontées utilisent les scores de partie à effectif stable. Les égalités en tête, le jeu coopératif et l’objectif de points global interrompent les séries de victoires individuelles. Les événements emploient la même clé et la même fenêtre que la révélation ou les résultats ordinaires pour permettre le repli sur une réplique disponible.

## Branchement à la lecture

- 12 décembre 2026. `usePresenter` observe la partie même pendant les phases silencieuses. La clé de session `plummo.presenter.memory.<code>` est écrite uniquement quand la mémoire sérialisée change. Après reconnexion ou changement de salon, la première synchronisation sert de référence silencieuse.
- Le premier test d’intégration en entrée standard Bun a échoué sur zéro écriture de session. Une fois la mémoire branchée, il valide une seule écriture pour deux états identiques, la priorité de FR465, la tonalité transmise au sélecteur, la reconnexion silencieuse et deux clés de salon indépendantes. Vue et le lecteur étaient simulés.
- 28 tests de présentateur réussis, ESLint ciblé réussi. Premier contrôle de typage bloqué par le cinquième argument de `history.select` en cours d’intégration dans le lecteur.
- Intégration du sélecteur terminée. Les tests de variantes ont reproduit une absence de repli sur FR151 et une intonation inchangée au premier tour. Les deux cas passent après correction. TypeScript, ESLint, build et les 88 tests front passent.
- Le test de quiz à deux téléphones attend la question, les réponses du serveur et la révélation visible. Il vérifie que FR465 l’emporte sur FR085 et ne repart pas au rechargement. Trois passages consécutifs réussis avec la prise réelle après correction de la synchronisation du test.
- Une exécution en groupe a révélé une autre course au démarrage. Sur les deux traces en échec, la présence TV indiquait encore un son indisponible à la révélation, puis disponible au rafraîchissement suivant. Le scénario attend désormais que le bouton audio soit réellement activé avant le lancement, comme les autres tests du présentateur.
