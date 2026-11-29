import { describe, it, expect } from 'vitest';
import { getTestCaseIdError } from './testCaseId';

describe('getTestCaseIdError', () => {
  it('accepts an ID with a hyphen and no spaces', () => {
    expect(getTestCaseIdError('LOGIN-001')).toBeNull();
    expect(getTestCaseIdError('A-1')).toBeNull();
    expect(getTestCaseIdError('ABCDEFGH-123')).toBeNull(); // 12 characters
  });

  it('requires a value', () => {
    expect(getTestCaseIdError('')).toBe('required');
    expect(getTestCaseIdError(null)).toBe('required');
    expect(getTestCaseIdError(undefined)).toBe('required');
  });

  it('rejects spaces', () => {
    expect(getTestCaseIdError('AB -1')).toBe('noSpaces');
    expect(getTestCaseIdError(' AB-1')).toBe('noSpaces');
    expect(getTestCaseIdError(' ')).toBe('noSpaces');
  });

  it('rejects more than 12 characters', () => {
    expect(getTestCaseIdError('ABCDEFGH-1234')).toBe('tooLong');
  });

  it('requires a hyphen', () => {
    expect(getTestCaseIdError('LOGIN001')).toBe('needsHyphen');
  });
});
