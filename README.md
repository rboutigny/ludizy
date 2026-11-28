# Ludizy : socle du MVP

Plateforme de jeux de cartes en ligne, gratuite, sans jetons et sans téléchargement. Ce dépôt contient le premier lot du cahier des charges V1.1 : comptes membres et belote multijoueur.

## Ce qui fonctionne

| Domaine | Contenu |
|---|---|
| Site (PHP) | Accueil, catalogue (jeux à venir marqués « Prochainement »), règles, aide, classement, profil public |
| Membres | Inscription (pseudo, e-mail, mot de passe 12 caractères, date de naissance, CGU non précochées, consentement marketing séparé, niveau), confirmation par e-mail, connexion par pseudo ou e-mail, « rester connecté », mot de passe oublié, limitation des tentatives |
| Mon compte | Avatar, niveau, préférences d'accessibilité et de confidentialité, mot de passe, export des données, suppression (anonymisation) |
| Belote | Moteur autoritaire côté serveur, 501 ou 1 000 points, robots débutant / intermédiaire / expert |
| Jeu | Entraînement contre 3 robots (sans compte), partie rapide par niveau, tables publiques ou privées, invitation par lien (24 h, révocable), chat (messages rapides ou libres, anti-spam), signalement |
| Équité | Distribution vérifiable (engagement SHA-256 avant la donne, graine révélée après), vérificateur dans le navigateur |
| Fiabilité | Actions séquencées et idempotentes, reconnexion avec robot temporaire identifié, abandon distingué de la déconnexion |
| Confort | Mode confort (grandes cartes, textes agrandis, contraste, repère texte des couleurs, animations coupées) |
| Statistiques | Parties, victoires, séries, capots, abandons ; entraînement et parties entre humains séparés |
| Administration | Premier tableau de bord (`/admin/`, rôle admin) |

## Arborescence

```
public/        Pages publiques : index.php (point d'entrée), assets CSS/JS/images
app/           Contrôleurs, modèles, services, vues, configuration (hors du web)
admin/         Administration (routes protégées)
game-server/   Serveur de jeu Node.js + Socket.IO (core, rooms, games/belote)
database/      Migrations versionnées et données de référence
emails/        Modèles des e-mails
tests/         Tests PHP ; les tests du moteur sont dans game-server/tests
documentation/ Architecture, protocole temps réel, distribution vérifiable, installation
storage/       Journaux et e-mails de développement (non publiés)
```

## Démarrer en local

Prérequis : PHP 8.2+, MySQL 8 ou MariaDB 10.6+, Node.js 20.12+.

```bash
# 1. Base de données
mysql -uroot -e "CREATE DATABASE ludizy CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
cp app/config/config.example.php app/config/config.php   # puis remplir (env: development, mail.driver: log)
php database/migrate.php

# 2. Serveur de jeu
cd game-server && npm install && cp .env.example .env    # même GAME_TOKEN_SECRET que dans config.php
npm start

# 3. Site
php -S localhost:8000 -t public public/index.php
```

Ouvrir http://localhost:8000. En développement, les e-mails sont écrits dans `storage/mails/`.

## Tests

```bash
cd game-server && npm test      # moteur, robots, distribution vérifiable, multijoueur réel
php tests/php/run.php           # jetons de jeu PHP ↔ Node, validations
```

## Documentation

- [Architecture](documentation/architecture.md)
- [Protocole temps réel](documentation/protocole-temps-reel.md)
- [Distribution vérifiable](documentation/distribution-verifiable.md)
- [Règles de belote retenues et décisions à valider](documentation/regles-belote.md)
- [Installation sur le VPS OVH](documentation/installation-vps.md)
