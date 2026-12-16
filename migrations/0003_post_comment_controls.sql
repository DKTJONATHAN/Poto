ALTER TABLE posts ADD COLUMN comments_locked INTEGER NOT NULL DEFAULT 0 CHECK (comments_locked IN (0, 1));
