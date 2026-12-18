PRAGMA foreign_keys = ON;

CREATE TABLE users (
    id              INTEGER PRIMARY KEY,
    email           TEXT NOT NULL UNIQUE,
    password_hash   TEXT NOT NULL

);

CREATE TABLE applications (
    id              INTEGER PRIMARY KEY,
    user_id         INTEGER NOT NULL REFERENCES users(id),
    company         TEXT NOT NULL,
    role            TEXT NOT NULL,
    status          TEXT NOT NULL DEFAULT 'applied'
                    CHECK (status IN ('applied','interview','offer','rejected')),
    applied_on      DATE NOT NULL,
    notes           TEXT

);
CREATE TABLE status_history (
  id             INTEGER PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  status         TEXT NOT NULL
                 CHECK (status IN ('applied','interview','offer','rejected')),
  changed_at     TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);