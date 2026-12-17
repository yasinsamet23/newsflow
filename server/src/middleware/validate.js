import { AppError } from '../utils/AppError.js';

/**
 * Validates the request body/query with a Zod schema.
 * The validated, sanitized data is written to req.valid.{body,query}.
 */
export const validate = (schemas) => (req, _res, next) => {
  req.valid = {};
  for (const part of ['body', 'query', 'params']) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
      return next(new AppError(400, details[0]?.message || 'Invalid request.', details));
    }
    req.valid[part] = result.data;
  }
  next();
};
