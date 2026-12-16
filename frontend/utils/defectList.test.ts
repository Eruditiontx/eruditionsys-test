import { describe, it, expect } from 'vitest';
import {
  buildDefectQuery,
  canSearch,
  defectFilterMaxLengths,
  defectsPageSize,
  digitsOnly,
  emptyDefectFilters,
  getPaginationState,
  getTargetPage,
  isNumericId,
  parseDefectQuery,
} from './defectList';

const filled = {
  testCaseId: '3114',
  defectId: '7',
  area: 'backend',
  buildVersion: '1.4.2-RC1',
  priority: 'High',
  reporter: 'Ada Lovelace',
  assignee: 'Grace Hopper',
  status: 'Open',
};

describe('numeric boxes (Test Case Id, Defect Id)', () => {
  it('keeps digits only', () => {
    expect(digitsOnly('12a-3 4.5e6')).toBe('123456');
    expect(digitsOnly('LOGIN-001')).toBe('001');
    expect(digitsOnly('abc')).toBe('');
    expect(digitsOnly('-1')).toBe('1');
  });

  it('keeps at most 10 digits', () => {
    expect(defectFilterMaxLengths.testCaseId).toBe(10);
    expect(defectFilterMaxLengths.defectId).toBe(10);
    expect(digitsOnly('123456789012345')).toBe('1234567890');
  });

  it('accepts 1 to 10 digits as an ID', () => {
    expect(isNumericId('1')).toBe(true);
    expect(isNumericId('1234567890')).toBe(true);
    expect(isNumericId('')).toBe(false);
    expect(isNumericId('12345678901')).toBe(false);
    expect(isNumericId('1a')).toBe(false);
    expect(isNumericId(' 1')).toBe(false);
  });
});

describe('Search and Reset buttons', () => {
  it('are disabled on the empty page', () => {
    expect(canSearch(emptyDefectFilters)).toBe(false);
  });

  it('are enabled when Test Case Id has a value and disabled again when it is cleared', () => {
    const typed = { ...emptyDefectFilters, testCaseId: digitsOnly('31') };
    expect(canSearch(typed)).toBe(true);
    expect(canSearch({ ...typed, testCaseId: digitsOnly('') })).toBe(false);
  });

  it('stay disabled while only optional filters are filled in', () => {
    expect(canSearch({ ...filled, testCaseId: '' })).toBe(false);
  });

  it('stay disabled when only letters were typed into Test Case Id', () => {
    expect(canSearch({ ...emptyDefectFilters, testCaseId: digitsOnly('abc') })).toBe(false);
  });

  it('are disabled after Reset, which empties every control', () => {
    const afterReset = { ...filled, ...emptyDefectFilters };
    expect(Object.values(afterReset).every((value) => value === '')).toBe(true);
    expect(canSearch(afterReset)).toBe(false);
    expect(buildDefectQuery({ filters: afterReset, page: 1 })).toBe('');
  });
});

describe('query of a search', () => {
  it('has only the test case ID when no optional filter is set', () => {
    expect(buildDefectQuery({ filters: { ...emptyDefectFilters, testCaseId: '3114' }, page: 1 })).toBe(
      'testCaseId=3114'
    );
  });

  it.each(['defectId', 'area', 'buildVersion', 'priority', 'reporter', 'assignee', 'status'] as const)(
    'combines the test case ID with %s alone',
    (name) => {
      const filters = { ...emptyDefectFilters, testCaseId: '3114', [name]: filled[name] };
      const params = new URLSearchParams(buildDefectQuery({ filters, page: 1 }));
      expect(Object.fromEntries(params)).toEqual({ testCaseId: '3114', [name]: filled[name] });
    }
  );

  it('combines every filter that was filled in', () => {
    const params = new URLSearchParams(buildDefectQuery({ filters: filled, page: 1 }));
    expect(Object.fromEntries(params)).toEqual(filled);
  });

  it('leaves out a filter of spaces and trims the others', () => {
    const filters = { ...emptyDefectFilters, testCaseId: '3114', reporter: '   ', assignee: ' Grace ' };
    const params = new URLSearchParams(buildDefectQuery({ filters, page: 1 }));
    expect(Object.fromEntries(params)).toEqual({ testCaseId: '3114', assignee: 'Grace' });
  });

  it('encodes characters that have a meaning in a query string', () => {
    const filters = { ...emptyDefectFilters, testCaseId: '1', reporter: 'A&B=C #1' };
    const query = buildDefectQuery({ filters, page: 1 });
    expect(query).not.toContain('A&B');
    expect(new URLSearchParams(query).get('reporter')).toBe('A&B=C #1');
  });

  it('names the page from page 2 on', () => {
    expect(buildDefectQuery({ filters: { ...emptyDefectFilters, testCaseId: '1' }, page: 3 })).toBe(
      'testCaseId=1&page=3'
    );
  });

  it('is read back as the same search', () => {
    const search = { filters: filled, page: 2 };
    const query = Object.fromEntries(new URLSearchParams(buildDefectQuery(search)));
    expect(parseDefectQuery(query)).toEqual(search);
  });

  it('is not a search without a numeric test case ID', () => {
    expect(parseDefectQuery({})).toBeNull();
    expect(parseDefectQuery({ reporter: 'Ada' })).toBeNull();
    expect(parseDefectQuery({ testCaseId: 'LOGIN-001' })).toBeNull();
    expect(parseDefectQuery({ testCaseId: ['1', '2'] })).toBeNull();
  });

  it('drops a defect ID that is not a number and a page that is not one', () => {
    expect(parseDefectQuery({ testCaseId: '5', defectId: 'x', page: '-2' })).toEqual({
      filters: { ...emptyDefectFilters, testCaseId: '5' },
      page: 1,
    });
  });
});

describe('pagination', () => {
  it('shows 24 rows per page', () => {
    expect(defectsPageSize).toBe(24);
    expect(getPaginationState(1, 24).lastPage).toBe(1);
    expect(getPaginationState(1, 25).lastPage).toBe(2);
    expect(getPaginationState(1, 50).lastPage).toBe(3);
  });

  it('disables every button for a single page or no result', () => {
    expect(getPaginationState(1, 0)).toEqual({ lastPage: 1, canGoBack: false, canGoForward: false });
    expect(getPaginationState(1, 24)).toEqual({ lastPage: 1, canGoBack: false, canGoForward: false });
  });

  it('enables only > and >> on the first of several pages', () => {
    expect(getPaginationState(1, 50)).toEqual({ lastPage: 3, canGoBack: false, canGoForward: true });
  });

  it('enables all four on a middle page', () => {
    expect(getPaginationState(2, 50)).toEqual({ lastPage: 3, canGoBack: true, canGoForward: true });
  });

  it('enables only << and < on the last page', () => {
    expect(getPaginationState(3, 50)).toEqual({ lastPage: 3, canGoBack: true, canGoForward: false });
  });

  it('sends each button to its page', () => {
    expect(getTargetPage('first', 3, 50)).toBe(1);
    expect(getTargetPage('previous', 3, 50)).toBe(2);
    expect(getTargetPage('next', 1, 50)).toBe(2);
    expect(getTargetPage('last', 1, 50)).toBe(3);
  });

  it('never leaves the range of pages', () => {
    expect(getTargetPage('previous', 1, 50)).toBe(1);
    expect(getTargetPage('next', 3, 50)).toBe(3);
    expect(getTargetPage('last', 1, 0)).toBe(1);
  });
});
