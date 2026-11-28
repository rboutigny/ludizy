'use strict';
/** Point d'entrée : `npm start` (ou le service systemd décrit dans documentation/installation-vps.md). */
const path = require('path');
try { process.loadEnvFile(path.join(__dirname, '..', '.env')); } catch { /* pas de fichier .env : variables du système */ }
const config = require('./config');
const { createGameServer } = require('./server');

const server = createGameServer(config);
server.listen().then((addr) => {
  console.log(`[ludizy] serveur de jeu à l'écoute sur ${addr.address}:${addr.port}${config.db ? ' (base de données active)' : ' (sans base de données)'}`);
});

const stop = async () => {
  console.log('[ludizy] arrêt…');
  await server.persistence.flush();
  await server.close();
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
