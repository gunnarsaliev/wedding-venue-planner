import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

import { lexicalToText } from '../lib/tasks/logic'

/**
 * Task manager per wedding: task priority, plain-text task notes and task comments.
 *
 * Edited from the generated SQL:
 *  - tasks.description goes from Lexical JSON to plain text: existing notes are read
 *    first, the column is retyped, then each note is written back as text.
 *  - task_comments → weddings / tasks / users and task_comments_reactions → users use
 *    ON DELETE cascade (generated: "set null"): those columns are required, so a
 *    comment (or reaction) goes away with its wedding, task or author.
 */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  const { rows } = await db.execute<{ id: number; description: unknown }>(
    sql`SELECT "id", "description" FROM "tasks" WHERE "description" IS NOT NULL`,
  )

  await db.execute(sql`
   CREATE TYPE "public"."enum_tasks_priority" AS ENUM('urgent', 'high', 'medium', 'low');
  CREATE TABLE "task_comments_reactions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"emoji" varchar NOT NULL,
  	"user_id" integer NOT NULL
  );
  
  CREATE TABLE "task_comments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wedding_id" integer NOT NULL,
  	"task_id" integer NOT NULL,
  	"author_id" integer NOT NULL,
  	"body" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "tasks" ALTER COLUMN "description" SET DATA TYPE varchar USING NULL;
  ALTER TABLE "tasks" ADD COLUMN "priority" "enum_tasks_priority" DEFAULT 'medium';
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "task_comments_id" integer;
  ALTER TABLE "task_comments_reactions" ADD CONSTRAINT "task_comments_reactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "task_comments_reactions" ADD CONSTRAINT "task_comments_reactions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."task_comments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "task_comments" ADD CONSTRAINT "task_comments_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "task_comments" ADD CONSTRAINT "task_comments_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "task_comments" ADD CONSTRAINT "task_comments_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "task_comments_reactions_order_idx" ON "task_comments_reactions" USING btree ("_order");
  CREATE INDEX "task_comments_reactions_parent_id_idx" ON "task_comments_reactions" USING btree ("_parent_id");
  CREATE INDEX "task_comments_reactions_user_idx" ON "task_comments_reactions" USING btree ("user_id");
  CREATE INDEX "task_comments_wedding_idx" ON "task_comments" USING btree ("wedding_id");
  CREATE INDEX "task_comments_task_idx" ON "task_comments" USING btree ("task_id");
  CREATE INDEX "task_comments_author_idx" ON "task_comments" USING btree ("author_id");
  CREATE INDEX "task_comments_updated_at_idx" ON "task_comments" USING btree ("updated_at");
  CREATE INDEX "task_comments_created_at_idx" ON "task_comments" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_task_comments_fk" FOREIGN KEY ("task_comments_id") REFERENCES "public"."task_comments"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "tasks_priority_idx" ON "tasks" USING btree ("priority");
  CREATE INDEX "payload_locked_documents_rels_task_comments_id_idx" ON "payload_locked_documents_rels" USING btree ("task_comments_id");`)

  for (const row of rows) {
    const text = lexicalToText(typeof row.description === 'string' ? safeJson(row.description) : row.description)
    if (text) await db.execute(sql`UPDATE "tasks" SET "description" = ${text} WHERE "id" = ${row.id}`)
  }
}

const safeJson = (value: string): unknown => {
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "task_comments_reactions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "task_comments" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "task_comments_reactions" CASCADE;
  DROP TABLE "task_comments" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_task_comments_fk";
  
  DROP INDEX "tasks_priority_idx";
  DROP INDEX "payload_locked_documents_rels_task_comments_id_idx";
  ALTER TABLE "tasks" ALTER COLUMN "description" SET DATA TYPE jsonb USING (
    CASE WHEN "description" IS NULL OR "description" = '' THEN NULL
    ELSE jsonb_build_object('root', jsonb_build_object(
      'type', 'root', 'format', '', 'indent', 0, 'version', 1, 'direction', 'ltr',
      'children', jsonb_build_array(jsonb_build_object(
        'type', 'paragraph', 'format', '', 'indent', 0, 'version', 1, 'direction', 'ltr', 'textFormat', 0,
        'children', jsonb_build_array(jsonb_build_object(
          'type', 'text', 'text', "description", 'detail', 0, 'format', 0, 'mode', 'normal', 'style', '', 'version', 1
        ))
      ))
    )) END
  );
  ALTER TABLE "tasks" DROP COLUMN "priority";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "task_comments_id";
  DROP TYPE "public"."enum_tasks_priority";`)
}
