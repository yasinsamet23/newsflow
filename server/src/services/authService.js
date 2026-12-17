import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const { jwtSecret, sessionTtlSeconds, bcryptRounds } = config.auth;

// A bcrypt comparison runs even when the user does not exist, so response time
// does not reveal whether an email is registered (timing-attack mitigation).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', bcryptRounds);

export function signSession(userId) {
  return jwt.sign({ sub: userId }, jwtSecret, { algorithm: 'HS256', expiresIn: sessionTtlSeconds });
}

export function verifySession(token) {
  return jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
}

export function createAuthService({ userRepository }) {
  return {
    async register({ name, email, password }) {
      if (userRepository.findByEmail(email)) {
        throw new AppError(409, 'An account with this email already exists.');
      }
      const passwordHash = await bcrypt.hash(password, bcryptRounds);
      const user = await userRepository.create({ name, email, passwordHash });
      return { user, token: signSession(user.id) };
    },

    async login({ email, password }) {
      const user = userRepository.findByEmail(email);
      const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
      if (!user || !valid) {
        throw new AppError(401, 'Invalid email or password.');
      }
      return { user, token: signSession(user.id) };
    },
  };
}
