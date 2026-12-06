import { Injectable } from '@nestjs/common';
import { hash as hashPassword, verify as verifyPassword } from '@node-rs/argon2';

const ARGON2ID_ALGORITHM = 2;
const MEMORY_COST_KIB = 19_456;
const TIME_COST = 2;
const PARALLELISM = 1;

const passwordOptions = {
  algorithm: ARGON2ID_ALGORITHM,
  memoryCost: MEMORY_COST_KIB,
  parallelism: PARALLELISM,
  timeCost: TIME_COST,
} as const;

@Injectable()
export class PasswordHasher {
  hash(password: string): Promise<string> {
    return hashPassword(password, passwordOptions);
  }

  async verify(password: string, passwordHash: string | null): Promise<boolean> {
    if (passwordHash === null) {
      await this.hash(password);
      return false;
    }

    return verifyPassword(passwordHash, password, passwordOptions);
  }
}
