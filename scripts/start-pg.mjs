import EmbeddedPostgres from "embedded-postgres";
import path from "node:path";
import fs from "node:fs";

const dataDir = path.resolve(process.cwd(), "pgdata");
const isFirstRun = !fs.existsSync(path.join(dataDir, "PG_VERSION"));

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: "postgres",
  password: "postgres",
  port: 54322,
  persistent: true,
});

async function main() {
  if (isFirstRun) {
    await pg.initialise();
  }
  await pg.start();
  if (isFirstRun) {
    await pg.createDatabase("campusbite");
  }
  console.log("Embedded PostgreSQL running on 127.0.0.1:54322 (db: campusbite)");
}

main().catch((err) => {
  console.error("Failed to start embedded Postgres:", err);
  process.exit(1);
});

process.on("SIGINT", async () => {
  await pg.stop();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await pg.stop();
  process.exit(0);
});
