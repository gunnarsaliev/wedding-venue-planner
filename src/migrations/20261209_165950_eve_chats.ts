import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // Named to run before seed_site_content, like team_invites: that migration uses the Payload API,
  // which expects every column of the current config.
  // Edited from the generated "set null": both columns are required, so chats go with their user or wedding.
  await db.execute(sql`
   CREATE TABLE "eve_chats" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"chat_id" varchar NOT NULL,
  	"user_id" integer NOT NULL,
  	"wedding_id" integer NOT NULL,
  	"title" varchar NOT NULL,
  	"messages" jsonb NOT NULL,
  	"last_message_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "eve_chats_id" integer;
  ALTER TABLE "eve_chats" ADD CONSTRAINT "eve_chats_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "eve_chats" ADD CONSTRAINT "eve_chats_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "eve_chats_chat_id_idx" ON "eve_chats" USING btree ("chat_id");
  CREATE INDEX "eve_chats_user_idx" ON "eve_chats" USING btree ("user_id");
  CREATE INDEX "eve_chats_wedding_idx" ON "eve_chats" USING btree ("wedding_id");
  CREATE INDEX "eve_chats_last_message_at_idx" ON "eve_chats" USING btree ("last_message_at");
  CREATE INDEX "eve_chats_updated_at_idx" ON "eve_chats" USING btree ("updated_at");
  CREATE INDEX "eve_chats_created_at_idx" ON "eve_chats" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_eve_chats_fk" FOREIGN KEY ("eve_chats_id") REFERENCES "public"."eve_chats"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_eve_chats_id_idx" ON "payload_locked_documents_rels" USING btree ("eve_chats_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "eve_chats" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "eve_chats" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_eve_chats_fk";
  
  DROP INDEX "payload_locked_documents_rels_eve_chats_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "eve_chats_id";`)
}
