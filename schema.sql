-- Esquema de la base de datos D1 para la votación.
-- Un voto por persona (voter_id) y sitio (place_id). value = 'yes' | 'no'.
CREATE TABLE IF NOT EXISTS votes (
  voter_id   TEXT NOT NULL,
  place_id   TEXT NOT NULL,
  value      TEXT NOT NULL CHECK (value IN ('yes','no')),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (voter_id, place_id)
);

CREATE INDEX IF NOT EXISTS idx_votes_place ON votes(place_id);

CREATE TABLE IF NOT EXISTS itinerary_days (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date_str TEXT,
  created_by TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS itinerary_plans (
  id TEXT PRIMARY KEY,
  day_id TEXT NOT NULL,
  time_slot TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_plans_day ON itinerary_plans(day_id);
