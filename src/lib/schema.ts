export const SCHEMA_SQL = `
SELECT pg_advisory_xact_lock(727001);

CREATE TABLE IF NOT EXISTS users (
  id    text PRIMARY KEY,
  name  text NOT NULL,
  email text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS documents (
  id         text PRIMARY KEY,
  owner_id   text NOT NULL REFERENCES users(id),
  title      text NOT NULL,
  content    text NOT NULL DEFAULT '',
  version    integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS documents_owner_idx ON documents(owner_id);

CREATE TABLE IF NOT EXISTS document_shares (
  document_id text NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id     text NOT NULL REFERENCES users(id),
  role        text NOT NULL CHECK (role IN ('viewer', 'editor')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (document_id, user_id)
);
CREATE INDEX IF NOT EXISTS document_shares_user_idx ON document_shares(user_id);
`;

// One statement, so the sample documents are created only alongside new users.
// Restarting never brings back a sample document that someone deleted.
export const SEED_SQL = `
WITH new_users AS (
  INSERT INTO users (id, name, email) VALUES
    ('alice', 'Alice Chen', 'alice@example.com'),
    ('bob', 'Bob Martinez', 'bob@example.com'),
    ('carol', 'Carol Osei', 'carol@example.com')
  ON CONFLICT DO NOTHING
  RETURNING id
), new_documents AS (
  INSERT INTO documents (id, owner_id, title, content)
  SELECT d.id, d.owner_id, d.title, d.content
  FROM (VALUES
    ('5b0c1a52-7d0e-4a53-9c55-0d4b8a1f0001', 'alice', 'Q1 launch plan',
     '<h1>Q1 launch plan</h1><p>Alice owns this document. <strong>Bob can edit it</strong> and <em>Carol can only view it</em>.</p><h2>Before launch</h2><ol><li><p>Confirm scope with design</p></li><li><p>Run the beta with five teams</p></li><li><p>Publish the help guide</p></li></ol>'),
    ('5b0c1a52-7d0e-4a53-9c55-0d4b8a1f0002', 'bob', 'Interview notes',
     '<h2>Interview notes</h2><p>Bob owns this document and has not shared it with anyone.</p><ul><li><p>Teams lose track of the latest draft</p></li><li><p>Most drafts start in Word</p></li></ul>')
  ) AS d(id, owner_id, title, content)
  JOIN new_users u ON u.id = d.owner_id
  RETURNING id
)
INSERT INTO document_shares (document_id, user_id, role)
SELECT n.id, s.user_id, s.role
FROM new_documents n
JOIN (VALUES
  ('5b0c1a52-7d0e-4a53-9c55-0d4b8a1f0001', 'bob', 'editor'),
  ('5b0c1a52-7d0e-4a53-9c55-0d4b8a1f0001', 'carol', 'viewer')
) AS s(document_id, user_id, role) ON s.document_id = n.id;
`;
