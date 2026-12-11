import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // Note: seating_rules → guests use ON DELETE cascade (edited from the generated "set null"):
  // the guest columns are required, so deleting a guest removes its rules instead of failing.
  await db.execute(sql`
   CREATE TYPE "public"."enum_seating_tables_shape" AS ENUM('round', 'long', 'square');
  CREATE TYPE "public"."enum_seating_rules_type" AS ENUM('together', 'apart');
  CREATE TABLE "seating_tables" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wedding_id" integer NOT NULL,
  	"name" varchar NOT NULL,
  	"shape" "enum_seating_tables_shape" DEFAULT 'round' NOT NULL,
  	"seats" numeric DEFAULT 8 NOT NULL,
  	"x" numeric DEFAULT 800,
  	"y" numeric DEFAULT 500,
  	"rotation" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "seating_rules" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wedding_id" integer NOT NULL,
  	"guest_a_id" integer NOT NULL,
  	"type" "enum_seating_rules_type" DEFAULT 'apart' NOT NULL,
  	"guest_b_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "guests" ADD COLUMN "seating_table_id" integer;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "payload_mcp_tool_get_seating" boolean DEFAULT true;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "payload_mcp_tool_seat_guests" boolean DEFAULT true;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "payload_mcp_tool_auto_arrange_seating" boolean DEFAULT true;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "payload_mcp_tool_add_seating_rule" boolean DEFAULT true;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "seating_tables_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "seating_rules_id" integer;
  ALTER TABLE "seating_tables" ADD CONSTRAINT "seating_tables_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "seating_rules" ADD CONSTRAINT "seating_rules_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "seating_rules" ADD CONSTRAINT "seating_rules_guest_a_id_guests_id_fk" FOREIGN KEY ("guest_a_id") REFERENCES "public"."guests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "seating_rules" ADD CONSTRAINT "seating_rules_guest_b_id_guests_id_fk" FOREIGN KEY ("guest_b_id") REFERENCES "public"."guests"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "seating_tables_wedding_idx" ON "seating_tables" USING btree ("wedding_id");
  CREATE INDEX "seating_tables_updated_at_idx" ON "seating_tables" USING btree ("updated_at");
  CREATE INDEX "seating_tables_created_at_idx" ON "seating_tables" USING btree ("created_at");
  CREATE INDEX "seating_rules_wedding_idx" ON "seating_rules" USING btree ("wedding_id");
  CREATE INDEX "seating_rules_guest_a_idx" ON "seating_rules" USING btree ("guest_a_id");
  CREATE INDEX "seating_rules_guest_b_idx" ON "seating_rules" USING btree ("guest_b_id");
  CREATE INDEX "seating_rules_updated_at_idx" ON "seating_rules" USING btree ("updated_at");
  CREATE INDEX "seating_rules_created_at_idx" ON "seating_rules" USING btree ("created_at");
  ALTER TABLE "guests" ADD CONSTRAINT "guests_seating_table_id_seating_tables_id_fk" FOREIGN KEY ("seating_table_id") REFERENCES "public"."seating_tables"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_seating_tables_fk" FOREIGN KEY ("seating_tables_id") REFERENCES "public"."seating_tables"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_seating_rules_fk" FOREIGN KEY ("seating_rules_id") REFERENCES "public"."seating_rules"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "guests_seating_table_idx" ON "guests" USING btree ("seating_table_id");
  CREATE INDEX "payload_locked_documents_rels_seating_tables_id_idx" ON "payload_locked_documents_rels" USING btree ("seating_tables_id");
  CREATE INDEX "payload_locked_documents_rels_seating_rules_id_idx" ON "payload_locked_documents_rels" USING btree ("seating_rules_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "seating_tables" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "seating_rules" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "seating_tables" CASCADE;
  DROP TABLE "seating_rules" CASCADE;
  ALTER TABLE "guests" DROP CONSTRAINT "guests_seating_table_id_seating_tables_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_seating_tables_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_seating_rules_fk";
  
  DROP INDEX "guests_seating_table_idx";
  DROP INDEX "payload_locked_documents_rels_seating_tables_id_idx";
  DROP INDEX "payload_locked_documents_rels_seating_rules_id_idx";
  ALTER TABLE "guests" DROP COLUMN "seating_table_id";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "payload_mcp_tool_get_seating";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "payload_mcp_tool_seat_guests";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "payload_mcp_tool_auto_arrange_seating";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "payload_mcp_tool_add_seating_rule";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "seating_tables_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "seating_rules_id";
  DROP TYPE "public"."enum_seating_tables_shape";
  DROP TYPE "public"."enum_seating_rules_type";`)
}
