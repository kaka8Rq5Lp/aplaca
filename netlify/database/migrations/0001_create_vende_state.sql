CREATE TABLE vende_state (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO vende_state (id, payload)
VALUES (
  1,
  '{"products":[],"interests":[],"opportunities":[],"leads":[],"users":[],"sessions":[],"passwordResets":[]}'::jsonb
);
