# Habillage musical du plateau

12 décembre 2026 · Branche codex/feature/mascotte-013. Le thème approuvé est en do majeur, à 104 BPM. Garder sa boucle continue, son atténuation pendant les extraits et le déverrouillage audio existant. L’habillage Web Audio doit reprendre le motif do-mi-sol, puis ménager une tension croissante pendant les huit dernières secondes des réponses et votes. Aucune nouvelle piste à télécharger.

Le chef de projet adapte la coupure du son à la pause et à la déconnexion dans ScreenSound.vue. Mon périmètre couvre studio.ts, studio-audio.ts, soundscape.ts et les tests associés.

Tests avant modification. Le test de décompte échoue bien à huit et quatre secondes, la fonction studioScore est absente.

## Résultat

Implémenté dans studio.ts, studio-audio.ts et soundscape.ts. Les quatre indicatifs (ouverture, jeu, révélation, podium) suivent le thème. Le décompte progresse de une à quatre notes par seconde. La boucle reste continue et baisse sous les motifs. Une parole, un extrait ou une coupure annule le motif courant, y compris les notes programmées. Les pauses et déconnexions pilotent le gain général depuis ScreenSound.vue. Un second test a reproduit l’absence de baisse temporaire de la boucle avant son ajout. Le blind test conserve l’ambiance réduite exigée au cadrage, sans décompte musical.

Validation locale avec Bun 1.3.14. La commande `bun test tests/Frontend/studio*.test.ts tests/Frontend/audio.test.ts` passe les 15 tests, 76 assertions. ESLint sur les cinq fichiers et git diff --check réussis. Rendu Chromium avec OfflineAudioContext à 44 100 Hz des quatre indicatifs et huit battements, sans saturation en isolation. Le niveau RMS des battements augmente de −53,6 à −46,7 dBFS au gain des effets de 0,09. Aperçu hors Git dans storage/app/private/plateau-013.wav, normalisé uniquement pour l’écoute. À vérifier sur une vraie télévision avec les conversations des joueurs.
