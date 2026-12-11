import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_gifts_kind" AS ENUM('item', 'fund');
  CREATE TYPE "public"."enum_gifts_priority" AS ENUM('mustHave', 'niceToHave');
  CREATE TYPE "public"."enum_gift_reservations_status" AS ENUM('reserved', 'purchased');
  CREATE TABLE "gifts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wedding_id" integer NOT NULL,
  	"kind" "enum_gifts_kind" DEFAULT 'item' NOT NULL,
  	"title" varchar NOT NULL,
  	"description" varchar,
  	"url" varchar,
  	"image_url" varchar,
  	"price" numeric,
  	"quantity" numeric DEFAULT 1,
  	"goal" numeric,
  	"priority" "enum_gifts_priority" DEFAULT 'niceToHave',
  	"order" numeric DEFAULT 0,
  	"hidden" boolean DEFAULT false,
  	"received" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "gift_reservations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wedding_id" integer NOT NULL,
  	"gift_id" integer NOT NULL,
  	"guest_id" integer,
  	"name" varchar NOT NULL,
  	"email" varchar,
  	"quantity" numeric DEFAULT 1,
  	"amount" numeric,
  	"status" "enum_gift_reservations_status" DEFAULT 'reserved',
  	"message" varchar,
  	"thanked" boolean DEFAULT false,
  	"token" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "weddings" ADD COLUMN "gift_list_enabled" boolean DEFAULT false;
  ALTER TABLE "weddings" ADD COLUMN "gift_list_surprise" boolean DEFAULT true;
  ALTER TABLE "weddings" ADD COLUMN "gift_list_note" varchar;
  ALTER TABLE "weddings" ADD COLUMN "gift_list_payment_details" varchar;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "payload_mcp_tool_get_gift_list" boolean DEFAULT true;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "payload_mcp_tool_add_gifts" boolean DEFAULT true;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "payload_mcp_tool_update_gift" boolean DEFAULT true;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "gifts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "gift_reservations_id" integer;
  ALTER TABLE "gifts" ADD CONSTRAINT "gifts_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "gift_reservations" ADD CONSTRAINT "gift_reservations_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE set null ON UPDATE no action;
  -- Edited by hand: gift_id is NOT NULL, so a reservation goes with its gift (the generated "set null" would fail)
  ALTER TABLE "gift_reservations" ADD CONSTRAINT "gift_reservations_gift_id_gifts_id_fk" FOREIGN KEY ("gift_id") REFERENCES "public"."gifts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "gift_reservations" ADD CONSTRAINT "gift_reservations_guest_id_guests_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."guests"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "gifts_wedding_idx" ON "gifts" USING btree ("wedding_id");
  CREATE INDEX "gifts_order_idx" ON "gifts" USING btree ("order");
  CREATE INDEX "gifts_updated_at_idx" ON "gifts" USING btree ("updated_at");
  CREATE INDEX "gifts_created_at_idx" ON "gifts" USING btree ("created_at");
  CREATE INDEX "gift_reservations_wedding_idx" ON "gift_reservations" USING btree ("wedding_id");
  CREATE INDEX "gift_reservations_gift_idx" ON "gift_reservations" USING btree ("gift_id");
  CREATE INDEX "gift_reservations_guest_idx" ON "gift_reservations" USING btree ("guest_id");
  CREATE INDEX "gift_reservations_token_idx" ON "gift_reservations" USING btree ("token");
  CREATE INDEX "gift_reservations_updated_at_idx" ON "gift_reservations" USING btree ("updated_at");
  CREATE INDEX "gift_reservations_created_at_idx" ON "gift_reservations" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_gifts_fk" FOREIGN KEY ("gifts_id") REFERENCES "public"."gifts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_gift_reservations_fk" FOREIGN KEY ("gift_reservations_id") REFERENCES "public"."gift_reservations"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_gifts_id_idx" ON "payload_locked_documents_rels" USING btree ("gifts_id");
  CREATE INDEX "payload_locked_documents_rels_gift_reservations_id_idx" ON "payload_locked_documents_rels" USING btree ("gift_reservations_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "gifts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "gift_reservations" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "gifts" CASCADE;
  DROP TABLE "gift_reservations" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_gifts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_gift_reservations_fk";
  
  DROP INDEX "payload_locked_documents_rels_gifts_id_idx";
  DROP INDEX "payload_locked_documents_rels_gift_reservations_id_idx";
  ALTER TABLE "weddings" DROP COLUMN "gift_list_enabled";
  ALTER TABLE "weddings" DROP COLUMN "gift_list_surprise";
  ALTER TABLE "weddings" DROP COLUMN "gift_list_note";
  ALTER TABLE "weddings" DROP COLUMN "gift_list_payment_details";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "payload_mcp_tool_get_gift_list";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "payload_mcp_tool_add_gifts";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "payload_mcp_tool_update_gift";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "gifts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "gift_reservations_id";
  DROP TYPE "public"."enum_gifts_kind";
  DROP TYPE "public"."enum_gifts_priority";
  DROP TYPE "public"."enum_gift_reservations_status";`)
}
