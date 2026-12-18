import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { DuplicateEmailError } from '../repositories/userRepository.js';

const { jwtSecret, sessionTtlSeconds, bcryptRounds } = config.auth;

// A bcrypt comparison runs even when the user does not exist, so response time
// does not reveal whether an email is registered (timing-attack mitigation).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', bcryptRounds);

/**
 * `ver` is the user's tokenVersion. Changing the password increases it, so every
 * session signed before the change stops working (see loadUser).
 */
export function signSession(user) {
  return jwt.sign({ sub: user.id, ver: user.tokenVersion ?? 0 }, jwtSecret, {
    algorithm: 'HS256',
    expiresIn: sessionTtlSeconds,
  });
}

export function verifySession(token) {
  return jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
}

export function createAuthService({ userRepository, bookmarkRepository, historyRepository }) {
  async function checkPassword(user, password, field) {
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      const message = 'Your current password is incorrect.';
      throw new AppError(400, message, [{ field, message }]);
    }
  }

  return {
    async register({ name, email, password }) {
      const duplicate = () => new AppError(409, 'An account with this email already exists.');
      if (await userRepository.findByEmail(email)) throw duplicate();
      const passwordHash = await bcrypt.hash(password, bcryptRounds);
      try {
        const user = await userRepository.create({ name, email, passwordHash });
        return { user, token: signSession(user) };
      } catch (err) {
        // Two sign-ups with the same email at the same moment: the storage layer has the final say.
        if (err instanceof DuplicateEmailError) throw duplicate();
        throw err;
      }
    },

    async login({ email, password }) {
      const user = await userRepository.findByEmail(email);
      const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
      if (!user || !valid) {
        throw new AppError(401, 'Invalid email or password.');
      }
      return { user, token: signSession(user) };
    },

    /** Returns a new session for this device; sessions on other devices are signed out. */
    async changePassword(user, { currentPassword, newPassword }) {
      await checkPassword(user, currentPassword, 'currentPassword');
      const updated = await userRepository.updatePassword(user.id, await bcrypt.hash(newPassword, bcryptRounds));
      if (!updated) throw new AppError(401, 'Invalid session. Please sign in again.');
      return { user: updated, token: signSession(updated) };
    },

    /** Deletes the user and everything stored about them (right to erasure). */
    async deleteAccount(user, { password }) {
      await checkPassword(user, password, 'password');
      // Saved articles and reading history first: if this fails the account still exists
      // and the user can retry, so no data is left behind without an owner.
      await bookmarkRepository.removeAllForUser(user.id);
      await historyRepository.clear(user.id);
      await userRepository.delete(user.id);
    },
  };
}
