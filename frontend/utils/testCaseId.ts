export const testCaseIdMaxLength = 12;

export type TestCaseIdError = 'required' | 'noSpaces' | 'tooLong' | 'needsHyphen';

/**
 * Checks a test case ID such as "LOGIN-001" with the same rules as the backend
 * (backend/config/testCaseId.js). Returns why it is not acceptable, or null when it is valid.
 */
export function getTestCaseIdError(value: string | null | undefined): TestCaseIdError | null {
  if (!value) {
    return 'required';
  }
  if (/\s/.test(value)) {
    return 'noSpaces';
  }
  if (value.length > testCaseIdMaxLength) {
    return 'tooLong';
  }
  if (!value.includes('-')) {
    return 'needsHyphen';
  }
  return null;
}
