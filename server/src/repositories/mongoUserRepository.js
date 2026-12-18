import crypto from 'node:crypto';
import { DEFAULT_CATEGORIES } from '../constants/categories.js';
import { DuplicateEmailError, normalizeEmail } from './userRepository.js';

const DUPLICATE_KEY = 11000;

/** MongoDB stores the id in `_id`; the rest of the app uses `id`. */
function toUser(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return { id: _id, ...rest };
}

/**
 * MongoDB version of the user repository. Same interface and same user shape
 * as the JSON-file version, so services and routes do not change.
 */
export async function createMongoUserRepository(db) {
  const users = db.collection('users');
  // The unique index is what really prevents two accounts with the same email.
  await users.createIndex({ email: 1 }, { unique: true });

  return {
    async findById(id) {
      return toUser(await users.findOne({ _id: id }));
    },

    async findByEmail(email) {
      return toUser(await users.findOne({ email: normalizeEmail(email) }));
    },

    async create({ name, email, passwordHash }) {
      const now = new Date().toISOString();
      const doc = {
        _id: crypto.randomUUID(),
        name,
        email: normalizeEmail(email),
        passwordHash,
        categories: [...DEFAULT_CATEGORIES],
        createdAt: now,
        updatedAt: now,
      };
      try {
        await users.insertOne(doc);
      } catch (err) {
        if (err.code === DUPLICATE_KEY) throw new DuplicateEmailError();
        throw err;
      }
      return toUser(doc);
    },

    async updateCategories(id, categories) {
      const doc = await users.findOneAndUpdate(
        { _id: id },
        { $set: { categories, updatedAt: new Date().toISOString() } },
        { returnDocument: 'after' },
      );
      return toUser(doc);
    },

    async updatePassword(id, passwordHash) {
      const doc = await users.findOneAndUpdate(
        { _id: id },
        { $set: { passwordHash, updatedAt: new Date().toISOString() }, $inc: { tokenVersion: 1 } },
        { returnDocument: 'after' },
      );
      return toUser(doc);
    },

    async delete(id) {
      const { deletedCount } = await users.deleteOne({ _id: id });
      return deletedCount === 1;
    },
  };
}
