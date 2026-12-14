import { describe, it, expect } from 'vitest';
import { defaultDefect, defectOfCase, getMissingDefectFields, withoutDefect } from './defect';

const defect = {
  defectTitle: 'Login button does nothing',
  defectSteps: 'Open the login page',
  severity: 'L2',
  defectPriority: 'High',
  reporter: 'Ada',
  assignee: 'Grace',
  buildVersion: '1.4.2',
  status: 'Open',
  environment: 'QA',
  area: 'backend',
};

describe('defect', () => {
  it('starts with placeholders and the frontend area', () => {
    expect(getMissingDefectFields(defaultDefect)).toEqual([
      'defectTitle',
      'defectSteps',
      'severity',
      'defectPriority',
      'reporter',
      'assignee',
      'buildVersion',
      'status',
      'environment',
    ]);
    expect(defaultDefect.area).toBe('frontend');
  });

  it('accepts a defect with every field filled', () => {
    expect(getMissingDefectFields(defect)).toEqual([]);
  });

  it('treats a field of spaces as empty', () => {
    expect(getMissingDefectFields({ ...defect, reporter: '  ' })).toEqual(['reporter']);
  });

  it('reads the defect of a case, or the defaults when it has none', () => {
    expect(defectOfCase({ id: 1, title: 'case', ...defect } as object)).toEqual(defect);
    expect(defectOfCase({ defectTitle: null, area: null })).toEqual(defaultDefect);
  });

  it('removes only the defect values from a case', () => {
    expect(withoutDefect({ id: 1, title: 'case', priority: 2, ...defect })).toEqual({
      id: 1,
      title: 'case',
      priority: 2,
    });
  });
});
