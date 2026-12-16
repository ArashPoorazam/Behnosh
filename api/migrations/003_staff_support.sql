INSERT INTO roles (id) VALUES ('staff');

ALTER TABLE admin_users
    ADD COLUMN display_name text NOT NULL DEFAULT '',
    ADD COLUMN permissions text[] NOT NULL DEFAULT '{}',
    ADD CONSTRAINT staff_permissions_known CHECK (
        permissions <@ ARRAY['inventory', 'orders', 'catalog', 'support']::text[]
    );

CREATE INDEX sessions_staff ON sessions (admin_id) WHERE admin_id IS NOT NULL;

CREATE TABLE support_conversations (
    id text PRIMARY KEY,
    session_id text NOT NULL UNIQUE REFERENCES sessions (id),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX support_inbox_recent ON support_conversations (updated_at DESC, id DESC);

CREATE TABLE support_messages (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    conversation_id text NOT NULL REFERENCES support_conversations (id),
    staff_id text REFERENCES admin_users (id),
    body text NOT NULL CHECK (char_length(body) <= 2000),
    image bytea CHECK (octet_length(image) BETWEEN 1 AND 2097152),
    CHECK (body <> '' OR image IS NOT NULL),
    request_key uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (conversation_id, request_key)
);

CREATE INDEX support_messages_history ON support_messages (conversation_id, id DESC);
CREATE INDEX support_messages_incoming ON support_messages (conversation_id, id DESC) WHERE staff_id IS NULL;

CREATE TABLE support_reads (
    staff_id text NOT NULL REFERENCES admin_users (id),
    conversation_id text NOT NULL REFERENCES support_conversations (id),
    message_id bigint NOT NULL REFERENCES support_messages (id),
    PRIMARY KEY (staff_id, conversation_id)
);
