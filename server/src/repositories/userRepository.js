import crypto from 'node:crypto';
import { DEFAULT_CATEGORIES } from '../constants/categories.js';

/** Abstracts access to user data; the service layer does not know storage details. */
export function createUserRepository(store) {
  const users = () => store.read().users;

  return {
    findById(id) {
      return users().find((u) => u.id === id) ?? null;
    },

    findByEmail(email) {
      const normalized = email.trim().toLowerCase();
      return users().find((u) => u.email === normalized) ?? null;
    },

    async create({ name, email, passwordHash }) {
      const now = new Date().toISOString();
      const user = {
        id: crypto.randomUUID(),
        name,
        email: email.trim().toLowerCase(),
        passwordHash,
        categories: [...DEFAULT_CATEGORIES],
        createdAt: now,
        updatedAt: now,
      };
      await store.update((data) => {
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
  };
}

/** Strips sensitive fields such as the password hash before sending to the client. */
export function toPublicUser(user) {
  const { passwordHash, ...rest } = user;
  return rest;
}
