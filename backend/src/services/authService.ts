import { Role } from '@prisma/client';
import { UserRepository } from '../repositories/userRepository';
import { ConflictError, UnauthorizedError } from '../utils/errors';
import { signAccessToken } from '../utils/jwt';
import { hashPassword, verifyPassword } from '../utils/password';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface LoginResult {
  token: string;
  user: PublicUser;
}

export class AuthService {
  constructor(private readonly userRepo: UserRepository) {}

  /**
   * Registers a new standard USER account with a normalized lowercase email
   * and bcrypt-hashed password, rejecting duplicate emails.
   */
  async register(input: RegisterInput): Promise<PublicUser> {
    const email = input.email.trim().toLowerCase();
    const name = input.name.trim();

    const existing = await this.userRepo.findByEmail(email);
    if (existing) {
      throw new ConflictError('Email already registered', 'EMAIL_EXISTS');
    }

    const passwordHash = await hashPassword(input.password);
    // Role is always forced to USER on self-registration regardless of caller input.
    const user = await this.userRepo.create({
      name,
      email,
      passwordHash,
      role: 'USER',
    });

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }

  /**
   * Authenticates a user by email and password and issues a signed JWT.
   * Uses an identical 401 message for unknown emails and wrong passwords.
   */
  async login(input: LoginInput): Promise<LoginResult> {
    const email = input.email.trim().toLowerCase();
    const user = await this.userRepo.findByEmail(email);

    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const token = signAccessToken({ sub: user.id, role: user.role });

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }
}
