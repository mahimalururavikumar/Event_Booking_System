import jwt from 'jsonwebtoken';
import { NextFunction, Request, Response } from 'express';
import { authenticate } from '../../src/middleware/authenticate';
import { requireAdmin } from '../../src/middleware/requireAdmin';
import { ForbiddenError, UnauthorizedError } from '../../src/utils/errors';
import { env } from '../../src/config/env';

describe('Auth middlewares', () => {
  const res = {} as Response;

  describe('authenticate', () => {
    it('rejects missing Authorization header with 401', () => {
      const req = { headers: {} } as Request;
      const next = jest.fn() as jest.MockedFunction<NextFunction>;

      authenticate(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });

    it('rejects malformed Authorization header with 401', () => {
      const req = { headers: { authorization: 'Basic abc123' } } as Request;
      const next = jest.fn() as jest.MockedFunction<NextFunction>;

      authenticate(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });

    it('rejects tampered token with 401', () => {
      const token = jwt.sign({ sub: 'user-1', role: 'USER' }, 'wrong-secret', { expiresIn: '1h' });
      const req = { headers: { authorization: `Bearer ${token}` } } as Request;
      const next = jest.fn() as jest.MockedFunction<NextFunction>;

      authenticate(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });

    it('rejects expired token with 401', () => {
      const token = jwt.sign({ sub: 'user-1', role: 'USER' }, env.JWT_SECRET, { expiresIn: -10 });
      const req = { headers: { authorization: `Bearer ${token}` } } as Request;
      const next = jest.fn() as jest.MockedFunction<NextFunction>;

      authenticate(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });

    it('attaches req.user and calls next() for a valid token', () => {
      const token = jwt.sign({ sub: 'user-1', role: 'USER' }, env.JWT_SECRET, { expiresIn: '1h' });
      const req = { headers: { authorization: `Bearer ${token}` } } as Request;
      const next = jest.fn() as jest.MockedFunction<NextFunction>;

      authenticate(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(req.user).toEqual({ id: 'user-1', role: 'USER' });
    });
  });

  describe('requireAdmin', () => {
    it('returns 403 ForbiddenError for a USER', () => {
      const req = { user: { id: 'user-1', role: 'USER' } } as Request;
      const next = jest.fn() as jest.MockedFunction<NextFunction>;

      requireAdmin(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
    });

    it('passes for an ADMIN', () => {
      const req = { user: { id: 'admin-1', role: 'ADMIN' } } as Request;
      const next = jest.fn() as jest.MockedFunction<NextFunction>;

      requireAdmin(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });
  });
});
