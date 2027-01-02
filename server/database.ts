import 'dotenv/config';
import { createHash } from 'node:crypto';
import { Pool } from 'pg';

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 30_000,
});

pool.on('error', () => {
  console.error('An idle PostgreSQL connection failed.');
});

export async function migrateDatabase(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [82_731_991]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const migrationVersion = '001_users';
    const existing = await client.query('SELECT version FROM schema_migrations WHERE version = $1', [migrationVersion]);
    if (existing.rowCount === 0) {
      await client.query(`
        CREATE TABLE users (
          id UUID PRIMARY KEY,
          email VARCHAR(254) NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [migrationVersion]);
    }

    const conversationMigration = '002_conversations';
    const conversationMigrationResult = await client.query(
      'SELECT version FROM schema_migrations WHERE version = $1',
      [conversationMigration],
    );
    if (conversationMigrationResult.rowCount === 0) {
      await client.query(`
        CREATE TABLE conversations (
          id UUID PRIMARY KEY,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          topic_id TEXT NOT NULL,
          level TEXT NOT NULL,
          title VARCHAR(60) NOT NULL,
          title_custom BOOLEAN NOT NULL DEFAULT FALSE,
          status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
          summary JSONB,
          consecutive_off_topic SMALLINT NOT NULL DEFAULT 0 CHECK (consecutive_off_topic BETWEEN 0 AND 2),
          version INTEGER NOT NULL DEFAULT 0,
          next_sequence INTEGER NOT NULL DEFAULT 1,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      await client.query(`
        CREATE TABLE conversation_messages (
          id UUID PRIMARY KEY,
          conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
          sequence INTEGER NOT NULL,
          role TEXT NOT NULL CHECK (role IN ('learner', 'tutor')),
          content JSONB NOT NULL,
          is_in_scope BOOLEAN,
          request_id UUID,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE (conversation_id, sequence)
        )
      `);
      await client.query(`
        CREATE TABLE conversation_translations (
          id UUID PRIMARY KEY,
          message_id UUID NOT NULL REFERENCES conversation_messages(id) ON DELETE CASCADE,
          source_field TEXT NOT NULL,
          source_text TEXT NOT NULL CHECK (char_length(source_text) BETWEEN 1 AND 2000),
          translation TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE (message_id, source_field, source_text)
        )
      `);
      await client.query('CREATE INDEX conversations_user_activity_idx ON conversations (user_id, updated_at DESC)');
      await client.query('CREATE INDEX conversation_messages_order_idx ON conversation_messages (conversation_id, sequence)');
      await client.query(`
        CREATE UNIQUE INDEX conversation_messages_request_idx
        ON conversation_messages (conversation_id, request_id)
        WHERE role = 'learner' AND request_id IS NOT NULL
      `);
      await client.query('CREATE INDEX conversation_translations_message_idx ON conversation_translations (message_id, created_at)');
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [conversationMigration]);
    }

    const translationHashMigration = '003_translation_cache_hash';
    const translationHashResult = await client.query(
      'SELECT version FROM schema_migrations WHERE version = $1',
      [translationHashMigration],
    );
    if (translationHashResult.rowCount === 0) {
      await client.query('ALTER TABLE conversation_translations ADD COLUMN source_hash CHAR(64)');
      const translations = await client.query<{ id: string; source_text: string }>(
        'SELECT id, source_text FROM conversation_translations',
      );
      for (const translation of translations.rows) {
        const sourceHash = createHash('sha256').update(translation.source_text).digest('hex');
        await client.query(
          'UPDATE conversation_translations SET source_hash = $2 WHERE id = $1',
          [translation.id, sourceHash],
        );
      }
      await client.query('ALTER TABLE conversation_translations ALTER COLUMN source_hash SET NOT NULL');
      await client.query(`
        ALTER TABLE conversation_translations
        DROP CONSTRAINT IF EXISTS conversation_translations_message_id_source_field_source_text_key
      `);
      await client.query(`
        ALTER TABLE conversation_translations
        ADD CONSTRAINT conversation_translations_message_source_hash_key
        UNIQUE (message_id, source_field, source_hash)
      `);
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [translationHashMigration]);
    }

    const googleAuthenticationMigration = '004_google_authentication';
    const googleAuthenticationResult = await client.query(
      'SELECT version FROM schema_migrations WHERE version = $1',
      [googleAuthenticationMigration],
    );
    if (googleAuthenticationResult.rowCount === 0) {
      await client.query('ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL');
      await client.query('ALTER TABLE users ADD COLUMN google_sub VARCHAR(255)');
      await client.query('CREATE UNIQUE INDEX users_google_sub_unique_idx ON users (google_sub) WHERE google_sub IS NOT NULL');
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [googleAuthenticationMigration]);
    }

    const googleSubConstraintMigration = '005_google_sub_constraint';
    const googleSubConstraintResult = await client.query(
      'SELECT version FROM schema_migrations WHERE version = $1',
      [googleSubConstraintMigration],
    );
    if (googleSubConstraintResult.rowCount === 0) {
      await client.query('DROP INDEX IF EXISTS users_google_sub_unique_idx');
      await client.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conname = 'users_google_sub_unique' AND conrelid = 'users'::regclass
          ) THEN
            ALTER TABLE users ADD CONSTRAINT users_google_sub_unique UNIQUE (google_sub);
          END IF;
        END
        $$
      `);
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [googleSubConstraintMigration]);
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
