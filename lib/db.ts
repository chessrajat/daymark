import { Pool } from "pg";
import { createHash } from "node:crypto";
const schema = `
        CREATE TABLE IF NOT EXISTS habits (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          name text NOT NULL, icon text NOT NULL,
          unit text, goal double precision NOT NULL CHECK (goal > 0),
          started date NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS habit_entries (
          habit_id uuid NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
          day date NOT NULL, amount double precision NOT NULL CHECK (amount >= 0),
          PRIMARY KEY (habit_id, day)
        );
        CREATE TABLE IF NOT EXISTS projects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, description text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS teams (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL);
        CREATE TABLE IF NOT EXISTS members (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, team_id uuid REFERENCES teams(id));
        CREATE TABLE IF NOT EXISTS member_accounts (member_id uuid PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE, username text NOT NULL, password_hash text NOT NULL, credential_version uuid NOT NULL DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now());
        CREATE UNIQUE INDEX IF NOT EXISTS member_accounts_username_unique ON member_accounts (lower(username));
        CREATE TABLE IF NOT EXISTS tasks (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id uuid NOT NULL REFERENCES projects(id), title text NOT NULL, description text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'To do' CHECK (status IN ('To do','In progress','Blocked','Under verification','Completed','Dropped')), priority text NOT NULL DEFAULT 'Medium', member_id uuid REFERENCES members(id), team_id uuid REFERENCES teams(id), assigned_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS modules (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE, name text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(id,project_id));
        ALTER TABLE projects ADD COLUMN IF NOT EXISTS position integer;
        ALTER TABLE modules ADD COLUMN IF NOT EXISTS position integer;
        WITH ranked AS (SELECT id, row_number() OVER (ORDER BY created_at,id)::integer AS position FROM projects)
          UPDATE projects p SET position=r.position FROM ranked r WHERE p.id=r.id AND p.position IS NULL;
        WITH ranked AS (SELECT id, row_number() OVER (PARTITION BY project_id ORDER BY created_at,id)::integer AS position FROM modules)
          UPDATE modules m SET position=r.position FROM ranked r WHERE m.id=r.id AND m.position IS NULL;
        ALTER TABLE projects ALTER COLUMN position SET NOT NULL;
        ALTER TABLE modules ALTER COLUMN position SET NOT NULL;
        ALTER TABLE tasks ADD COLUMN IF NOT EXISTS module_id uuid;
        ALTER TABLE tasks ADD COLUMN IF NOT EXISTS target_date date;
        ALTER TABLE tasks ADD COLUMN IF NOT EXISTS dependency_reason text;
        ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_status_check;
        ALTER TABLE tasks ADD CONSTRAINT tasks_status_check CHECK (status IN ('To do','In progress','Blocked','Dependent','Under verification','Completed','Dropped'));
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='tasks_module_project_fk' AND conrelid='tasks'::regclass) THEN
            ALTER TABLE tasks ADD CONSTRAINT tasks_module_project_fk FOREIGN KEY(module_id,project_id) REFERENCES modules(id,project_id);
          END IF;
        END $$;
        CREATE INDEX IF NOT EXISTS tasks_module_idx ON tasks(module_id);
        CREATE INDEX IF NOT EXISTS modules_project_idx ON modules(project_id);
        CREATE TABLE IF NOT EXISTS my_days (task_id uuid REFERENCES tasks(id) ON DELETE CASCADE, day date NOT NULL, PRIMARY KEY(task_id, day));
        ALTER TABLE my_days ADD COLUMN IF NOT EXISTS position integer;
        ALTER TABLE my_days ADD COLUMN IF NOT EXISTS entry_kind text NOT NULL DEFAULT 'planned'
          CHECK (entry_kind IN ('planned', 'removed', 'order'));
        CREATE INDEX IF NOT EXISTS my_days_day_idx ON my_days(day);
        CREATE TABLE IF NOT EXISTS attachments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, name text NOT NULL, content bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS task_series (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
          module_id uuid REFERENCES modules(id) ON DELETE SET NULL,
          member_id uuid REFERENCES members(id) ON DELETE SET NULL,
          team_id uuid REFERENCES teams(id) ON DELETE SET NULL,
          title text NOT NULL, description text NOT NULL, priority text NOT NULL,
          rule jsonb NOT NULL, zone text NOT NULL, anchor date NOT NULL, next_day date NOT NULL,
          paused boolean NOT NULL DEFAULT false, stopped boolean NOT NULL DEFAULT false
        );
        ALTER TABLE tasks ADD COLUMN IF NOT EXISTS series_id uuid REFERENCES task_series(id);
        ALTER TABLE tasks ADD COLUMN IF NOT EXISTS occurrence_day date;
        ALTER TABLE tasks ADD COLUMN IF NOT EXISTS occurrence_outcome text CHECK (occurrence_outcome IN ('Missed','Skipped'));
        CREATE UNIQUE INDEX IF NOT EXISTS task_occurrence_idx ON tasks(series_id, occurrence_day);
        CREATE TABLE IF NOT EXISTS task_dependencies (
          task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
          prerequisite_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
          PRIMARY KEY(task_id, prerequisite_id), CHECK(task_id <> prerequisite_id)
        );
        CREATE INDEX IF NOT EXISTS task_dependencies_reverse ON task_dependencies(prerequisite_id);
        CREATE TABLE IF NOT EXISTS events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, kind text NOT NULL, message text NOT NULL, attachment_id uuid REFERENCES attachments(id), created_at timestamptz NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS event_attachments (event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE, attachment_id uuid NOT NULL REFERENCES attachments(id) ON DELETE CASCADE, PRIMARY KEY(event_id, attachment_id));
        CREATE TABLE IF NOT EXISTS notes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, body text NOT NULL DEFAULT '', is_question boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS note_attachments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), note_id uuid NOT NULL REFERENCES notes(id) ON DELETE CASCADE, name text NOT NULL, content bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS quote_images (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          position bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
          name text NOT NULL,
          content bytea NOT NULL
        );
        CREATE TABLE IF NOT EXISTS quote_rotation (
          singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
          position bigint,
          expires_at timestamptz
        );
        INSERT INTO quote_rotation (singleton) VALUES (true) ON CONFLICT DO NOTHING;
        CREATE INDEX IF NOT EXISTS note_attachments_note_idx ON note_attachments(note_id);
        CREATE INDEX IF NOT EXISTS events_task_idx ON events(task_id, created_at);
        CREATE INDEX IF NOT EXISTS tasks_project_idx ON tasks(project_id);
      `;
// A changed schema gets a new initialization promise after development hot reload.
const schemaKey = createHash("sha256").update(schema).digest("hex");
const globalDb = globalThis as unknown as {
  pool?: Pool;
  schemaReady?: Map<string, Promise<void>>;
};
export const pool = (globalDb.pool ??= new Pool({
  connectionString: process.env.DATABASE_URL,
}));
export async function db() {
  const cache = (globalDb.schemaReady ??= new Map());
  let ready = cache.get(schemaKey);
  if (!ready) {
    ready = (async () => {
      const c = await pool.connect();
      try {
        await c.query("BEGIN");
        await c.query("SELECT pg_advisory_xact_lock(748391)");
        await c.query(schema);
        await c.query("COMMIT");
      } catch (e) {
        await c.query("ROLLBACK");
        throw e;
      } finally {
        c.release();
      }
    })().catch((e) => {
      cache.delete(schemaKey);
      throw e;
    });
    cache.set(schemaKey, ready);
  }
  await ready;
  return pool;
}
