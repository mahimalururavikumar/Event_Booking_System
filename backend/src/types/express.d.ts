import { Role } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  role: Role;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
    validatedQuery?: unknown;
  }
}
