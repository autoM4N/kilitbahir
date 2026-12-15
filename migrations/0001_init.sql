-- Kullanıcılar, oturumlar ve maç geçmişi (Cloudflare D1, SQLite).
-- Kişisel veri olarak yalnızca Google hesap kimliği (sub) ve oyuncunun seçtiği ad tutulur; e-posta saklanmaz.

CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  google_sub TEXT NOT NULL UNIQUE,
  name TEXT UNIQUE COLLATE NOCASE,          -- ilk girişte oyuncu seçer; o zamana dek NULL
  mu REAL NOT NULL DEFAULT 25,
  sigma REAL NOT NULL DEFAULT 8.333333333333334,
  games INTEGER NOT NULL DEFAULT 0,          -- dereceli maç sayısı
  wins INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  seen INTEGER NOT NULL
);
CREATE INDEX users_skill ON users (mu - 3 * sigma DESC);

-- Oturum: çerezde rastgele anahtar, burada yalnızca SHA-256 özeti (veritabanı sızsa da oturum çalınamaz).
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE matches (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL,
  size INTEGER NOT NULL,                     -- takım büyüklüğü (1–4)
  ranked INTEGER NOT NULL,
  winner INTEGER,                            -- 0, 1; NULL: sonuç yok (anlaşmazlık, süre doldu)
  started INTEGER NOT NULL,
  ended INTEGER NOT NULL
);

CREATE TABLE match_players (
  match_id INTEGER NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  team INTEGER NOT NULL,
  nat TEXT NOT NULL,
  won INTEGER NOT NULL,
  left_game INTEGER NOT NULL,
  pts_before INTEGER NOT NULL,
  pts_after INTEGER NOT NULL,
  PRIMARY KEY (match_id, user_id)
);
CREATE INDEX match_players_user ON match_players (user_id, match_id DESC);
