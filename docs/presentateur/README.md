# Présentateur du grand écran

La voix est facultative et réservée à l’écran en français. Activer le son dans un salon vide pour entendre l’accueil. Le bouton micro permet de choisir la fréquence et le volume de Plummo. Une prise manquante est ignorée. Les téléphones ne lisent aucune réplique.

## Préparer les fichiers

Le catalogue éditorial `lang/fr/presenter.json` associe un texte à chaque identifiant. Il ne garantit pas que toutes les situations soient détectables. Voir [les déclencheurs](context.md), [le lecteur](playback.md) et [l’interface](ui.md).

Conserver hors dépôt les MP3 originaux de Simon, nommés FR001.mp3 à FR150.mp3. Vérifier la correspondance avec le texte lors de l’export. Le script contrôle les identifiants, les doublons binaires, le signal, la durée et le décodage. Il applique +3 demi-tons avec Rubber Band R3 sans changer le tempo. Prérequis locaux — Python 3, FFmpeg (variable FFMPEG facultative) et rubberband.

```sh
python3 scripts/build-presenter.py /chemin/vers/originaux --partial
bun run build
PRESENTER_PACK=1 bun run test:e2e voice-local.spec.mjs presenter.spec.mjs
```

Le test local attend au moins une prise d’accueil FR001 à FR009 et décode chaque entrée du manifeste dans Chromium. Le test multijoueur standard fonctionne aussi sans pack avec un son de test. Utiliser uniquement la base éphémère plummo_testing du lanceur.

## Préparer une livraison

Sans `--partial`, la construction refuse un lot incomplet. Les MP3 et le manifeste dans `public/audio/presenter/fr` sont exclus de Git et du contexte Docker. Avant diffusion, vérifier les droits des prises et les obligations d’attribution. Installer le répertoire validé séparément sur le serveur, par exemple via un volume en lecture seule. Déployer le manifeste avec ses fichiers. Aucun appel à ElevenLabs depuis les parties.
