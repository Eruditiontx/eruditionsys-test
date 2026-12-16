// The rules of the List Defects page that do not need a browser: what may be typed, when Search
// is enabled, how a search becomes a query string, and which pagination buttons are enabled.
import { defectMaxLengths } from '@/utils/defect';

/** Rows of one page of the Defects table; the backend pages by the same number (config/defect.js). */
export const defectsPageSize = 24;

export type DefectFilters = {
  testCaseId: string;
  defectId: string;
  area: string;
  buildVersion: string;
  priority: string;
  reporter: string;
  assignee: string;
  status: string;
};

export type DefectFilterName = keyof DefectFilters;

export type DefectSearch = {
  filters: DefectFilters;
  page: number;
};

// '' shows the placeholder of a control
export const emptyDefectFilters: DefectFilters = {
  testCaseId: '',
  defectId: '',
  area: '',
  buildVersion: '',
  priority: '',
  reporter: '',
  assignee: '',
  status: '',
};

export const defectFilterMaxLengths = {
  testCaseId: 10,
  defectId: 10,
  buildVersion: defectMaxLengths.buildVersion,
  reporter: defectMaxLengths.reporter,
  assignee: defectMaxLengths.assignee,
};

const filterNames = Object.keys(emptyDefectFilters) as DefectFilterName[];
const numericFilters: DefectFilterName[] = ['testCaseId', 'defectId'];

/** What is left of typed or pasted text in a numeric box: its digits, up to the maximum length. */
export function digitsOnly(value: string, maxLength: number = defectFilterMaxLengths.testCaseId): string {
  return value.replace(/\D/g, '').slice(0, maxLength);
}

/** True for an ID as the numeric boxes hold it: 1 to 10 digits. */
export function isNumericId(value: string): boolean {
  return /^\d{1,10}$/.test(value);
}

/** Search and Reset are enabled while the Test Case Id box has a value. */
export function canSearch(filters: DefectFilters): boolean {
  return filters.testCaseId.length > 0;
}

/**
 * The query string of a search, without "?": the test case ID and the filters that were filled in.
 * A filter left at its placeholder is not part of it. Page 1 is left out as the default.
 */
export function buildDefectQuery({ filters, page }: DefectSearch): string {
  const params = new URLSearchParams();
  filterNames.forEach((name) => {
    const value = filters[name].trim();
    if (value) {
      params.set(name, value);
    }
  });
  if (page > 1) {
    params.set('page', String(page));
  }
  return params.toString();
}

/**
 * The search a query string of the List Defects page describes, or null when it has no usable
 * test case ID (the page then opens empty). A defect ID that is not a number is dropped.
 */
export function parseDefectQuery(query: Record<string, string | string[] | undefined>): DefectSearch | null {
  const filters = { ...emptyDefectFilters };
  filterNames.forEach((name) => {
    const value = query[name];
    if (typeof value === 'string') {
      filters[name] = value.trim();
    }
  });
  if (!isNumericId(filters.testCaseId)) {
    return null;
  }
  if (!isNumericId(filters.defectId)) {
    filters.defectId = '';
  }
  (Object.keys(defectFilterMaxLengths) as (keyof typeof defectFilterMaxLengths)[]).forEach((name) => {
    if (!numericFilters.includes(name)) {
      filters[name] = filters[name].slice(0, defectFilterMaxLengths[name]);
    }
  });

  const page = typeof query.page === 'string' && /^\d+$/.test(query.page) ? Number(query.page) : 1;
  return { filters, page: Math.max(1, page) };
}

export type PaginationState = {
  lastPage: number;
  // "<<" and "<": on page 2 or later
  canGoBack: boolean;
  // ">" and ">>": when not on the last page
  canGoForward: boolean;
};

export function getPaginationState(page: number, total: number, pageSize: number = defectsPageSize): PaginationState {
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  return {
    lastPage,
    canGoBack: page > 1,
    canGoForward: page < lastPage,
  };
}

/** The page each pagination button goes to, kept within 1..lastPage. */
export function getTargetPage(
  button: 'first' | 'previous' | 'next' | 'last',
  page: number,
  total: number,
  pageSize: number = defectsPageSize
): number {
  const { lastPage } = getPaginationState(page, total, pageSize);
  const target = { first: 1, previous: page - 1, next: page + 1, last: lastPage }[button];
  return Math.min(Math.max(1, target), lastPage);
}
