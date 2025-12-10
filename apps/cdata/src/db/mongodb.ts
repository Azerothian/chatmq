import type { MongoClient, Db } from "mongodb";

let cachedDb: Db | null = null;

export async function getDatabase(client: MongoClient): Promise<Db> {
  if (cachedDb) {
    return cachedDb;
  }

  cachedDb = client.db("chatmq");
  return cachedDb;
}
