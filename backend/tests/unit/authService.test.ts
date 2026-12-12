import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { AuthService } from '../../src/services/authService';
import { ConflictError, UnauthorizedError } from '../../src/utils/errors';
import { FakeUserRepository } from '../helpers/fakeUserRepository';
import { env } from '../../src/config/env';

describe('AuthService', () => {
  describe('register', () => {
    it('creates a USER with lowercase email, bcrypt-hashed password, and no passwordHash returned', async () => {
      const userRepo = new FakeUserRepository();
      const authService = new AuthService(userRepo);

      const user = await authService.register({
        name: '  Alice Example  ',
        email: 'Alice.Test@Example.COM',
        password: 'Password123!',
      });

      expect(user).toEqual({
        id: expect.any(String),
        name: 'Alice Example',
        email: 'alice.test@example.com',
        role: 'USER',
      });
      expect(user).not.toHaveProperty('password');
      expect(user).not.toHaveProperty('passwordHash');

      const stored = await userRepo.findByEmail('alice.test@example.com');
      expect(stored).not.toBeNull();
      expect(stored!.passwordHash).not.toBe('Password123!');
      expect(await bcrypt.compare('Password123!', stored!.passwordHash)).toBe(true);
    });

    it('rejects duplicate email case-insensitively with ConflictError', async () => {
      const userRepo = new FakeUserRepository();
      const authService = new AuthService(userRepo);

      await authService.register({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      await expect(
        authService.register({
          name: 'Alice Two',
          email: 'ALICE@Example.COM',
          password: 'AnotherPassword123!',
        }),
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('login', () => {
    it('returns a signed JWT with sub, role, exp and public user on valid credentials', async () => {
      const userRepo = new FakeUserRepository();
      const authService = new AuthService(userRepo);

      const created = await authService.register({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      const result = await authService.login({
        email: 'ALICE@Example.com',
        password: 'Password123!',
      });

      expect(result.user).toEqual(created);
      expect(result.user).not.toHaveProperty('passwordHash');

      const decoded = jwt.verify(result.token, env.JWT_SECRET) as jwt.JwtPayload;
      expect(decoded.sub).toBe(created.id);
      expect(decoded.role).toBe('USER');
      expect(typeof decoded.exp).toBe('number');
    });

    it('throws the exact same 401 message for unknown email and wrong password', async () => {
      const userRepo = new FakeUserRepository();
      const authService = new AuthService(userRepo);

      await authService.register({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      let unknownEmailErr: unknown;
      let wrongPasswordErr: unknown;

      try {
        await authService.login({ email: 'missing@example.com', password: 'Password123!' });
      } catch (err) {
        unknownEmailErr = err;
      }

      try {
        await authService.login({ email: 'alice@example.com', password: 'WrongPassword!' });
      } catch (err) {
        wrongPasswordErr = err;
      }

      expect(unknownEmailErr).toBeInstanceOf(UnauthorizedError);
      expect(wrongPasswordErr).toBeInstanceOf(UnauthorizedError);
      expect((unknownEmailErr as UnauthorizedError).message).toBe(
        (wrongPasswordErr as UnauthorizedError).message,
      );
    });
  });
});
