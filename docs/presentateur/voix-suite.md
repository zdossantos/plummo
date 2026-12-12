# Présentateur · suite de la mise en scène

## 12 décembre 2026

- Reprise sur les 600 prises locales. La bouche réagissait au pic instantané. Le moteur reconnaissait déjà les retours en tête et les séries de victoires.
- Étape en cours. Tester l’énergie de la voix, les expressions de rivalité et de remontée, les débats silencieux et le temps de respiration entre les prises. Aucun nouvel export audio prévu.
- Échecs initiaux observés pour les visages, le duel, le vote et la mesure de bouche manquante. Après ajout de la mesure, le test de respiration a reproduit la lecture trop précoce.
- Étalonnage sous Chromium avec OfflineAudioContext à 44,1 kHz sur FR050, FR436, FR459 et FR465. L’énergie RMS sur 2 048 échantillons atteint de 15 à 25 unités au 90e centile sur l’échelle centrée de 8 bits. La bouche s’ouvre entre 3 et 23 unités, avant le réglage de volume. Ce contrôle ne constitue pas une écoute.
- Intégration. La pause de 7,5, 18 ou 45 secondes commence à la fin prévue de la prise. Les votes du Tribunal et de l’Imposteur protègent la discussion jusqu’au verdict. Les rivaux qui échangent seuls les deux premières places à un point d’écart déclenchent en priorité FR115 et ses variantes. Un retour en tête ou une remontée du fond garde la priorité sur ce duel. Deux expressions dédiées utilisent les pivots SVG existants.
- Deux échecs de régression observés puis corrigés. Une ancienne session conserve son historique sans inventer de second. La révélation coopérative ne suggère plus de duel individuel.
- Contrôles locaux réussis avec Bun sur les cinq fichiers presenter-*.test.ts, 40 tests et 779 assertions. Prettier appliqué, ESLint ciblé, git diff --check ciblé et vue-tsc --noEmit réussis. La vérification en partie reste au lot commun E2E.
