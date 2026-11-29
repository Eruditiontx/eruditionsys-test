export const testCaseIdMaxLength = 12;

/**
 * Checks a user-supplied test case ID such as "LOGIN-001".
 * Returns the reason it is not acceptable, or null when it is valid.
 */
export function getTestCaseIdError(value) {
  if (typeof value !== 'string' || value.length === 0) {
    return 'Test case ID is required';
  }
  if (/\s/.test(value)) {
    return 'Test case ID must not contain spaces';
  }
  if (value.length > testCaseIdMaxLength) {
    return `Test case ID must be at most ${testCaseIdMaxLength} characters`;
  }
  if (!value.includes('-')) {
    return "Test case ID must contain a '-'";
  }
  return null;
}
