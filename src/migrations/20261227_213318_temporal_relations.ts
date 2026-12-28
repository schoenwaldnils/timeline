import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// Hand-edited: `person.still_active` is copied to `ongoing` but kept in the database, because
// the previous version keeps serving requests until this deployment is live. A later migration
// drops it. Until now a missing end year of a time meant "ongoing", so those rows are marked.
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_event_temporal_relations_relation" AS ENUM('before', 'while', 'after');
  CREATE TYPE "public"."enum_time_temporal_relations_relation" AS ENUM('before', 'while', 'after');
  CREATE TYPE "public"."enum_person_temporal_relations_relation" AS ENUM('before', 'while', 'after');
  CREATE TABLE "event_temporal_relations" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"relation" "enum_event_temporal_relations_relation" NOT NULL
  );
  
  CREATE TABLE "event_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"person_id" integer,
  	"time_id" integer,
  	"event_id" integer
  );
  
  CREATE TABLE "time_temporal_relations" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"relation" "enum_time_temporal_relations_relation" NOT NULL
  );
  
  CREATE TABLE "time_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"person_id" integer,
  	"time_id" integer,
  	"event_id" integer
  );
  
  CREATE TABLE "person_temporal_relations" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"relation" "enum_person_temporal_relations_relation" NOT NULL
  );
  
  ALTER TABLE "event" ALTER COLUMN "year" DROP NOT NULL;
  ALTER TABLE "time" ALTER COLUMN "start_year" DROP NOT NULL;
  ALTER TABLE "time" ADD COLUMN "ongoing" boolean DEFAULT false;
  ALTER TABLE "person" ADD COLUMN "ongoing" boolean DEFAULT false;
  ALTER TABLE "person_rels" ADD COLUMN "time_id" integer;
  ALTER TABLE "person_rels" ADD COLUMN "event_id" integer;
  ALTER TABLE "event_temporal_relations" ADD CONSTRAINT "event_temporal_relations_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "event_rels" ADD CONSTRAINT "event_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "event_rels" ADD CONSTRAINT "event_rels_person_fk" FOREIGN KEY ("person_id") REFERENCES "public"."person"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "event_rels" ADD CONSTRAINT "event_rels_time_fk" FOREIGN KEY ("time_id") REFERENCES "public"."time"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "event_rels" ADD CONSTRAINT "event_rels_event_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "time_temporal_relations" ADD CONSTRAINT "time_temporal_relations_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."time"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "time_rels" ADD CONSTRAINT "time_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."time"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "time_rels" ADD CONSTRAINT "time_rels_person_fk" FOREIGN KEY ("person_id") REFERENCES "public"."person"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "time_rels" ADD CONSTRAINT "time_rels_time_fk" FOREIGN KEY ("time_id") REFERENCES "public"."time"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "time_rels" ADD CONSTRAINT "time_rels_event_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "person_temporal_relations" ADD CONSTRAINT "person_temporal_relations_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."person"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "event_temporal_relations_order_idx" ON "event_temporal_relations" USING btree ("_order");
  CREATE INDEX "event_temporal_relations_parent_id_idx" ON "event_temporal_relations" USING btree ("_parent_id");
  CREATE INDEX "event_rels_order_idx" ON "event_rels" USING btree ("order");
  CREATE INDEX "event_rels_parent_idx" ON "event_rels" USING btree ("parent_id");
  CREATE INDEX "event_rels_path_idx" ON "event_rels" USING btree ("path");
  CREATE INDEX "event_rels_person_id_idx" ON "event_rels" USING btree ("person_id");
  CREATE INDEX "event_rels_time_id_idx" ON "event_rels" USING btree ("time_id");
  CREATE INDEX "event_rels_event_id_idx" ON "event_rels" USING btree ("event_id");
  CREATE INDEX "time_temporal_relations_order_idx" ON "time_temporal_relations" USING btree ("_order");
  CREATE INDEX "time_temporal_relations_parent_id_idx" ON "time_temporal_relations" USING btree ("_parent_id");
  CREATE INDEX "time_rels_order_idx" ON "time_rels" USING btree ("order");
  CREATE INDEX "time_rels_parent_idx" ON "time_rels" USING btree ("parent_id");
  CREATE INDEX "time_rels_path_idx" ON "time_rels" USING btree ("path");
  CREATE INDEX "time_rels_person_id_idx" ON "time_rels" USING btree ("person_id");
  CREATE INDEX "time_rels_time_id_idx" ON "time_rels" USING btree ("time_id");
  CREATE INDEX "time_rels_event_id_idx" ON "time_rels" USING btree ("event_id");
  CREATE INDEX "person_temporal_relations_order_idx" ON "person_temporal_relations" USING btree ("_order");
  CREATE INDEX "person_temporal_relations_parent_id_idx" ON "person_temporal_relations" USING btree ("_parent_id");
  ALTER TABLE "person_rels" ADD CONSTRAINT "person_rels_time_fk" FOREIGN KEY ("time_id") REFERENCES "public"."time"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "person_rels" ADD CONSTRAINT "person_rels_event_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "person_rels_time_id_idx" ON "person_rels" USING btree ("time_id");
  CREATE INDEX "person_rels_event_id_idx" ON "person_rels" USING btree ("event_id");
  UPDATE "person" SET "ongoing" = "still_active";
  UPDATE "time" SET "ongoing" = true WHERE "end_year" IS NULL;`)
}

// Fails on purpose once undated events or times exist: they cannot satisfy NOT NULL.
export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "event_temporal_relations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "event_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "time_temporal_relations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "time_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "person_temporal_relations" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "event_temporal_relations" CASCADE;
  DROP TABLE "event_rels" CASCADE;
  DROP TABLE "time_temporal_relations" CASCADE;
  DROP TABLE "time_rels" CASCADE;
  DROP TABLE "person_temporal_relations" CASCADE;
  ALTER TABLE "person_rels" DROP CONSTRAINT "person_rels_time_fk";
  
  ALTER TABLE "person_rels" DROP CONSTRAINT "person_rels_event_fk";
  
  DROP INDEX "person_rels_time_id_idx";
  DROP INDEX "person_rels_event_id_idx";
  ALTER TABLE "event" ALTER COLUMN "year" SET NOT NULL;
  ALTER TABLE "time" ALTER COLUMN "start_year" SET NOT NULL;
  UPDATE "person" SET "still_active" = "ongoing";
  ALTER TABLE "time" DROP COLUMN "ongoing";
  ALTER TABLE "person" DROP COLUMN "ongoing";
  ALTER TABLE "person_rels" DROP COLUMN "time_id";
  ALTER TABLE "person_rels" DROP COLUMN "event_id";
  DROP TYPE "public"."enum_event_temporal_relations_relation";
  DROP TYPE "public"."enum_time_temporal_relations_relation";
  DROP TYPE "public"."enum_person_temporal_relations_relation";`)
}
