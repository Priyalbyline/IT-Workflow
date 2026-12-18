import bcrypt from 'bcryptjs';

const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$/;

export function isBcryptHash(value) {
  return typeof value === 'string' && BCRYPT_HASH_PATTERN.test(value);
}

export function verifyPassword(password, storedPassword) {
  return isBcryptHash(storedPassword)
    ? bcrypt.compare(password, storedPassword)
    : Promise.resolve(password === storedPassword);
}
