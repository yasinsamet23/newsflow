import { MongoClient } from 'mongodb';

/**
 * Opens the MongoDB connection. Fails fast (10 s) with a clear message instead
 * of hanging when the address, password or network access list is wrong.
 */
export async function connectMongo(uri, dbName) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  try {
    await client.connect();
    const db = client.db(dbName);
    await db.command({ ping: 1 });
    return { client, db };
  } catch (err) {
    await client.close().catch(() => {});
    // The URI contains the database password: strip any credentials before showing the reason.
    const reason = String(err.message).replace(/\/\/[^@/\s]+@/g, '//***@');
    throw new Error(
      `Could not connect to MongoDB: ${reason}\n` +
        "Check MONGODB_URI, the database user's password and the Network Access list in MongoDB Atlas.",
    );
  }
}
