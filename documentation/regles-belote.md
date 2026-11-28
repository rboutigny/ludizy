# Règles de belote retenues (règlement Ludizy v1) et décisions à valider

Implémenté dans `game-server/src/games/belote/` et testé (`game-server/tests/belote.test.js`).

- 4 joueurs, 2 équipes face à face, 32 cartes, objectif 501 ou 1 000 points (une égalité au-delà de l'objectif prolonge la partie).
- Distribution 3 + 2, carte retournée, prise en deux tours (couleur retournée, puis autre couleur), redistribution par le joueur suivant si personne ne prend.
- Fournir ; couper si l'on ne peut pas fournir, **sauf si le partenaire est maître** ; surcouper obligatoire, sinon sous-couper ; monter à l'atout obligatoire.
- Belote-rebelote 20 points (comptée à l'équipe qui la détient, même dedans) ; dix de der ; dedans = 162 pour la défense ; capot = 250 ; litige 81-81 : points du preneur reportés au gagnant de la donne suivante.
- Rotation du donneur à chaque donne.

## À valider par Richard avant l'ouverture

1. Annonces (tierce, cinquante, cent, carré) : non proposées pour l'instant.
2. « Partenaire maître » : défausse libre (choix actuel) ou obligation de couper ?
3. Belote du preneur chuté : conservée (choix actuel) ?
4. Politique d'âge : 18 ans minimum (réglable dans `config.php`).
5. Effet des parties avec robot de remplacement sur le classement (actuellement comptées normalement ; l'abandon est compté à part).
