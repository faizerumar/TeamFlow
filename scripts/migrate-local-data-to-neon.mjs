
import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

const tables = [
  "users",
  "workspaces",
  "workspace_members",
  "workspace_invitations",
  "accounts",
  "projects",
  "tasks",
  "data_migrations",
];

const quote = (identifier) => `"${identifier.replaceAll('"', '""')}"`;

const localUrl = process.env.DATABASE_URL;
const neonUrl = process.env.DIRECT_URL;

if (!localUrl || !neonUrl) {
  throw new Error("DATABASE_URL or DIRECT_URL is missing.");
}

if (localUrl.includes(".neon.tech")) {
  throw new Error("DATABASE_URL must point to your LOCAL database.");
}

if (!neonUrl.includes(".neon.tech")) {
  throw new Error("DIRECT_URL must point to Neon.");
}

const local = new Pool({ connectionString: localUrl });
const neon = new Pool({
  connectionString: neonUrl,
  ssl: { rejectUnauthorized: false },
});

const countRows = async (client, table) => {
  const result = await client.query(
    `SELECT COUNT(*)::int AS count FROM ${quote(table)}`
  );
  return result.rows[0].count;
};

async function main() {
  const apply = process.argv.includes("--apply");

  try {
    console.log("\nReading local database...");

    const sourceData = {};

    for (const table of tables) {
      const result = await local.query(`SELECT * FROM ${quote(table)}`);
      sourceData[table] = result.rows;
      console.log(`${table}: ${result.rows.length} local records`);
    }

    console.log("\nChecking Neon destination...");

    for (const table of tables) {
      const count = await countRows(neon, table);

      if (count !== 0) {
        throw new Error(
          `Neon table "${table}" contains ${count} records. Transfer cancelled.`
        );
      }
    }

    console.log("All Neon application tables are empty.");

    if (!apply) {
      console.log("\nPREVIEW ONLY — no records were transferred.");
      console.log("If these counts look correct, run the --apply command.");
      return;
    }

    console.log("\nStarting data transfer...");

    const client = await neon.connect();

    try {
      await client.query("BEGIN");

      for (const table of tables) {
        const rows = sourceData[table];

        if (table === "users") {
          for (const row of rows) {
            row.activeWorkspaceId = null;
          }
        }

        if (rows.length === 0) continue;

        const columns = Object.keys(rows[0]);
        const columnSql = columns.map(quote).join(", ");
        const placeholders = columns.map((_, index) => `$${index + 1}`).join(", ");

        for (const row of rows) {
          const values = columns.map((column) => row[column]);

          await client.query(
            `INSERT INTO ${quote(table)} (${columnSql}) VALUES (${placeholders})`,
            values
          );
        }

        console.log(`Transferred ${rows.length} records: ${table}`);
      }

      // Restore each user's active workspace after workspaces exist.
      for (const user of sourceData.users) {
        if (user.activeWorkspaceId !== null) {
          await client.query(
            'UPDATE "users" SET "activeWorkspaceId" = $1 WHERE "id" = $2',
            [user.activeWorkspaceId, user.id]
          );
        }
      }

      // Reset generated ID sequences to the imported maximum IDs.
      for (const table of [
        "users",
        "workspaces",
        "workspace_members",
        "workspace_invitations",
        "accounts",
        "projects",
        "tasks",
      ]) {
        await client.query(
          `SELECT setval(
            pg_get_serial_sequence($1, 'id'),
            COALESCE(MAX(id), 1),
            COUNT(*) > 0
          ) FROM ${quote(table)}`,
          [table]
        );
      }

      // Verify every table before committing.
      for (const table of tables) {
        const actual = await countRows(client, table);
        const expected = sourceData[table].length;

        if (actual !== expected) {
          throw new Error(
            `${table}: expected ${expected} records, found ${actual}.`
          );
        }

        console.log(`Verified ${table}: ${actual} records`);
      }

      await client.query("COMMIT");
      console.log("\nSUCCESS — local data has been transferred to Neon.");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await local.end();
    await neon.end();
  }
}

main().catch((error) => {
  console.error("\nTRANSFER STOPPED:", error.message);
  process.exitCode = 1;
});
