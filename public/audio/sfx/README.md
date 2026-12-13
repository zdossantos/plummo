# Plummo SFX — Kenney Interface Sounds 1.0

Source : https://kenney.nl/assets/interface-sounds
Auteur : Kenney (https://kenney.nl)
Licence : CC0 1.0, voir `License.txt` fourni dans le pack.
Téléchargé le 14 octobre 2026.
Archive source SHA-256 : `f2193d072726d6758a5f7871b2dcc54dcce0d5c35c6f0a62f92549b327c81232`.

Les deux fichiers `select_001.mp3` et `select_002.mp3` restent réservés aux notifications du salon.
Ils proviennent du répertoire `Audio/` du pack : conversion mono 44,1 kHz, MP3 96 kbit/s, normalisation `loudnorm=I=-18:TP=-3:LRA=7`.
Les bonus/malus utilisent désormais les enregistrements et montages de `scenes/` : voir [leurs crédits](scenes/README.md) et leur manifeste `sources.json`.
Aucun appel externe à l’exécution : tous les fichiers sont servis par Plummo.

## Plateau télé du 13 décembre 2026

Les 16 séquences de `studio.mp3` sont des montages de sons sous [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Le navigateur décode un seul fichier mono à 44,1 kHz et 112 kbit/s. Les positions et durées en secondes sont dans `resources/js/lib/studio-samples.json`. Les motifs musicaux originaux de Plummo restent joués par Web Audio.

| Source et auteur | Fichiers à extraire dans le dossier de travail | Utilisation |
| --- | --- | --- |
| [Interface Sounds, Kenney](https://opengameart.org/content/interface-sounds) | `kenney_interfaceSounds.zip`, conserver le dossier `Audio/` | Arrivée, préparation, réglages, tour, découverte, vote, passage de parole, succès, erreur et roue |
| [Swishes, artisticdude](https://opengameart.org/content/swishes-sound-pack) | `swishes.zip`, conserver `swishes/swish-3.wav` et `swishes/swish-5.wav` | Déplacement des panneaux et passage de parole |
| [100 CC0 SFX #2, rubberduck](https://opengameart.org/content/100-cc0-sfx-2) | `sfx_100_v2.zip`, placer les deux premiers `sfx100v2_wood_hit_*.ogg` à la racine | Fermeture des panneaux et double frappe du marteau |
| [100 CC0 SFX, rubberduck](https://opengameart.org/content/100-cc0-sfx) | `100-CC0-SFX_0.zip`, placer `paper_02.ogg` à la racine | Pages et nouvelles manches |
| [Pencil Sounds, NachtmahrTV et damsur, réunis par AntumDeluge](https://opengameart.org/content/pencil-sounds) | `pencil.zip`, placer `pencil_write.flac` et `pencil_erase.flac` à la racine | Dessin et gomme |
| [Applause in a large hall or church, eXpl0it3r](https://opengameart.org/content/applause-in-a-large-hall-or-church) | Renommer `applause-clapping-church-crowd-immersive.wav` en `applause.wav` | Applaudissements à l’entrée du premier sur le podium |

### Reconstruction

Depuis la racine du dépôt, exécuter `python3 scripts/build-studio-sfx.py /chemin/vers/les/sons` avec FFmpeg et libmp3lame. Le script précise chaque prise, les changements de hauteur, superpositions, niveaux, fondus et intervalles de garde. Les archives restent hors du dépôt.

Empreintes SHA-256 des téléchargements en complément de celle de Kenney ci-dessus.

```text
7980215241b739a787dcf26f660ce510bb237900968789395a86911619795693  swishes.zip
0fc61b4494e2e893c0c015ced4877b3f689c7d84a48cb61daecd7ddb52db797b  sfx_100_v2.zip
a5c135878c132f1c59cca54e60061c296cd0ac27ad031ca2c41b8cd5cab3c706  100-CC0-SFX_0.zip
e944c3a6261b4eda793247e90e0905a9b3a2bec48a4fab44fdd63a08109cd28a  pencil.zip
0d3bfde5a050f3c5e6685bd7f1efc7ab1d289fbad65c88c1ce9b4691228c69c9  applause.wav
```
