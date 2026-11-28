-- Catalogue des jeux (§01). Seule la belote est disponible au MVP ; les autres sont annoncés « Prochainement ».
INSERT INTO games (slug, name, description, min_players, max_players, bots_enabled, multiplayer_enabled, status, family, sort_order) VALUES
('belote',    'Belote',            'Belote classique à 4, contre des robots ou entre amis', 4, 4, 1, 1, 'available', 'cartes', 10),
('coinche',   'Coinche',           'Belote contrée avec enchères',                         4, 4, 0, 0, 'soon',      'cartes', 20),
('tarot',     'Tarot',             'Tarot à 3, 4 ou 5 joueurs',                            3, 5, 0, 0, 'soon',      'cartes', 30),
('bridge',    'Bridge',            'Bridge à 4 joueurs',                                   4, 4, 0, 0, 'soon',      'cartes', 40),
('poker',     'Poker',             'Texas Hold''em, jetons virtuels non convertibles',     2, 9, 0, 0, 'soon',      'cartes', 50),
('rami',      'Rami',              'Rami de 2 à 4 joueurs',                                2, 4, 0, 0, 'soon',      'cartes', 60),
('solitaire', 'Solitaire',         'Réussites et patiences',                               1, 1, 0, 0, 'soon',      'cartes', 70),
('echecs',    'Échecs',            'Échecs à 2 joueurs',                                   2, 2, 0, 0, 'soon',      'societe', 80),
('dames',     'Dames',             'Dames à 2 joueurs',                                    2, 2, 0, 0, 'soon',      'societe', 90),
('yams',      'Yam''s',            'Jeu de dés',                                           1, 6, 0, 0, 'soon',      'societe', 100)
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description), status = VALUES(status), sort_order = VALUES(sort_order);

INSERT INTO game_rulesets (game_id, code, name, settings, is_default)
SELECT id, 'belote-classique-1', 'Belote classique (règlement Ludizy v1)',
       JSON_OBJECT('prise', '2 tours', 'objectifs', JSON_ARRAY(501, 1000), 'partenaire_maitre', 'libre',
                   'surcoupe', 'obligatoire', 'sous_coupe', 'obligatoire', 'monter_atout', 'obligatoire',
                   'belote_rebelote', 20, 'dix_de_der', 10, 'capot', 250, 'litige', 'reporte', 'annonces', 'non'), 1
FROM games WHERE slug = 'belote'
ON DUPLICATE KEY UPDATE name = VALUES(name), settings = VALUES(settings);
