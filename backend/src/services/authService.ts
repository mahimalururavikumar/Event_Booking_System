import { Role } from '@prisma/client';
import { UserRepository } from '../repositories/userRepository';
import { ConflictError } from '../utils/errors';
import { hashPassword } from '../utils/password';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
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
}
