# Présentateur du grand écran

## 12 décembre 2026 · Préparation

- Lecture des règles et du rendu de la TV. Les commandes de partie restent exclusivement sur les téléphones. Le présentateur utilise le même déverrouillage audio que la musique et ne doit pas recouvrir le jeu ni le code de connexion.
- Contrat convenu avec la lecture audio : brancher usePresenter dans ScreenSound, régler la fréquence et le volume de la voix, afficher le texte pendant la prise, atténuer la musique. Réutiliser le personnage Plummo avec nœud papillon et microphone, et respecter le mouvement réduit.
- Prochaine vérification : formatage, lint, test des commandes clavier et des sous-titres.

## 12 décembre 2026 · Intégration TV et contrôles locaux

- `ScreenSound.vue` partage le déverrouillage audio avec le lecteur et baisse la musique pendant chaque réplique. Le bouton micro ouvre le réglage de fréquence et le volume de la voix. Les libellés sont dans les deux fichiers `lang/*/rooms.php`.
- `ScreenPresenter.vue` remplace temporairement le logo du bandeau par la mascotte et la réplique française. Le geste suit la famille de répliques du catalogue. La bouche suit l’amplitude sauf en mouvement réduit. Le code et le QR restent à côté. Une ligne dédiée accueille le sous-titre sur écran étroit.
- Vérifiés localement avec succès : Prettier et ESLint des deux composants, `vue-tsc --noEmit`, `php -l` des deux traductions et `git diff --check` ciblé.
- Essai Chromium en montage Vue isolé, sans serveur ni audio réel, avec une phrase longue et une amplitude simulée. Contrôles effectués à 1 440, 1 024, 768, 600 et 375 px de large. Le bouton micro qui passait seul à la ligne à 375 px a été corrigé puis vérifié. Réglages, désactivation du volume quand la voix est coupée, retour du focus par Échap, mouvement de bouche, mouvement réduit et retrait du sous-titre validés.
- Pour la suite, vérifier dans un salon réel la lecture et les sous-titres avec le catalogue final. Le montage visuel temporaire n’est pas livré avec les tests de bout en bout.
