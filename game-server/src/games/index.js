'use strict';
const { assertGameModule } = require('../core/gameContract');

const belote = { ...require('./belote'), bot: require('./belote/bot') };

/** Jeux disponibles. Coinche, tarot, bridge et poker viendront s'ajouter ici. */
const GAMES = { belote: assertGameModule(belote) };

module.exports = { GAMES, getGame: (id) => GAMES[id] || null };
