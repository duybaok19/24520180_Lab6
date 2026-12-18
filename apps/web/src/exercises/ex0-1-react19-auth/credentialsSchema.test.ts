import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from './credentialsSchema';

const validLogin = { email: 'an@example.com', password: '12345678' };

describe('loginSchema', () => {
  it('accepts a valid email and an 8 character password', () => {
    expect(loginSchema.safeParse(validLogin).success).toBe(true);
  });

  it('rejects an invalid email', () => {
    expect(loginSchema.safeParse({ ...validLogin, email: 'khong-phai-email' }).success).toBe(false);
  });

  it('rejects a 7 character password', () => {
    expect(loginSchema.safeParse({ ...validLogin, password: '1234567' }).success).toBe(false);
  });

  it('rejects missing fields', () => {
    expect(loginSchema.safeParse({}).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'an@example.com' }).success).toBe(false);
  });

  it('rejects values that are not strings', () => {
    expect(loginSchema.safeParse({ email: 123, password: 12345678 }).success).toBe(false);
  });
});

describe('registerSchema', () => {
  const validRegister = { ...validLogin, username: 'binh' };

  it('accepts a valid registration', () => {
    expect(registerSchema.safeParse(validRegister).success).toBe(true);
  });

  it('rejects a username shorter than 3 characters', () => {
    expect(registerSchema.safeParse({ ...validRegister, username: 'ab' }).success).toBe(false);
  });

  it('counts the username length after trimming spaces', () => {
    expect(registerSchema.safeParse({ ...validRegister, username: '  ab  ' }).success).toBe(false);
  });

  it('accepts 3 and 20 character usernames but not 21', () => {
    expect(registerSchema.safeParse({ ...validRegister, username: 'abc' }).success).toBe(true);
    expect(registerSchema.safeParse({ ...validRegister, username: 'a'.repeat(20) }).success).toBe(true);
    expect(registerSchema.safeParse({ ...validRegister, username: 'a'.repeat(21) }).success).toBe(false);
  });

  it('returns the trimmed username', () => {
    const result = registerSchema.safeParse({ ...validRegister, username: '  binh  ' });
    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({ username: 'binh' });
  });

  it('still applies the login rules', () => {
    expect(registerSchema.safeParse({ ...validRegister, email: 'sai' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...validRegister, password: '123' }).success).toBe(false);
  });
});