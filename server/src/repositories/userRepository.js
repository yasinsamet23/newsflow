import crypto from 'node:crypto';
import { DEFAULT_CATEGORIES } from '../constants/categories.js';

/** Thrown by any repository when the email is already registered. */
export class DuplicateEmailError extends Error {
  constructor() {
    super('An account with this email already exists.');
    this.name = 'DuplicateEmailError';
  }
}

export const normalizeEmail = (email) => email.trim().toLowerCase();

/**
 * Abstracts access to user data; the service layer does not know storage details.
 * Every method is async, so this JSON-file version and the MongoDB version
 * (mongoUserRepository.js) can be swapped without changing any caller.
 */
export function createUserRepository(store) {
  const users = () => store.read().users;

  return {
    async findById(id) {
      return users().find((u) => u.id === id) ?? null;
    },

    async findByEmail(email) {
      const normalized = normalizeEmail(email);
      return users().find((u) => u.email === normalized) ?? null;
    },

    async create({ name, email, passwordHash }) {
      const now = new Date().toISOString();
      const user = {
        id: crypto.randomUUID(),
        name,
        email: normalizeEmail(email),
        passwordHash,
        categories: [...DEFAULT_CATEGORIES],
        createdAt: now,
        updatedAt: now,
      };
      await store.update((data) => {
        if (data.users.some((u) => u.email === user.email)) throw new DuplicateEmailError();
        data.users.push(user);
      });
      return user;
    },

    async updateCategories(id, categories) {
      return store.update((data) => {
        const user = data.users.find((u) => u.id === id);
        if (!user) return null;
        user.categories = categories;
        user.updatedAt = new Date().toISOString();
        return user;
      });
    },

    /** Saves the new hash and bumps tokenVersion, which ends every session issued before. */
    async updatePassword(id, passwordHash) {
      return store.update((data) => {
        const user = data.users.find((u) => u.id === id);
        if (!user) return null;
        user.passwordHash = passwordHash;
        user.tokenVersion = (user.tokenVersion ?? 0) + 1;
        user.updatedAt = new Date().toISOString();
        return user;
      });
    },

    /** Returns true when the user was deleted. */
    async delete(id) {
      return store.update((data) => {
        const index = data.users.findIndex((u) => u.id === id);
        if (index === -1) return false;
        data.users.splice(index, 1);
        return true;
      });
    },
  };
}

/** Strips sensitive and internal fields (password hash, session version) before sending to the client. */
export function toPublicUser(user) {
  const { passwordHash, tokenVersion, ...rest } = user;
  return rest;
}
