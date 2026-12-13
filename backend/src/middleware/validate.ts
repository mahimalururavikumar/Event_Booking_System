import { NextFunction, Request, Response } from 'express';
import { ZodTypeAny } from 'zod';
import { ValidationError } from '../utils/errors';

export interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

const TARGETS = ['params', 'query', 'body'] as const;

export function validate(schemas: ValidationSchemas, errorCode = 'VALIDATION_ERROR') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const issues: Array<{ location: string; path: string; message: string }> = [];

    for (const target of TARGETS) {
      const schema = schemas[target];
      if (!schema) continue;

      const parsed = schema.safeParse(req[target]);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          issues.push({
            location: target,
            path: issue.path.join('.'),
            message: issue.message,
          });
        }
      } else if (target === 'query') {
        req.validatedQuery = parsed.data;
      } else {
        req[target] = parsed.data as Record<string, string>;
      }
    }

    if (issues.length > 0) {
      next(new ValidationError('Invalid request data', errorCode, issues));
      return;
    }

    next();
  };
}
