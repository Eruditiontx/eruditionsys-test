// The "Create Defect" section of the case page, with the same rules as the backend
// (backend/config/defect.js). Change both together.
export const defectSeverities = ['L1', 'L2', 'L3', 'L4'];
export const defectPriorities = ['Critical', 'High', 'Medium', 'Low'];
export const defectStatuses = ['Open', 'Closed', 'Pending'];
export const defectEnvironments = ['QA', 'Dev', 'Stage', 'Production'];
export const defectAreas = ['frontend', 'backend', 'infrastructure', 'database'];

export const defectMaxLengths = {
  defectTitle: 100,
  defectSteps: 1000,
  reporter: 25,
  assignee: 25,
  buildVersion: 10,
};

export type DefectType = {
  defectTitle: string;
  defectSteps: string;
  severity: string;
  defectPriority: string;
  reporter: string;
  assignee: string;
  buildVersion: string;
  status: string;
  environment: string;
  area: string;
};

export type DefectField = keyof DefectType;

// '' shows the placeholder of a field
export const defaultDefect: DefectType = {
  defectTitle: '',
  defectSteps: '',
  severity: '',
  defectPriority: '',
  reporter: '',
  assignee: '',
  buildVersion: '',
  status: '',
  environment: '',
  area: 'frontend',
};

const defectFieldNames = Object.keys(defaultDefect) as DefectField[];

/** The defect stored on a case, or the default values when it has none. */
export function defectOfCase(testCase: Partial<Record<DefectField, string | null>>): DefectType {
  if (!testCase.defectTitle) {
    return { ...defaultDefect };
  }
  const defect = { ...defaultDefect };
  defectFieldNames.forEach((name) => {
    defect[name] = testCase[name] ?? defaultDefect[name];
  });
  return defect;
}

/** A copy of the case without its defect values, for a save that must not touch the defect. */
export function withoutDefect<T extends object>(testCase: T): T {
  const isDefectField = (name: string) => (defectFieldNames as string[]).includes(name);
  return Object.fromEntries(Object.entries(testCase).filter(([name]) => !isDefectField(name))) as T;
}

/** The required fields that are still empty. Every field of a defect is required. */
export function getMissingDefectFields(defect: DefectType): DefectField[] {
  return defectFieldNames.filter((name) => defect[name].trim().length === 0);
}
