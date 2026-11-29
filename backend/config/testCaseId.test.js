import { describe, it, expect } from 'vitest';
import { getTestCaseIdError } from './testCaseId.js';

describe('getTestCaseIdError', () => {
  it('accepts an ID with a hyphen and no spaces', () => {
    expect(getTestCaseIdError('LOGIN-001')).toBeNull();
    expect(getTestCaseIdError('A-1')).toBeNull();
    expect(getTestCaseIdError('ABCDEFGH-123')).toBeNull(); // 12 characters
  });

  it('requires a value', () => {
    expect(getTestCaseIdError('')).toBe('Test case ID is required');
    expect(getTestCaseIdError(undefined)).toBe('Test case ID is required');
    expect(getTestCaseIdError(null)).toBe('Test case ID is required');
    expect(getTestCaseIdError(12)).toBe('Test case ID is required');
  });

  it('rejects spaces', () => {
    expect(getTestCaseIdError('AB -1')).toBe('Test case ID must not contain spaces');
    expect(getTestCaseIdError(' AB-1')).toBe('Test case ID must not contain spaces');
    expect(getTestCaseIdError('AB-1\t')).toBe('Test case ID must not contain spaces');
  });

  it('rejects more than 12 characters', () => {
    expect(getTestCaseIdError('ABCDEFGH-1234')).toBe('Test case ID must be at most 12 characters');
  });

  it('requires a hyphen', () => {
    expect(getTestCaseIdError('LOGIN001')).toBe("Test case ID must contain a '-'");
  });
});
