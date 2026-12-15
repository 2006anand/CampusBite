import { execFileSync, spawn } from "node:child_process";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const rootDir = process.cwd();
const binDir = path.join(rootDir, "node_modules", ".bin");
const isWin = process.platform === "win32";

function binPath(name) {
  return path.join(binDir, isWin ? `${name}.cmd` : name);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runMigrationsWithRetry(maxAttempts = 5) {
  const prismaBin = binPath("prisma");
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      console.log(
        `[CampusBite] Running prisma migrate deploy (attempt ${attempt}/${maxAttempts})...`
      );
      execFileSync(prismaBin, ["migrate", "deploy"], {
        stdio: "inherit",
        cwd: rootDir,
        env: process.env,
      });
      return;
    } catch (error) {
      if (attempt === maxAttempts) {
        throw error;
      }
      console.warn(
        `[CampusBite] Migration attempt ${attempt} failed; retrying in 3s...`
      );
      await sleep(3000);
    }
  }
}

async function seedIfEmpty() {
  const prisma = new PrismaClient();
  try {
    const [userCount, categoryCount] = await Promise.all([
      prisma.user.count(),
      prisma.category.count(),
    ]);

    if (userCount === 0 && categoryCount === 0) {
      console.log(
        "[CampusBite] Fresh empty database detected — seeding initial menu, settings, and demo accounts..."
      );
      const tsxBin = binPath("tsx");
      execFileSync(tsxBin, [path.join(rootDir, "prisma", "seed.ts")], {
        stdio: "inherit",
        cwd: rootDir,
        env: process.env,
      });
    } else {
      console.log(
        `[CampusBite] Database already initialized (${userCount} users, ${categoryCount} categories) — skipping seed.`
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

function resolveDatabaseUrl() {
  if (!process.env.DATABASE_URL) {
    let fallback =
      process.env.MYSQL_URL ||
      process.env.MYSQL_PRIVATE_URL ||
      process.env.MYSQL_PUBLIC_URL ||
      process.env.DATABASE_PRIVATE_URL ||
      process.env.DATABASE_PUBLIC_URL;
    if (!fallback && process.env.MYSQLHOST && process.env.MYSQLUSER && process.env.MYSQLDATABASE) {
      const user = encodeURIComponent(process.env.MYSQLUSER);
      const pass = process.env.MYSQLPASSWORD
        ? `:${encodeURIComponent(process.env.MYSQLPASSWORD)}`
        : "";
      const mysqlPort = process.env.MYSQLPORT || "3306";
      fallback = `mysql://${user}${pass}@${process.env.MYSQLHOST}:${mysqlPort}/${process.env.MYSQLDATABASE}`;
    }
    if (fallback) {
      process.env.DATABASE_URL = fallback;
      console.log(
        "[CampusBite] DATABASE_URL not set; using fallback MySQL URL variable."
      );
    }
  }

  if (!process.env.DATABASE_URL) {
    console.error(
      "[CampusBite] ERROR: DATABASE_URL is missing in Railway Variables. Add a MySQL service and link DATABASE_URL (e.g. ${{MySQL.DATABASE_URL}}) on this service, then redeploy."
    );
    process.exit(1);
  }
}

function startNextServer() {
  const port = process.env.PORT || "3000";
  const host = "0.0.0.0";
  const nextBin = binPath("next");
  console.log(
    `[CampusBite] Starting Next.js server on ${host}:${port} (AUTH_SECRET=${process.env.AUTH_SECRET ? "set" : "missing"})...`
  );

  const child = spawn(nextBin, ["start", "-H", host, "-p", port], {
    stdio: "inherit",
    cwd: rootDir,
    env: process.env,
  });

  const forwardSignal = (signal) => {
    if (!child.killed) {
      child.kill(signal);
    }
  };

  process.on("SIGTERM", () => forwardSignal("SIGTERM"));
  process.on("SIGINT", () => forwardSignal("SIGINT"));

  child.on("exit", (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
    } else {
      process.exit(code ?? 0);
    }
  });
}

async function main() {
  resolveDatabaseUrl();
  await runMigrationsWithRetry();
  await seedIfEmpty();
  startNextServer();
}

main().catch((error) => {
  console.error("[CampusBite] Startup failed:", error);
  process.exit(1);
});
