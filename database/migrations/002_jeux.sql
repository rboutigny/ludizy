-- Ludizy : catalogue, tables, parties, distribution vérifiable, statistiques (§06, §07, §09, §13, §17)

CREATE TABLE games (
  id                  SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  slug                VARCHAR(30) NOT NULL,
  name                VARCHAR(60) NOT NULL,
  description         VARCHAR(255) NULL,
  image               VARCHAR(255) NULL,
  min_players         TINYINT UNSIGNED NOT NULL,
  max_players         TINYINT UNSIGNED NOT NULL,
  bots_enabled        TINYINT(1) NOT NULL DEFAULT 0,
  multiplayer_enabled TINYINT(1) NOT NULL DEFAULT 0,
  status              ENUM('available','soon','hidden') NOT NULL DEFAULT 'soon',
  family              ENUM('cartes','societe') NOT NULL DEFAULT 'cartes',
  sort_order          SMALLINT NOT NULL DEFAULT 100,
  UNIQUE KEY uq_games_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE game_rulesets (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  game_id    SMALLINT UNSIGNED NOT NULL,
  code       VARCHAR(40) NOT NULL,
  name       VARCHAR(80) NOT NULL,
  settings   JSON NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_rulesets_code (code),
  CONSTRAINT fk_rulesets_game FOREIGN KEY (game_id) REFERENCES games(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE game_rooms (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code         VARCHAR(16) NOT NULL,
  game_id      SMALLINT UNSIGNED NOT NULL,
  host_user_id BIGINT UNSIGNED NULL,
  name         VARCHAR(40) NOT NULL,
  mode         ENUM('training','public','private') NOT NULL,
  level        ENUM('debutant','intermediaire','expert') NOT NULL,
  target       SMALLINT UNSIGNED NOT NULL,
  think_time   SMALLINT UNSIGNED NOT NULL,
  chat_mode    ENUM('free','quick','off') NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at    DATETIME NULL,
  UNIQUE KEY uq_rooms_code (code),
  CONSTRAINT fk_rooms_game FOREIGN KEY (game_id) REFERENCES games(id),
  CONSTRAINT fk_rooms_host FOREIGN KEY (host_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Invitations par lien : seul le hachage du jeton est conservé.
CREATE TABLE room_invites (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  room_id    BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  created_by BIGINT UNSIGNED NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_invites_token (token_hash),
  CONSTRAINT fk_invites_room FOREIGN KEY (room_id) REFERENCES game_rooms(id) ON DELETE CASCADE,
  CONSTRAINT fk_invites_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE game_matches (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  game_id    SMALLINT UNSIGNED NOT NULL,
  room_id    BIGINT UNSIGNED NULL,
  ruleset_id INT UNSIGNED NULL,
  game_mode  ENUM('training','public','private') NOT NULL,
  with_bots  TINYINT(1) NOT NULL DEFAULT 0,
  status     ENUM('playing','finished','aborted') NOT NULL DEFAULT 'playing',
  settings   JSON NULL,
  result     JSON NULL,
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at   DATETIME NULL,
  KEY ix_matches_started (started_at),
  CONSTRAINT fk_matches_game FOREIGN KEY (game_id) REFERENCES games(id),
  CONSTRAINT fk_matches_room FOREIGN KEY (room_id) REFERENCES game_rooms(id) ON DELETE SET NULL,
  CONSTRAINT fk_matches_ruleset FOREIGN KEY (ruleset_id) REFERENCES game_rulesets(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE game_match_players (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  match_id     BIGINT UNSIGNED NOT NULL,
  seat         TINYINT UNSIGNED NOT NULL,
  team         TINYINT UNSIGNED NOT NULL,
  user_id      BIGINT UNSIGNED NULL,
  display_name VARCHAR(20) NOT NULL,
  is_bot       TINYINT(1) NOT NULL DEFAULT 0,
  bot_level    VARCHAR(16) NULL,
  is_guest     TINYINT(1) NOT NULL DEFAULT 0,
  substituted  TINYINT(1) NOT NULL DEFAULT 0,
  outcome      ENUM('win','loss','abandon') NULL,
  final_score  INT NULL,
  UNIQUE KEY uq_match_seat (match_id, seat),
  KEY ix_match_players_user (user_id),
  CONSTRAINT fk_mp_match FOREIGN KEY (match_id) REFERENCES game_matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_mp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE game_rounds (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  match_id    BIGINT UNSIGNED NOT NULL,
  deal_no     SMALLINT UNSIGNED NOT NULL,
  taker_seat  TINYINT UNSIGNED NULL,
  trump       CHAR(1) NULL,
  points_team0 SMALLINT NOT NULL DEFAULT 0,
  points_team1 SMALLINT NOT NULL DEFAULT 0,
  result      JSON NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_rounds_match (match_id, deal_no),
  CONSTRAINT fk_rounds_match FOREIGN KEY (match_id) REFERENCES game_matches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Distribution vérifiable : l'engagement est enregistré avant la donne, la graine après.
CREATE TABLE shuffle_commitments (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  match_id     BIGINT UNSIGNED NOT NULL,
  deal_no      SMALLINT UNSIGNED NOT NULL,
  protocol     VARCHAR(32) NOT NULL,
  context      VARCHAR(190) NOT NULL,
  commitment   CHAR(64) NOT NULL,
  seed         CHAR(64) NULL,
  deck         VARCHAR(255) NULL,
  committed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revealed_at  DATETIME NULL,
  UNIQUE KEY uq_shuffle_context (context),
  KEY ix_shuffle_commitment (commitment),
  CONSTRAINT fk_shuffle_match FOREIGN KEY (match_id) REFERENCES game_matches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Journal séquencé des actions (reprise, replay, contestation).
CREATE TABLE game_actions (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  match_id   BIGINT UNSIGNED NOT NULL,
  seq        INT UNSIGNED NOT NULL,
  seat       TINYINT UNSIGNED NOT NULL,
  actor      ENUM('human','bot','substitute','timeout') NOT NULL,
  action     JSON NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_actions_seq (match_id, seq),
  CONSTRAINT fk_actions_match FOREIGN KEY (match_id) REFERENCES game_matches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE game_results (
  match_id    BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  winner_team TINYINT UNSIGNED NULL,
  score_team0 INT NOT NULL,
  score_team1 INT NOT NULL,
  deals       SMALLINT UNSIGNED NOT NULL,
  aborted     TINYINT(1) NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_results_match FOREIGN KEY (match_id) REFERENCES game_matches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Statistiques séparées : entraînement (contre robots) et parties entre humains.
CREATE TABLE user_game_stats (
  user_id        BIGINT UNSIGNED NOT NULL,
  game_id        SMALLINT UNSIGNED NOT NULL,
  mode           ENUM('training','human') NOT NULL,
  played         INT UNSIGNED NOT NULL DEFAULT 0,
  won            INT UNSIGNED NOT NULL DEFAULT 0,
  lost           INT UNSIGNED NOT NULL DEFAULT 0,
  abandoned      INT UNSIGNED NOT NULL DEFAULT 0,
  current_streak INT UNSIGNED NOT NULL DEFAULT 0,
  best_streak    INT UNSIGNED NOT NULL DEFAULT 0,
  capots         INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, game_id, mode),
  CONSTRAINT fk_stats_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_stats_game FOREIGN KEY (game_id) REFERENCES games(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
