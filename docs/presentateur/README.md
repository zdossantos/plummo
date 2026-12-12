# Présentateur du grand écran

La voix est facultative et réservée à l’écran en français. Activer le son dans un salon vide pour entendre l’accueil. Le bouton micro permet de choisir la fréquence et le volume de Plummo. Une prise manquante est ignorée. Les téléphones ne lisent aucune réplique.

## Préparer les fichiers

Le catalogue éditorial `lang/fr/presenter.json` associe un texte à chaque identifiant. Il ne garantit pas que toutes les situations soient détectables. Voir [les déclencheurs](context.md), [le lecteur](playback.md) et [l’interface](ui.md).

Conserver hors dépôt les MP3 originaux de Simon, nommés FR001.mp3 à FR770.mp3 pour les annonces. Les [réactions](../015/studio.md) utilisent FR771A.mp3, puis les suffixes A et B pour FR772 à FR800. Leurs légendes sont dans `lang/fr/presenter-reactions.json`. Vérifier la correspondance avec le texte lors de l’export. Le script contrôle les identifiants, les doublons binaires, le signal, la durée et le décodage. Il applique +3 demi-tons avec Rubber Band R3 sans changer le tempo. Prérequis locaux — Python 3, FFmpeg (variable FFMPEG facultative) et rubberband.

```sh
python3 scripts/build-presenter.py /chemin/vers/originaux --partial
bun run build
PRESENTER_PACK=1 bun run test:e2e voice-local.spec.mjs presenter.spec.mjs
```

Le test local attend au moins une prise d’accueil FR001 à FR009 et décode chaque entrée du manifeste dans Chromium. Le test multijoueur standard fonctionne aussi sans pack avec un son de test. Utiliser uniquement la base éphémère plummo_testing du lanceur.

## Préparer une livraison

Sans `--partial` ni `--extend`, la construction refuse un lot incomplet. Les MP3 et le manifeste dans `public/audio/presenter/fr` sont exclus de Git et du contexte Docker. Avant diffusion, vérifier les droits des prises et les obligations d’attribution. Installer le répertoire validé séparément sur le serveur, par exemple via un volume en lecture seule. Déployer le manifeste avec ses fichiers. Aucun appel à ElevenLabs depuis les parties.

## Catalogue historique de 700 répliques

Les [100 prises de la 0.14](../014/README.md) sont sélectionnées directement dans presenterEvents.ts selon les transitions publiques de la soirée. La table de variantes historique reste limitée aux 600 premières prises.

Les 150 identifiants historiques restent stables. Dans `resources/js/lib/presenterVariants.json`, chaque clé FR désigne une réplique de référence. Ses variantes suivent exactement les mêmes conditions de jeu. Les deux groupes séparés sont les 36 réactions de [mémoire](memoire.md) et les 55 nouveaux apartés de retour au salon. Une réplique disponible de la mémoire passe avant la réaction ordinaire si elle tient dans le temps restant. La voix et les [expressions](expressions.md) partagent un même identifiant.

Le ton est accueillant au départ, plus familier après deux manches et taquin après cinq. Les récompenses passent avant la proposition de revanche. Au retour au salon après une partie terminée, une réplique rare a 8 % de chances de remplacer la réplique habituelle, à condition qu’aucune des dix dernières prises distinctes ne soit rare. Les délais de silence s’appliquent aussi aux surprises.

La liste des textes restant à produire est la différence entre le catalogue et les clés du manifeste local. Conserver les originaux séparément. Ne jamais associer des fichiers à leurs textes si une interruption rend leur ordre incertain. Pour reprendre, comparer le texte à l’historique des générations avant de dépenser de nouveaux crédits.
