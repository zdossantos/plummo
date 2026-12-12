# Parcours navigateur des jeux sociaux

12 décembre 2026. Reprise dans tests/E2E/social.spec.mjs. Le coordinateur fournit les données de plummo_testing, le serveur, la fixture Playwright et le lanceur. Aucun lancement SQL autonome.

1. Vote secret, plusieurs tailles de groupe, réponses simultanées et abstention. Contrôler les totaux et l’absence de détail ou de variation publique des scores.
2. Affinités, isoler le sujet choisi aléatoirement, contrôler les réponses privées et tester le passage.
3. Imposteur, comparer les mots privés aux projections de l’écran avant et après le scrutin.
4. Téléphone cassé, vérifier la circulation des textes et dessins entre les navigateurs indépendants, tester un envoi manqué et la révélation publique.

- Scénarios écrits pour le vote à 3 et 8, les affinités et l’imposteur. Les contrôles portent sur les réponses de présence du grand écran et des téléphones, le JSON public et le DOM. Les identifiants du sujet et de l’imposteur sont déterminés par observation des navigateurs. Vérification du changement de sujet et du passage. Suite, Téléphone cassé puis exécution par le lanceur commun.

- Téléphone cassé écrit. Un des quatre navigateurs manque volontairement la première étape et le voisin improvise. Les huit dessins sont produits par de vrais événements de pointeur. Le test compare les coordonnées envoyées au dessin reçu par le voisin et aux dessins de la révélation puis contrôle la fin sans attribution de points. Syntaxe JS vérifiée et fichier formaté. Exécution en attente de la fixture.

- Exécution locale du 12 décembre 2026 avec `bash tests/E2E/run.sh social.spec`, serveur et base MySQL plummo_testing éphémères. Les cinq scénarios passent au premier lancement en 50,6 s avec un worker Playwright. Vote secret à 3 et 8 joueurs, Affinités, Imposteur et Téléphone cassé validés en anglais sur un écran de 1280 × 720 et des sessions indépendantes de 390 × 844. Les dessins utilisent la souris. Les tests ne couvrent pas les écrans tactiles physiques.
