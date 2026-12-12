# Suite du présentateur

12 décembre 2026. Branche dédiée, 600 fichiers locaux hors Git. Suivi des lots dans voix-suite.md, plateau.md et bilan.md. Raccordement des scènes, entractes et recette multijoueur en cours. Aucune diffusion du son avant contrôle de provenance et accord de livraison.

## Entractes

Le serveur choisit un défi facultatif par pause, sans changement de délai ni de score. Une soirée sur dix environ réserve un mime à un seul téléphone pendant l’une des deux pauses possibles. Le tirage n’est jamais envoyé aux clients. Une revanche avec les mêmes participants reçoit un accueil spécifique, sans identifiant persistant entre salons.

## Recette

Après construction du client, lancer `PRESENTER_PACK=1 bun run test:e2e presenter.spec.mjs voice-local.spec.mjs party.spec.mjs` avec le lot privé installé. Sans cette variable, la CI utilise un son de test. Chaque scénario a son propre budget de requêtes locales. Les appareils d’un même scénario partagent toujours la limite IP.

## Livraison des voix

Le volume Compose `presenter` est monté en lecture seule sur le service web. Un volume vide laisse le jeu utilisable sans présentateur audio. N’y installer que les fichiers dont la diffusion est autorisée. Garder les originaux et leurs justificatifs hors du serveur public.

1. Reconstruire le répertoire fr selon le README, vérifier les 600 identifiants, les textes et le décodage. Conserver une copie du lot précédent hors de la racine publique.
2. Après accord, transférer le répertoire validé via un conteneur de maintenance ayant accès en écriture au volume de la bonne instance. Vérifier les empreintes des fichiers. Publier le manifeste après les MP3, à la racine de fr.
3. Vérifier la réponse JSON sur /audio/presenter/fr/manifest.json, la lecture du premier accueil et la désactivation du son. En cas d’échec retirer le manifeste puis restaurer le lot précédent. Aucun secret ni appel ElevenLabs en jeu.
