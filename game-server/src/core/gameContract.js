'use strict';
/**
 * Contrat commun des modules de jeu (cahier des charges §12).
 * Chaque jeu (belote, coinche, tarot, bridge, poker…) expose :
 *
 *   meta                      { id, name, minPlayers, maxPlayers, rulesetVersion }
 *   init(settings)            → état initial (aucune carte distribuée)
 *   needsDeal(state)          → true si la table doit fournir un paquet mélangé
 *   deal(state, deck)         → événements ; le paquet vient de la distribution vérifiable
 *   legalActions(state, seat) → actions autorisées pour ce siège
 *   applyAction(state, seat, action) → événements publics ; lève IllegalAction si refusée
 *   publicState(state)        → ce que tout le monde voit (jamais de cartes cachées)
 *   privateState(state, seat) → état public + main + actions autorisées du siège
 *   isOver(state), result(state)
 *   canonicalDeck()           → paquet de référence avant mélange
 *   bot.chooseAction(view, level) → action d'un robot, à partir de privateState uniquement
 */
const REQUIRED = ['init', 'needsDeal', 'deal', 'legalActions', 'applyAction', 'publicState', 'privateState', 'isOver', 'result', 'canonicalDeck'];

function assertGameModule(mod) {
  for (const k of REQUIRED) if (typeof mod[k] !== 'function') throw new Error(`Module de jeu incomplet : ${k} manquant`);
  if (!mod.meta || !mod.meta.id) throw new Error('Module de jeu sans meta.id');
  if (!mod.bot || typeof mod.bot.chooseAction !== 'function') throw new Error('Module de jeu sans robot');
  return mod;
}

module.exports = { assertGameModule };
