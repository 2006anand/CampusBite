import { Prisma, PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * Detects retryable write-conflict / deadlock errors across PostgreSQL and MySQL/InnoDB
 * (Prisma maps InnoDB ER_LOCK_DEADLOCK 1213 and serialization failures to P2034).
 */
export function isRetryableTransactionError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return err.code === "P2034";
  }
  if (err instanceof Error) {
    const msg = err.message;
    return (
      msg.includes("Deadlock found") ||
      msg.includes("Lock wait timeout exceeded") ||
      msg.includes("P2034")
    );
  }
  return false;
}

/**
 * Executes a Serializable transaction with a bounded retry on InnoDB deadlocks / write conflicts.
 */
export async function runSerializableTransaction<T>(
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  maxAttempts = 3
): Promise<T> {
  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      return await prisma.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (err) {
      if (!isRetryableTransactionError(err) || attempt >= maxAttempts) {
        throw err;
      }
      const delayMs = 25 + Math.floor(Math.random() * 50);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}
