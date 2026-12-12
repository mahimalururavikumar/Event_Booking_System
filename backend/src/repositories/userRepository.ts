import { Prisma, PrismaClient, Role } from '@prisma/client';
import { ConflictError } from '../utils/errors';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
}

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
}

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  create(data: CreateUserInput): Promise<UserRecord>;
}

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: {
        id: true,
        name: true,
        email: true,
        passwordHash: true,
        role: true,
      },
    });
  }

  async create(data: CreateUserInput): Promise<UserRecord> {
    try {
      return await this.prisma.user.create({
        data: {
          name: data.name,
          email: data.email.trim().toLowerCase(),
          passwordHash: data.passwordHash,
          role: data.role,
        },
        select: {
          id: true,
          name: true,
          email: true,
          passwordHash: true,
          role: true,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError('Email already registered', 'EMAIL_EXISTS');
      }
      throw err;
    }
  }
}
