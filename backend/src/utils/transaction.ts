import mongoose, { ClientSession } from 'mongoose';

let cachedReplicaSetSupport: boolean | null = null;

async function supportsTransactions(): Promise<boolean> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return false;
  }
  if (cachedReplicaSetSupport !== null) {
    return cachedReplicaSetSupport;
  }
  try {
    const info = await mongoose.connection.db.admin().command({ hello: 1 });
    cachedReplicaSetSupport = Boolean(info?.setName || info?.msg === 'isdbgrid');
  } catch {
    cachedReplicaSetSupport = false;
  }
  return cachedReplicaSetSupport;
}

export function resetTransactionSupportCache(): void {
  cachedReplicaSetSupport = null;
}

/**
 * Runs a database operation inside a MongoDB multi-document transaction when connected to
 * a replica set (Atlas / production). Falls back cleanly on standalone local mongod
 * and disconnected unit-test mocks, where callers rely on conditional atomic updates.
 */
export async function runWithOptionalTransaction<T>(
  work: (session?: ClientSession) => Promise<T>
): Promise<T> {
  if (!(await supportsTransactions())) {
    return work(undefined);
  }

  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
