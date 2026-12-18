import { z } from 'zod';
import { CATEGORY_IDS, isValidCategory } from '../constants/categories.js';
import { MAX_PAGE } from '../services/news/newsService.js';
import { safeUrl } from '../utils/article.js';

const email = z
  .string({ error: 'Email is required.' })
  .trim()
  .toLowerCase()
  .max(254, 'Email is too long.')
  .email('Please enter a valid email address.');

const category = z.string().refine(isValidCategory, 'Invalid category.');

/** The password rules for sign-up and password changes (72 = bcrypt's input limit). */
function newPassword(label = 'Password') {
  return z
    .string({ error: `${label} is required.` })
    .min(8, `${label} must be at least 8 characters.`)
    .max(72, `${label} must be at most 72 characters.`)
    .regex(/\p{L}/u, `${label} must contain at least one letter.`)
    .regex(/\d/, `${label} must contain at least one number.`);
}

const currentPassword = () =>
  z
    .string({ error: 'Please enter your current password.' })
    .min(1, 'Please enter your current password.')
    .max(72);

export const registerSchema = z.object({
  name: z
    .string({ error: 'Full name is required.' })
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(60, 'Full name must be at most 60 characters.'),
  email,
  password: newPassword(),
});

export const loginSchema = z.object({
  email,
  password: z.string({ error: 'Password is required.' }).min(1, 'Password is required.').max(72),
});

export const changePasswordSchema = z
  .object({
    currentPassword: currentPassword(),
    newPassword: newPassword('New password'),
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    message: 'The new password must be different from the current one.',
    path: ['newPassword'],
  });

/** Deleting the account asks for the password again, so an unattended signed-in browser is not enough. */
export const deleteAccountSchema = z.object({
  password: currentPassword(),
});

export const preferencesSchema = z.object({
  categories: z
    .array(category, { error: 'A list of categories is required.' })
    .min(1, 'Please select at least one category.')
    .max(CATEGORY_IDS.length)
    .transform((list) => [...new Set(list)]),
});

const page = z.coerce
  .number()
  .int()
  .min(1, 'Page must be at least 1.')
  .max(MAX_PAGE, `You can go up to page ${MAX_PAGE}.`)
  .default(1);

export const newsQuerySchema = z
  .object({
    category: category.optional(),
    q: z.string().trim().max(100, 'Search query is too long.').optional(),
    page,
  })
  .refine((v) => v.category || v.q, { message: 'A category or search query is required.' });

export const feedQuerySchema = z.object({ page });

const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => v || null);

/**
 * An article sent by the client (to save it, or to mark it as read).
 * Unknown fields (and any client-side id) are dropped; the server derives the id from the URL.
 */
export const articleSchema = z.object({
  title: z.string({ error: 'Title is required.' }).trim().min(1, 'Title is required.').max(300, 'Title is too long.'),
  url: z
    .string({ error: 'A link is required.' })
    .max(2048, 'Link is too long.')
    .refine((v) => safeUrl(v) !== null, 'Only http(s) links can be saved.'),
  description: optionalText(1000),
  imageUrl: z.string().max(2048).nullish(),
  source: optionalText(100),
  author: optionalText(200),
  publishedAt: z
    .string()
    .max(40)
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid publish date.')
    .nullish(),
  category: category.nullish(),
});

/** Article ids are the first 16 hex characters of the SHA-1 of the article URL. */
export const bookmarkParamsSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{16}$/, 'Invalid article id.'),
});
