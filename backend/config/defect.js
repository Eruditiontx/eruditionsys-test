// The "Create Defect" section of the case page and tab of a run. Its values are stored on the case.
// The same rules are in frontend/utils/defect.ts; change both together.
export const defectSeverities = ['L1', 'L2', 'L3', 'L4'];
export const defectPriorities = ['Critical', 'High', 'Medium', 'Low'];
export const defectStatuses = ['Open', 'Closed', 'Pending'];
export const defectEnvironments = ['QA', 'Dev', 'Stage', 'Production'];
export const defectAreas = ['frontend', 'backend', 'infrastructure', 'database'];

// Every field is required. A field has a maximum length or a list of allowed values, except the
// title: the "Create Defect" tab of a run fills it with the ID and title of the case, at any length.
export const defectFields = [
  { name: 'defectTitle', label: 'Defect title' },
  { name: 'defectSteps', label: 'Steps to reproduce', maxLength: 1000 },
  { name: 'severity', label: 'Severity', options: defectSeverities },
  { name: 'defectPriority', label: 'Priority', options: defectPriorities },
  { name: 'reporter', label: 'Reporter', maxLength: 25 },
  { name: 'assignee', label: 'Assignee', maxLength: 25 },
  { name: 'buildVersion', label: 'Build version', maxLength: 10 },
  { name: 'status', label: 'Status', options: defectStatuses },
  { name: 'environment', label: 'Environment', options: defectEnvironments },
  { name: 'area', label: 'Area', options: defectAreas },
];

// what a case without a defect holds, for example a fresh copy of a case
export const emptyDefect = Object.fromEntries(defectFields.map((field) => [field.name, null]));

/** True when the body carries at least one defect value. */
export function hasDefectFields(body) {
  return defectFields.some((field) => body[field.name] !== undefined && body[field.name] !== null);
}

/**
 * Checks the defect values of a request body, which are saved all together.
 * Returns the reason they are not acceptable, or null when they are valid.
 */
export function getDefectError(body) {
  for (const field of defectFields) {
    const value = body[field.name];
    if (typeof value !== 'string' || value.trim().length === 0) {
      return `${field.label} is required`;
    }
    if (field.options && !field.options.includes(value)) {
      return `${field.label} must be one of ${field.options.join(', ')}`;
    }
    if (field.maxLength && value.length > field.maxLength) {
      return `${field.label} must be at most ${field.maxLength} characters`;
    }
  }
  return null;
}
