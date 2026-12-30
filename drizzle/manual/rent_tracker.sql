-- Rent Tracker: jalankan sekali di Neon → SQL Editor. Aman diulang; tabel lama tidak disentuh.
CREATE TABLE IF NOT EXISTS "rental_projects" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "spk_number" text NOT NULL,
  "name" text NOT NULL,
  "work" text NOT NULL,
  "location" text NOT NULL,
  "supervisor" text NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "rental_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "project_id" uuid NOT NULL REFERENCES "rental_projects"("id") ON DELETE CASCADE,
  "work_date" date NOT NULL,
  "equipment" text NOT NULL,
  "plate" text NOT NULL DEFAULT '',
  "contractor" text NOT NULL,
  "start_time" text NOT NULL,
  "end_time" text NOT NULL,
  "break_start" text NOT NULL DEFAULT '',
  "break_end" text NOT NULL DEFAULT '',
  "half_day" boolean NOT NULL DEFAULT false,
  "note" text NOT NULL DEFAULT '',
  "created_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "rental_entries_project_idx" ON "rental_entries" ("project_id", "work_date");

CREATE TABLE IF NOT EXISTS "rental_photos" (
  "entry_id" uuid PRIMARY KEY REFERENCES "rental_entries"("id") ON DELETE CASCADE,
  "data" bytea NOT NULL,
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);
