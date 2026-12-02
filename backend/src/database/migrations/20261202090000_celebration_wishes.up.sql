-- Birthday, work-anniversary and festival wishes sent from Celebrations.
CREATE TABLE IF NOT EXISTS "celebration_wishes" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "kind" VARCHAR(20) NOT NULL,
  "festival_key" VARCHAR(40),
  "employee_id" UUID REFERENCES "employees"("id") ON DELETE SET NULL,
  "title" VARCHAR(200) NOT NULL,
  "message" VARCHAR(1000) NOT NULL,
  "occasion_date" DATE NOT NULL,
  "created_by_id" UUID,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "celebration_wishes_org_created_idx"
  ON "celebration_wishes" ("organization_id", "created_at" DESC);

CREATE UNIQUE INDEX IF NOT EXISTS "celebration_wishes_person_once_idx"
  ON "celebration_wishes" ("organization_id", "kind", "employee_id", "occasion_date")
  WHERE "employee_id" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "celebration_wishes_festival_once_idx"
  ON "celebration_wishes" ("organization_id", "kind", "festival_key", "occasion_date")
  WHERE "festival_key" IS NOT NULL;
