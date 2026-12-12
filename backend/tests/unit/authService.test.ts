import bcrypt from 'bcryptjs';
import { AuthService } from '../../src/services/authService';
import { ConflictError } from '../../src/utils/errors';
import { FakeUserRepository } from '../helpers/fakeUserRepository';

describe('AuthService.register', () => {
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
