-- FINN AI: proposed first schema (SQLite, WAL mode). Times are UTC ISO-8601 text.
PRAGMA foreign_keys = ON;

CREATE TABLE users (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
  totp_secret_enc BLOB, created_at TEXT NOT NULL);
CREATE TABLE devices (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), name TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('web','windows','android')),
  status TEXT NOT NULL CHECK (status IN ('pending','approved','revoked')), last_seen_at TEXT);
CREATE TABLE sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
  device_id TEXT NOT NULL REFERENCES devices(id), token_hash TEXT UNIQUE NOT NULL,
  expires_at TEXT NOT NULL, revoked_at TEXT);
CREATE TABLE login_history (id INTEGER PRIMARY KEY, username TEXT, device_id TEXT, success INTEGER NOT NULL,
  address TEXT, at TEXT NOT NULL);

CREATE TABLE conversations (id TEXT PRIMARY KEY, title TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE messages (id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant','tool')), content TEXT NOT NULL,
  model TEXT, device_id TEXT REFERENCES devices(id), created_at TEXT NOT NULL);
CREATE INDEX messages_by_conversation ON messages(conversation_id, created_at);

CREATE TABLE memories (id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('preference','fact','project','instruction')),
  content TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('suggested','approved')),
  source_message_id TEXT REFERENCES messages(id) ON DELETE SET NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
-- Embeddings can always be rebuilt from memories.content. sqlite-vec indexes them.
CREATE TABLE memory_embeddings (memory_id TEXT PRIMARY KEY REFERENCES memories(id) ON DELETE CASCADE,
  model TEXT NOT NULL, dimensions INTEGER NOT NULL, vector BLOB NOT NULL);

CREATE TABLE providers (id TEXT PRIMARY KEY, kind TEXT NOT NULL, base_url TEXT, is_cloud INTEGER NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0, secret_ref TEXT);          -- name of the key in Windows Credential Manager
CREATE TABLE model_roles (role TEXT NOT NULL, priority INTEGER NOT NULL, provider_id TEXT NOT NULL REFERENCES providers(id),
  model TEXT NOT NULL, params_json TEXT NOT NULL DEFAULT '{}', PRIMARY KEY (role, priority));  -- priority gives fallback

CREATE TABLE skills (id TEXT PRIMARY KEY, name TEXT NOT NULL, version TEXT NOT NULL, description TEXT NOT NULL,
  input_schema TEXT NOT NULL, output_schema TEXT NOT NULL, permissions TEXT NOT NULL, dependencies TEXT NOT NULL DEFAULT '[]',
  risk TEXT NOT NULL CHECK (risk IN ('read','write','high')),
  status TEXT NOT NULL CHECK (status IN ('enabled','disabled','broken')));
CREATE TABLE workflows (id TEXT PRIMARY KEY, name TEXT NOT NULL, definition TEXT NOT NULL, version INTEGER NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0, trigger_json TEXT NOT NULL);
CREATE TABLE tasks (id TEXT PRIMARY KEY, parent_id TEXT REFERENCES tasks(id), workflow_id TEXT REFERENCES workflows(id),
  conversation_id TEXT REFERENCES conversations(id), profile TEXT NOT NULL, goal TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued','running','waiting_approval','done','failed','cancelled')),
  result TEXT, error TEXT, created_at TEXT NOT NULL, finished_at TEXT);
CREATE TABLE task_steps (id TEXT PRIMARY KEY, task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  position INTEGER NOT NULL, skill_id TEXT REFERENCES skills(id), input TEXT, output TEXT, attempt INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL, started_at TEXT, finished_at TEXT, UNIQUE (task_id, position, attempt));
CREATE TABLE approvals (id TEXT PRIMARY KEY, step_id TEXT NOT NULL REFERENCES task_steps(id) ON DELETE CASCADE,
  summary TEXT NOT NULL, action_hash TEXT NOT NULL,              -- approval is valid only for this exact action
  decision TEXT NOT NULL DEFAULT 'pending' CHECK (decision IN ('pending','approved','denied','expired')),
  decided_by_device TEXT REFERENCES devices(id), decided_at TEXT);

CREATE TABLE audit_log (id INTEGER PRIMARY KEY, at TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL,
  target TEXT, outcome TEXT NOT NULL, detail_json TEXT);
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_log BEGIN SELECT RAISE(ABORT,'audit log is append-only'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_log BEGIN SELECT RAISE(ABORT,'audit log is append-only'); END;
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE backups (id TEXT PRIMARY KEY, path TEXT NOT NULL, sha256 TEXT NOT NULL, verified_at TEXT, created_at TEXT NOT NULL);
