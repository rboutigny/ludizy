# Architecture

```
Navigateur ──HTTPS──> Nginx ──> PHP-FPM (public/index.php) ──> MySQL/MariaDB
                         └─/socket.io/──> Node.js (game-server) ──> MySQL/MariaDB
```

- **PHP** gère le site, les comptes, les e-mails et l'administration. Pas de framework ni de dépendance : un petit routeur (`app/Core/Router.php`), des vues PHP, PDO avec requêtes préparées.
- **Node.js + Socket.IO** gère les tables en temps réel. Le serveur fait autorité : il mélange, distribue, valide chaque action, compte les points. Le navigateur n'envoie que des choix et n'affiche que ce qu'il reçoit.
- **Authentification commune** : la page de jeu demande à PHP un jeton court (`POST /api/jeton-jeu/`, 5 minutes, signé HMAC-SHA256 avec `GAME_TOKEN_SECRET`). Le serveur de jeu le vérifie à la connexion. Les invités reçoivent un jeton « invité » limité à l'entraînement.

## Contrat commun des jeux

Chaque jeu est un module (`game-server/src/games/<jeu>/`) qui expose : `init`, `needsDeal`, `deal`, `legalActions`, `applyAction`, `publicState`, `privateState`, `isOver`, `result`, `canonicalDeck`, et un robot `bot.chooseAction(vue, niveau)`. Voir `game-server/src/core/gameContract.js`. Le module est pur (ni réseau ni minuterie), ce qui permet de le tester par simulation. Coinche, tarot, bridge et poker s'ajouteront sur ce modèle.

Les robots ne reçoivent que `privateState` de leur siège : ils ne voient jamais les cartes cachées.

## Données

Migrations dans `database/migrations/` (tables membres, jeux, parties, donnes, engagements de mélange, journal d'actions, résultats, statistiques, chat, signalements, fair-play, amis, blocages, notifications, audit). Les écritures du serveur de jeu passent par une file ordonnée : une panne de base n'interrompt pas une partie.

## Limites connues de ce premier lot

- Les tables vivent en mémoire du serveur de jeu : un redémarrage interrompt les parties en cours (elles sont marquées « interrompues »). La reprise après redémarrage (Redis ou relecture du journal d'actions) est prévue.
- Amis, blocages, notifications, défis, clubs, replay : tables créées, écrans à venir.
- Changement d'adresse e-mail, double authentification administrateur, CAPTCHA : à venir.
- Annonces de belote (tierce, cinquante, carré) : non proposées.
