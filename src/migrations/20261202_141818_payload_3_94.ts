import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "users" ADD COLUMN "reset_password_requested_at" timestamp(3) with time zone;
  CREATE INDEX "media_locales_parent_id_idx" ON "media_locales" USING btree ("_parent_id");
  CREATE INDEX "event_locales_parent_id_idx" ON "event_locales" USING btree ("_parent_id");
  CREATE INDEX "time_locales_parent_id_idx" ON "time_locales" USING btree ("_parent_id");
  CREATE INDEX "person_locales_parent_id_idx" ON "person_locales" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "media_locales_parent_id_idx";
  DROP INDEX "event_locales_parent_id_idx";
  DROP INDEX "time_locales_parent_id_idx";
  DROP INDEX "person_locales_parent_id_idx";
  ALTER TABLE "users" DROP COLUMN "reset_password_requested_at";`)
}
