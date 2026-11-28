# Installation sur le VPS OVH

Hypothèse : VPS Ubuntu 24.04 (cahier des charges §19 : 4 vCPU, 8 Go, 80-100 Go SSD), domaine `ludizy.com` pointé vers le VPS. Ces étapes sont à faire par la personne qui administre le serveur ; rien n'a été configuré automatiquement.

## 1. Logiciels

```bash
sudo apt update && sudo apt install -y nginx mariadb-server php8.3-fpm php8.3-mysql php8.3-mbstring php8.3-intl certbot python3-certbot-nginx git
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
```

## 2. Code et base

```bash
sudo mkdir -p /var/www/ludizy && sudo chown $USER /var/www/ludizy
git clone <adresse du dépôt GitHub> /var/www/ludizy
sudo mysql -e "CREATE DATABASE ludizy CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  CREATE USER 'ludizy_web'@'localhost' IDENTIFIED BY '<mot de passe 1>';
  GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON ludizy.* TO 'ludizy_web'@'localhost';
  CREATE USER 'ludizy_jeu'@'localhost' IDENTIFIED BY '<mot de passe 2>';
  GRANT SELECT, INSERT, UPDATE ON ludizy.* TO 'ludizy_jeu'@'localhost';"
cd /var/www/ludizy
cp app/config/config.example.php app/config/config.php   # remplir : base, SMTP OVH, token_secret (openssl rand -hex 32)
php database/migrate.php
sudo chown -R www-data storage
cd game-server && npm ci --omit=dev && cp .env.example .env   # même GAME_TOKEN_SECRET, utilisateur ludizy_jeu
```

## 3. Serveur de jeu (systemd)

`/etc/systemd/system/ludizy-jeu.service` :

```ini
[Unit]
Description=Ludizy - serveur de jeu
After=network.target mariadb.service

[Service]
WorkingDirectory=/var/www/ludizy/game-server
ExecStart=/usr/bin/node src/index.js
Restart=always
User=www-data
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now ludizy-jeu
```

## 4. Nginx

`/etc/nginx/sites-available/ludizy` :

```nginx
server {
    server_name ludizy.com www.ludizy.com ludizy.fr www.ludizy.fr;
    root /var/www/ludizy/public;
    index index.php;

    # ludizy.fr et ludizy.com sans www redirigent vers https://www.ludizy.com
    if ($host != "www.ludizy.com") { return 301 https://www.ludizy.com$request_uri; }

    location /socket.io/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 120s;
    }
    location /assets/ { expires 30d; add_header Cache-Control "public"; }
    location / { try_files $uri /index.php$is_args$args; }
    location = /index.php {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
    }
    location ~ /\. { deny all; }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/ludizy /etc/nginx/sites-enabled/ && sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d ludizy.com -d www.ludizy.com -d ludizy.fr -d www.ludizy.fr
```

Dans `config.php` : `game_server.public_url = https://www.ludizy.com` (Nginx relaie `/socket.io/`). Dans `.env` : `ALLOWED_ORIGINS=https://www.ludizy.com`.

## 5. Premier administrateur

Créer son compte sur le site, confirmer l'e-mail, puis :

```bash
php database/creer-admin.php <pseudo>
```

## 6. Sauvegardes

Sauvegarde quotidienne externe de la base (`mysqldump --single-transaction ludizy`) et de `app/config/config.php` ; tester la restauration. Prévoir un environnement de test séparé de la production.
