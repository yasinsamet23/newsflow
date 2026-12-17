import { z } from 'zod';
import { CATEGORY_IDS, isValidCategory } from '../constants/categories.js';
import { MAX_PAGE } from '../services/news/newsService.js';

const email = z
  .string({ error: 'Email is required.' })
  .trim()
  .toLowerCase()
  .max(254, 'Email is too long.')
  .email('Please enter a valid email address.');

const category = z.string().refine(isValidCategory, 'Invalid category.');

export const registerSchema = z.object({
  name: z
    .string({ error: 'Full name is required.' })
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(60, 'Full name must be at most 60 characters.'),
  email,
  password: z
    .string({ error: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(72, 'Password must be at most 72 characters.')
    .regex(/\p{L}/u, 'Password must contain at least one letter.')
    .regex(/\d/, 'Password must contain at least one number.'),
});

export const loginSchema = z.object({
  email,
  password: z.string({ error: 'Password is required.' }).min(1, 'Password is required.').max(72),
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
