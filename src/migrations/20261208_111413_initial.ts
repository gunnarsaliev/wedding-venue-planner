import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_weddings_selected_priorities" AS ENUM('outdoor_ceremony', 'civil_ceremony', 'church_ceremony', 'outside_alcohol', 'accommodation_block', 'honeymoon', 'wedding_games', 'pro_decorations');
  CREATE TYPE "public"."enum_weddings_mode" AS ENUM('couple', 'agency');
  CREATE TYPE "public"."enum_weddings_currency" AS ENUM('EUR', 'BGN', 'USD', 'GBP');
  CREATE TYPE "public"."enum_tasks_category" AS ENUM('Venue & Ceremony', 'Food, Cake & Bar', 'Photo, Video & Music', 'Florals, Decor & Print', 'Attire & Beauty', 'Guests & Program', 'Logistics, Legal & Travel');
  CREATE TYPE "public"."enum_tasks_timeline_phase" AS ENUM('9-12 Months Out', '6-8 Months Out', '3-5 Months Out', '1 Month Out', 'Wedding Week');
  CREATE TYPE "public"."enum_tasks_status" AS ENUM('todo', 'in_progress', 'waiting', 'done');
  CREATE TYPE "public"."enum_budget_items_entry_type" AS ENUM('expense', 'fund');
  CREATE TYPE "public"."enum_budget_items_category" AS ENUM('Venue, Catering & Rooms', 'Photo, Video & DJ', 'Attire, Rings & Beauty', 'Honeymoon', 'Drinks & Wedding Cake', 'Flowers, Decor & Stationery', 'Ceremonies & Transport', 'Entertainment, Games & Favors', 'Legal, Fees & Contingencies', 'Pre-Wedding & Thank-You Events');
  CREATE TYPE "public"."enum_budget_items_payment_status" AS ENUM('Unpaid', 'Deposit Paid', 'Partially Paid', 'Paid in Full');
  CREATE TYPE "public"."enum_budget_items_funding_source" AS ENUM('Groom', 'Bride', 'Joint Couple Savings', 'Groom''s Parents', 'Bride''s Parents', 'Extended Family / Sponsors', 'Expected Monetary Gifts', 'Other');
  CREATE TYPE "public"."enum_budget_items_funding_status" AS ENUM('Pledged', 'Partially Received', 'Received in Account', 'Paid Directly to Vendor');
  CREATE TYPE "public"."enum_locations_venue_type" AS ENUM('Restaurant', 'Wedding Resort', 'Hotel', 'Estate / Winery', 'Other');
  CREATE TYPE "public"."enum_locations_status" AS ENUM('Inquiry Sent', 'Visited', 'Proposal Received', 'Shortlisted', 'Booked', 'Rejected');
  CREATE TYPE "public"."enum_vendors_category" AS ENUM('Photographer', 'Videographer', 'DJ / Band', 'Florist', 'Decorator', 'Cake / Baker', 'Officiant', 'Hair & Makeup', 'Transport', 'Stationery', 'Other');
  CREATE TYPE "public"."enum_vendors_status" AS ENUM('Researching', 'Contacted', 'Quote Received', 'Shortlisted', 'Contract Signed', 'Paid in Full');
  CREATE TYPE "public"."enum_guests_side" AS ENUM('Bride''s Side', 'Groom''s Side', 'Mutual');
  CREATE TYPE "public"."enum_guests_guest_type" AS ENUM('Adult', 'Child', 'Infant');
  CREATE TYPE "public"."enum_guests_rsvp_status" AS ENUM('Pending', 'Attending', 'Declined');
  CREATE TYPE "public"."enum_wedding_timeline_audience" AS ENUM('Public Guest Program', 'Behind-the-Scenes Vendor Only');
  CREATE TYPE "public"."enum_users_role" AS ENUM('super_admin', 'agency_planner', 'couple', 'coordinator', 'vendor');
  CREATE TABLE "weddings_selected_priorities" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_weddings_selected_priorities",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "weddings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"wedding_date" timestamp(3) with time zone,
  	"city" varchar,
  	"estimated_guests" numeric,
  	"mode" "enum_weddings_mode" DEFAULT 'couple',
  	"currency" "enum_weddings_currency" DEFAULT 'EUR',
  	"agency_name" varchar,
  	"owner_id" integer NOT NULL,
  	"onboarding_completed" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "weddings_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "tasks_subtasks" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"done" boolean DEFAULT false
  );
  
  CREATE TABLE "tasks" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wedding_id" integer NOT NULL,
  	"title" varchar NOT NULL,
  	"description" jsonb,
  	"category" "enum_tasks_category",
  	"timeline_phase" "enum_tasks_timeline_phase",
  	"status" "enum_tasks_status" DEFAULT 'todo',
  	"due_date" timestamp(3) with time zone,
  	"completed_at" timestamp(3) with time zone,
  	"venue_id" integer,
  	"budget_item_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "tasks_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "budget_items" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wedding_id" integer NOT NULL,
  	"title" varchar NOT NULL,
  	"entry_type" "enum_budget_items_entry_type" DEFAULT 'expense' NOT NULL,
  	"venue_id" integer,
  	"category" "enum_budget_items_category",
  	"estimated_cost" numeric,
  	"actual_cost" numeric,
  	"paid_amount" numeric,
  	"remaining_balance" numeric,
  	"payment_status" "enum_budget_items_payment_status" DEFAULT 'Unpaid',
  	"due_date" timestamp(3) with time zone,
  	"receipt_id" integer,
  	"funding_source" "enum_budget_items_funding_source",
  	"funding_status" "enum_budget_items_funding_status" DEFAULT 'Pledged',
  	"pledged_amount" numeric,
  	"received_amount" numeric,
  	"notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "locations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wedding_id" integer NOT NULL,
  	"name" varchar NOT NULL,
  	"venue_type" "enum_locations_venue_type" NOT NULL,
  	"city" varchar NOT NULL,
  	"address" varchar,
  	"website" varchar,
  	"contact_name" varchar,
  	"contact_email" varchar,
  	"contact_phone" varchar,
  	"min_guests" numeric,
  	"max_guests" numeric,
  	"price_per_person" numeric,
  	"venue_rental_fee" numeric,
  	"pricing_notes" varchar,
  	"has_cake_cutting_fee" boolean,
  	"cake_cutting_fee_details" varchar,
  	"outside_alcohol_allowed" boolean,
  	"corkage_fee_per_bottle" varchar,
  	"menu_tasting_timing" varchar,
  	"has_outdoor_ceremony_space" boolean,
  	"outdoor_ceremony_cost" varchar,
  	"decoration_included" boolean,
  	"decoration_details" varchar,
  	"works_with_pro_decorators" boolean,
  	"decorator_notes" varchar,
  	"contract_signed" boolean,
  	"contract_notes" varchar,
  	"communication_method" varchar,
  	"final_guest_count_deadline" varchar,
  	"check_in_time" varchar,
  	"has_guest_accommodation_discount" boolean,
  	"accommodation_discount_details" varchar,
  	"status" "enum_locations_status" DEFAULT 'Inquiry Sent',
  	"rating" numeric,
  	"internal_notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "locations_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "vendors" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wedding_id" integer NOT NULL,
  	"business_name" varchar NOT NULL,
  	"category" "enum_vendors_category",
  	"status" "enum_vendors_status" DEFAULT 'Researching',
  	"contact_name" varchar,
  	"email" varchar,
  	"phone" varchar,
  	"requires_vendor_meal" boolean,
  	"contract_file_id" integer,
  	"linked_budget_item_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "guests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wedding_id" integer NOT NULL,
  	"full_name" varchar NOT NULL,
  	"email" varchar,
  	"phone" varchar,
  	"side" "enum_guests_side",
  	"group_or_family" varchar,
  	"guest_type" "enum_guests_guest_type" DEFAULT 'Adult',
  	"rsvp_status" "enum_guests_rsvp_status" DEFAULT 'Pending',
  	"table_number" varchar,
  	"dietary_restrictions" varchar,
  	"needs_accommodation" boolean,
  	"assigned_hotel_id" integer,
  	"song_request" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "wedding_timeline" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wedding_id" integer NOT NULL,
  	"time_slot" varchar NOT NULL,
  	"title" varchar NOT NULL,
  	"location_area" varchar,
  	"audience" "enum_wedding_timeline_audience" DEFAULT 'Public Guest Program',
  	"responsible_user_id" integer,
  	"notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"role" "enum_users_role" DEFAULT 'couple' NOT NULL,
  	"agency_name" varchar,
  	"phone" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alt" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"weddings_id" integer,
  	"tasks_id" integer,
  	"budget_items_id" integer,
  	"locations_id" integer,
  	"vendors_id" integer,
  	"guests_id" integer,
  	"wedding_timeline_id" integer,
  	"users_id" integer,
  	"media_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "weddings_selected_priorities" ADD CONSTRAINT "weddings_selected_priorities_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "weddings" ADD CONSTRAINT "weddings_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "weddings_rels" ADD CONSTRAINT "weddings_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "weddings_rels" ADD CONSTRAINT "weddings_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tasks_subtasks" ADD CONSTRAINT "tasks_subtasks_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_venue_id_locations_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_budget_item_id_budget_items_id_fk" FOREIGN KEY ("budget_item_id") REFERENCES "public"."budget_items"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tasks_rels" ADD CONSTRAINT "tasks_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tasks_rels" ADD CONSTRAINT "tasks_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_venue_id_locations_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_receipt_id_media_id_fk" FOREIGN KEY ("receipt_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "locations" ADD CONSTRAINT "locations_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "locations_rels" ADD CONSTRAINT "locations_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "locations_rels" ADD CONSTRAINT "locations_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "vendors" ADD CONSTRAINT "vendors_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "vendors" ADD CONSTRAINT "vendors_contract_file_id_media_id_fk" FOREIGN KEY ("contract_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "vendors" ADD CONSTRAINT "vendors_linked_budget_item_id_budget_items_id_fk" FOREIGN KEY ("linked_budget_item_id") REFERENCES "public"."budget_items"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guests" ADD CONSTRAINT "guests_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guests" ADD CONSTRAINT "guests_assigned_hotel_id_locations_id_fk" FOREIGN KEY ("assigned_hotel_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "wedding_timeline" ADD CONSTRAINT "wedding_timeline_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "wedding_timeline" ADD CONSTRAINT "wedding_timeline_responsible_user_id_users_id_fk" FOREIGN KEY ("responsible_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_weddings_fk" FOREIGN KEY ("weddings_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tasks_fk" FOREIGN KEY ("tasks_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_budget_items_fk" FOREIGN KEY ("budget_items_id") REFERENCES "public"."budget_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_locations_fk" FOREIGN KEY ("locations_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_vendors_fk" FOREIGN KEY ("vendors_id") REFERENCES "public"."vendors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_guests_fk" FOREIGN KEY ("guests_id") REFERENCES "public"."guests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_wedding_timeline_fk" FOREIGN KEY ("wedding_timeline_id") REFERENCES "public"."wedding_timeline"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "weddings_selected_priorities_order_idx" ON "weddings_selected_priorities" USING btree ("order");
  CREATE INDEX "weddings_selected_priorities_parent_idx" ON "weddings_selected_priorities" USING btree ("parent_id");
  CREATE UNIQUE INDEX "weddings_slug_idx" ON "weddings" USING btree ("slug");
  CREATE INDEX "weddings_owner_idx" ON "weddings" USING btree ("owner_id");
  CREATE INDEX "weddings_updated_at_idx" ON "weddings" USING btree ("updated_at");
  CREATE INDEX "weddings_created_at_idx" ON "weddings" USING btree ("created_at");
  CREATE INDEX "weddings_rels_order_idx" ON "weddings_rels" USING btree ("order");
  CREATE INDEX "weddings_rels_parent_idx" ON "weddings_rels" USING btree ("parent_id");
  CREATE INDEX "weddings_rels_path_idx" ON "weddings_rels" USING btree ("path");
  CREATE INDEX "weddings_rels_users_id_idx" ON "weddings_rels" USING btree ("users_id");
  CREATE INDEX "tasks_subtasks_order_idx" ON "tasks_subtasks" USING btree ("_order");
  CREATE INDEX "tasks_subtasks_parent_id_idx" ON "tasks_subtasks" USING btree ("_parent_id");
  CREATE INDEX "tasks_wedding_idx" ON "tasks" USING btree ("wedding_id");
  CREATE INDEX "tasks_category_idx" ON "tasks" USING btree ("category");
  CREATE INDEX "tasks_status_idx" ON "tasks" USING btree ("status");
  CREATE INDEX "tasks_venue_idx" ON "tasks" USING btree ("venue_id");
  CREATE INDEX "tasks_budget_item_idx" ON "tasks" USING btree ("budget_item_id");
  CREATE INDEX "tasks_updated_at_idx" ON "tasks" USING btree ("updated_at");
  CREATE INDEX "tasks_created_at_idx" ON "tasks" USING btree ("created_at");
  CREATE INDEX "tasks_rels_order_idx" ON "tasks_rels" USING btree ("order");
  CREATE INDEX "tasks_rels_parent_idx" ON "tasks_rels" USING btree ("parent_id");
  CREATE INDEX "tasks_rels_path_idx" ON "tasks_rels" USING btree ("path");
  CREATE INDEX "tasks_rels_users_id_idx" ON "tasks_rels" USING btree ("users_id");
  CREATE INDEX "budget_items_wedding_idx" ON "budget_items" USING btree ("wedding_id");
  CREATE INDEX "budget_items_venue_idx" ON "budget_items" USING btree ("venue_id");
  CREATE INDEX "budget_items_category_idx" ON "budget_items" USING btree ("category");
  CREATE INDEX "budget_items_receipt_idx" ON "budget_items" USING btree ("receipt_id");
  CREATE INDEX "budget_items_updated_at_idx" ON "budget_items" USING btree ("updated_at");
  CREATE INDEX "budget_items_created_at_idx" ON "budget_items" USING btree ("created_at");
  CREATE INDEX "locations_wedding_idx" ON "locations" USING btree ("wedding_id");
  CREATE INDEX "locations_status_idx" ON "locations" USING btree ("status");
  CREATE INDEX "locations_updated_at_idx" ON "locations" USING btree ("updated_at");
  CREATE INDEX "locations_created_at_idx" ON "locations" USING btree ("created_at");
  CREATE INDEX "locations_rels_order_idx" ON "locations_rels" USING btree ("order");
  CREATE INDEX "locations_rels_parent_idx" ON "locations_rels" USING btree ("parent_id");
  CREATE INDEX "locations_rels_path_idx" ON "locations_rels" USING btree ("path");
  CREATE INDEX "locations_rels_media_id_idx" ON "locations_rels" USING btree ("media_id");
  CREATE INDEX "vendors_wedding_idx" ON "vendors" USING btree ("wedding_id");
  CREATE INDEX "vendors_contract_file_idx" ON "vendors" USING btree ("contract_file_id");
  CREATE INDEX "vendors_linked_budget_item_idx" ON "vendors" USING btree ("linked_budget_item_id");
  CREATE INDEX "vendors_updated_at_idx" ON "vendors" USING btree ("updated_at");
  CREATE INDEX "vendors_created_at_idx" ON "vendors" USING btree ("created_at");
  CREATE INDEX "guests_wedding_idx" ON "guests" USING btree ("wedding_id");
  CREATE INDEX "guests_rsvp_status_idx" ON "guests" USING btree ("rsvp_status");
  CREATE INDEX "guests_assigned_hotel_idx" ON "guests" USING btree ("assigned_hotel_id");
  CREATE INDEX "guests_updated_at_idx" ON "guests" USING btree ("updated_at");
  CREATE INDEX "guests_created_at_idx" ON "guests" USING btree ("created_at");
  CREATE INDEX "wedding_timeline_wedding_idx" ON "wedding_timeline" USING btree ("wedding_id");
  CREATE INDEX "wedding_timeline_responsible_user_idx" ON "wedding_timeline" USING btree ("responsible_user_id");
  CREATE INDEX "wedding_timeline_updated_at_idx" ON "wedding_timeline" USING btree ("updated_at");
  CREATE INDEX "wedding_timeline_created_at_idx" ON "wedding_timeline" USING btree ("created_at");
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_weddings_id_idx" ON "payload_locked_documents_rels" USING btree ("weddings_id");
  CREATE INDEX "payload_locked_documents_rels_tasks_id_idx" ON "payload_locked_documents_rels" USING btree ("tasks_id");
  CREATE INDEX "payload_locked_documents_rels_budget_items_id_idx" ON "payload_locked_documents_rels" USING btree ("budget_items_id");
  CREATE INDEX "payload_locked_documents_rels_locations_id_idx" ON "payload_locked_documents_rels" USING btree ("locations_id");
  CREATE INDEX "payload_locked_documents_rels_vendors_id_idx" ON "payload_locked_documents_rels" USING btree ("vendors_id");
  CREATE INDEX "payload_locked_documents_rels_guests_id_idx" ON "payload_locked_documents_rels" USING btree ("guests_id");
  CREATE INDEX "payload_locked_documents_rels_wedding_timeline_id_idx" ON "payload_locked_documents_rels" USING btree ("wedding_timeline_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "weddings_selected_priorities" CASCADE;
  DROP TABLE "weddings" CASCADE;
  DROP TABLE "weddings_rels" CASCADE;
  DROP TABLE "tasks_subtasks" CASCADE;
  DROP TABLE "tasks" CASCADE;
  DROP TABLE "tasks_rels" CASCADE;
  DROP TABLE "budget_items" CASCADE;
  DROP TABLE "locations" CASCADE;
  DROP TABLE "locations_rels" CASCADE;
  DROP TABLE "vendors" CASCADE;
  DROP TABLE "guests" CASCADE;
  DROP TABLE "wedding_timeline" CASCADE;
  DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "media" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TYPE "public"."enum_weddings_selected_priorities";
  DROP TYPE "public"."enum_weddings_mode";
  DROP TYPE "public"."enum_weddings_currency";
  DROP TYPE "public"."enum_tasks_category";
  DROP TYPE "public"."enum_tasks_timeline_phase";
  DROP TYPE "public"."enum_tasks_status";
  DROP TYPE "public"."enum_budget_items_entry_type";
  DROP TYPE "public"."enum_budget_items_category";
  DROP TYPE "public"."enum_budget_items_payment_status";
  DROP TYPE "public"."enum_budget_items_funding_source";
  DROP TYPE "public"."enum_budget_items_funding_status";
  DROP TYPE "public"."enum_locations_venue_type";
  DROP TYPE "public"."enum_locations_status";
  DROP TYPE "public"."enum_vendors_category";
  DROP TYPE "public"."enum_vendors_status";
  DROP TYPE "public"."enum_guests_side";
  DROP TYPE "public"."enum_guests_guest_type";
  DROP TYPE "public"."enum_guests_rsvp_status";
  DROP TYPE "public"."enum_wedding_timeline_audience";
  DROP TYPE "public"."enum_users_role";`)
}
