import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "guests" ADD COLUMN "slug" varchar;
  -- Backfill existing guests: name-based slug + random suffix (personal RSVP links)
  UPDATE "guests" SET "slug" =
    coalesce(nullif(left(trim(both '-' from regexp_replace(lower("full_name"), '[^a-z0-9]+', '-', 'g')), 60), ''), 'guest')
    || '-' || substr(md5(random()::text || "id"::text), 1, 6)
  WHERE "slug" IS NULL;
  CREATE UNIQUE INDEX "guests_slug_idx" ON "guests" USING btree ("slug");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "guests_slug_idx";
  ALTER TABLE "guests" DROP COLUMN "slug";`)
}
