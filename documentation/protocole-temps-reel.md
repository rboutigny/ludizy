# Protocole temps réel (Socket.IO)

Connexion : `io(URL, { auth: { token } })` avec un jeton obtenu par `POST /api/jeton-jeu/`. Chaque requête reçoit une réponse `{ ok, error? }` (accusé de réception).

## Du navigateur vers le serveur

| Événement | Données | Rôle |
|---|---|---|
| `lobby:subscribe` | | Liste des tables publiques en attente + compteurs réels |
| `room:create` | `mode` (training, public, private), `name`, `level`, `target` (501/1000), `thinkTime`, `chat` (free, quick, off), `botLevel` | Créer une table |
| `room:quick` | `level` | Partie rapide : place libre au même niveau, sinon nouvelle table |
| `room:join` | `roomId` ou `invite` | Rejoindre (ou revenir après une coupure) |
| `room:leave` | | Quitter ; pendant une partie, c'est un abandon (un robot reprend la place) |
| `room:start` | `fillWithBots` | L'hôte lance la partie en complétant avec des robots |
| `room:rematch` | | L'hôte relance une partie |
| `room:invite` / `room:invite_revoke` | `token` | Lien d'invitation (24 h, révocable) |
| `game:bid` | `suit` (S, H, C, D ou null), `seq`, `actionId` | Prendre ou passer |
| `game:play_card` | `card` (ex. `JH`), `seq`, `actionId` | Jouer une carte |
| `game:next` | | Prêt pour la donne suivante |
| `chat:send` | `quick` ou `text` | Message |
| `report:create` | `seat`, `reason`, `comment` | Signalement |

`seq` est le dernier numéro de séquence reçu : une action en retard est refusée (`stale`). `actionId` est unique : un envoi en double est ignoré.

## Du serveur vers le navigateur

| Événement | Contenu |
|---|---|
| `room:state` | Table, réglages, sièges (robots identifiés, robots temporaires, abandons), invitations (hôte seulement) |
| `game:update` | `seq`, `events`, `view` (état public + **sa** main + actions autorisées), `deadline`, `fairness` |
| `game:reconnect` | Même contenu après une reconnexion, plus les dernières graines révélées |
| `game:turn` | Nouvelle échéance du temps de réflexion |
| `chat:message` | Message de table |
| `lobby:rooms` | Mise à jour du salon |

Types d'événements dans `events` : `game:shuffle_commit`, `game:deal`, `game:bid`, `game:trump`, `game:play_card`, `game:belote`, `game:trick_end`, `game:round_end`, `game:score_update`, `game:shuffle_reveal`, `game:redeal`, `game:end`.

## Coupures et abandons

- Coupure réseau : la place est gardée 20 secondes, puis un **robot temporaire** (signalé à tous) joue jusqu'au retour du joueur. Enregistré comme « disconnect », pas comme abandon.
- Temps de réflexion écoulé : le serveur joue un coup légal à la place du joueur.
- `room:leave` en cours de partie : abandon enregistré, un robot reprend définitivement la place.
- Plus aucun humain connecté : la partie se met en pause, puis la table se ferme.
