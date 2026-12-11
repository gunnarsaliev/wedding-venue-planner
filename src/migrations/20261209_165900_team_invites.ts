import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // Named to run before seed_site_content: that migration uses the Payload API, which expects
  // every column of the current config (including payload_locked_documents_rels.team_invites_id).
  // Note: team_invites → weddings uses ON DELETE cascade (edited from the generated "set null"):
  // the column is required, so an invite goes away with its wedding.
  await db.execute(sql`
   CREATE TYPE "public"."enum_team_invites_role" AS ENUM('couple', 'coordinator', 'vendor');
  CREATE TABLE "team_invites" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wedding_id" integer NOT NULL,
  	"name" varchar NOT NULL,
  	"email" varchar NOT NULL,
  	"role" "enum_team_invites_role" NOT NULL,
  	"token_hash" varchar NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"accepted_at" timestamp(3) with time zone,
  	"accepted_by_id" integer,
  	"invited_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "team_invites_id" integer;
  ALTER TABLE "team_invites" ADD CONSTRAINT "team_invites_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "team_invites" ADD CONSTRAINT "team_invites_accepted_by_id_users_id_fk" FOREIGN KEY ("accepted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "team_invites" ADD CONSTRAINT "team_invites_invited_by_id_users_id_fk" FOREIGN KEY ("invited_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "team_invites_wedding_idx" ON "team_invites" USING btree ("wedding_id");
  CREATE INDEX "team_invites_email_idx" ON "team_invites" USING btree ("email");
  CREATE UNIQUE INDEX "team_invites_token_hash_idx" ON "team_invites" USING btree ("token_hash");
  CREATE INDEX "team_invites_accepted_by_idx" ON "team_invites" USING btree ("accepted_by_id");
  CREATE INDEX "team_invites_invited_by_idx" ON "team_invites" USING btree ("invited_by_id");
  CREATE INDEX "team_invites_updated_at_idx" ON "team_invites" USING btree ("updated_at");
  CREATE INDEX "team_invites_created_at_idx" ON "team_invites" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_team_invites_fk" FOREIGN KEY ("team_invites_id") REFERENCES "public"."team_invites"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_team_invites_id_idx" ON "payload_locked_documents_rels" USING btree ("team_invites_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "team_invites" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "team_invites" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_team_invites_fk";
  
  DROP INDEX "payload_locked_documents_rels_team_invites_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "team_invites_id";
  DROP TYPE "public"."enum_team_invites_role";`)
}
