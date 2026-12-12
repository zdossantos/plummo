# Gestes muets du présentateur

12 décembre 2026. Lot 0.13.0. Contrat validé avec le pilote du chantier : PresenterAct reçoit act et look et remplit un parent carré pendant trois secondes. Le déclenchement reste extérieur. Reprise à la lecture des pivots du rig de Plummo.

Les six silhouettes sont dessinées dans PresenterAct.vue, avec le rig articulé existant et des accessoires vectoriels locaux. Les poses sont fixes par défaut, les animations se limitent à no-preference. Vérification du rendu en cours.

Recette locale le 12 décembre 2026. Montage isolé Vue avec Vite et Chromium, six carrés de 120 px. Vérification visuelle de chaque pose et contrôle de document.getAnimations() après émulation des préférences du navigateur. Zéro animation en mouvement réduit, quinze en mode normal dont six entrées et sorties. Le seau de popcorn a été abaissé pour ne plus masquer l’œil. ESLint et Prettier validés sur le composant. Aucun changement de PlummoAvatar, des données de jeu ni des bonus. Pour une nouvelle occurrence du même geste, le parent remonte le composant avec une clé distincte. La vérification en partie reste au lot intégration.
