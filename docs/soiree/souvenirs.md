# Souvenirs de soirée

12 décembre 2026 — Prise en charge L3, L7 à L10. Lecture des contrats et repérage des points d’intégration en cours.

### L3 — calcul des prix
- Rouge confirmé sur les trois tests unitaires de PartyAwards avant la création du service (classe absente).
- Enregistrement des seuls scores publics et agrégats à la révélation via GameEngine::save. Réserver la projection aux résultats et recalculer pour les participants autorisés.
- Suite : présentation synchronisée côté TV, commande de passage sur téléphone, contrôles après retrait.
- L3 et L10 — Prix (majorité stricte, bluff, remontée) et bandeau du présentateur pendant six secondes à la fin du jeu. Le chef peut passer ou relancer les trois distinctions, au plus 18 s, sur une horloge serveur qui survit au rechargement. Contrôles en attente du raccordement du coordinateur et du montage des composants par l’équipe spectacle.
- 3 tests unitaires PHP verts et 1 test Bun vert. Trois tests SQL sans échec, avertissement de chargement .env à contrôler. L7 et L8 en préparation.
- L7/L8 — Deux tests rouges confirmés (capture absente et choix de personnalité rejeté). Le dessin ne sera copié qu’à la révélation, sur accord individuel et limité à cette manche.
- L7/L8 — 8 tests PHP réussis, 51 assertions. Après consentement, copie des seuls traits publics de la dernière œuvre en salon. Le premier débat suivant la montre sur TV, le retrait rétablit le sujet du catalogue. Trois poses distinctes sur le dock, réduction des mouvements respectée. Vérification du montage Vue en cours.
- L9 — Le test Bun échouait bien sans photoSeats. Placement centré en deux rangées de quatre maximum.
- L9 — Aperçu local avec avatars et accessoires réels, poses, prix et pseudos désactivés par défaut. Export PNG à la demande (repli SVG local). Dans le tiroir du téléphone, choix du caractère, retrait et replay. Test navigateur tests/Browser/PartyMemoriesTest.php prêt pour le coordinateur. ESLint ciblé sans diagnostic, PHPStan OK sur quatre services, Bun 2 tests et 33 assertions.
- Ajustements d’intégration — bouton de 44 px déplacé dans l’en-tête du téléphone avec l’équipe spectacle pour éviter de cacher le podium. Après vérification du contrat du vote social, suppression du détail des scores de chaque manche dans les souvenirs, car ils permettraient d’inférer des votes. Test rouge puis vert.
- Rétention — après interruption de l’approbation automatique, accès rétabli. Test d’appel rouge (paramètre keepDrawing absent), puis purge ciblée MySQL des seuls state.highlights du salon sans modifier les timestamps. Au démarrage libre, conserver uniquement le dernier dessin volontaire non encore présenté et les caractères. À la fin des soirées express et coop, garder uniquement les caractères. La suppression du salon cascade déjà vers les parties. Nouveau test de non-régression intersalons à exécuter par le coordinateur. PartyAwardsTest vert en isolation, 4 tests et 12 assertions.
- Vérification navigateur — sortie du coordinateur relue. PartyMemoriesTest réussi sous Chromium en 5,66 s avec 8 avatars, accessoires, mouvement réduit, rechargement, pseudos et génération PNG locale interceptée avant téléchargement. Reste à confirmer le test SQL de purge ajouté après cette validation.
