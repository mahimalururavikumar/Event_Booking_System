import crypto from 'crypto';
import { CreateUserInput, UserRecord, UserRepository } from '../../src/repositories/userRepository';
import { ConflictError } from '../../src/utils/errors';

export class FakeUserRepository implements UserRepository {
  private readonly users: UserRecord[] = [];

  async findByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    return this.users.find((u) => u.email === normalized) ?? null;
  }

  async create(data: CreateUserInput): Promise<UserRecord> {
    const normalized = data.email.trim().toLowerCase();
    if (this.users.some((u) => u.email === normalized)) {
      throw new ConflictError('Email already registered', 'EMAIL_EXISTS');
    }

    const record: UserRecord = {
      id: crypto.randomUUID(),
      name: data.name,
      email: normalized,
      passwordHash: data.passwordHash,
      role: data.role,
    };
    this.users.push(record);
    return { ...record };
  }

  getAll(): UserRecord[] {
    return this.users.map((u) => ({ ...u }));
  }
}
