import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "person_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "person_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "person_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "time_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "time_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "time_update" boolean DEFAULT false;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "person_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "person_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "person_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "time_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "time_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "time_update";`)
}
