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

function startNextServer() {
  const port = process.env.PORT || "3000";
  const nextBin = binPath("next");
  console.log(`[CampusBite] Starting Next.js server on port ${port}...`);

  const child = spawn(nextBin, ["start", "-p", port], {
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
  await runMigrationsWithRetry();
  await seedIfEmpty();
  startNextServer();
}

main().catch((error) => {
  console.error("[CampusBite] Startup failed:", error);
  process.exit(1);
});
