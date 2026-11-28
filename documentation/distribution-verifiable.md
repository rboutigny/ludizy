# Distribution vérifiable (protocole ludizy-shuffle-v1)

1. Avant chaque donne, le serveur tire une graine secrète de 32 octets (`crypto.randomBytes`).
2. Il publie l'**engagement** : `SHA-256("ludizy-shuffle-v1|" + contexte + "|" + graine_hex)`. Le contexte est unique : `ludizy|<table>|partie-<n>|donne-<n>`.
3. Le paquet de référence (♠, ♥, ♣, ♦ ; 7, 8, 9, 10, V, D, R, A) est mélangé par Fisher-Yates. Chaque tirage utilise un entier 32 bits issu du flux `HMAC-SHA256(clé = graine, message = contexte + "|" + compteur)`, avec rejet des valeurs hors plage pour éviter tout biais.
4. Distribution : 3 puis 2 cartes en commençant par le joueur qui suit le donneur, carte retournée en 21e position, reste distribué après la prise.
5. Après la donne, la graine est révélée (`game:shuffle_reveal`) et enregistrée avec l'engagement (table `shuffle_commitments`).

Vérification : page `/jeu-equitable/` (calcul dans le navigateur, `public/assets/js/verificateur.js`) ou en ligne de commande :

```bash
cd game-server && node tools/verify-deal.js <graine> <contexte> <engagement>
```

Les tests vérifient que le vérificateur du navigateur et le serveur produisent exactement le même ordre de cartes, qu'une graine ou un ordre modifié est détecté, et l'absence de biais visible (test du khi² sur 32 000 mélanges).

Portée : cette preuve garantit que la donne n'a pas été modifiée après l'engagement. Elle ne prouve pas à elle seule que le serveur n'a pas choisi sa graine parmi plusieurs. Évolutions prévues : audit du générateur, contribution des joueurs à l'aléa, versionnement du protocole.
