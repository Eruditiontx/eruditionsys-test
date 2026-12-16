// The values of a defect (table `defects`), as the "Create Defect" section of the case page, the
// "Create Defect" tab of a run and the Update Defect page save them.
// The same rules are in frontend/utils/defect.ts; change both together. The option lists are also
// seeded into `defectOptions`, which the dropdowns of the defect pages load: a new value needs a
// migration that adds it there too.
export const defectSeverities = ['L1', 'L2', 'L3', 'L4'];
export const defectPriorities = ['Critical', 'High', 'Medium', 'Low'];
export const defectStatuses = ['Open', 'Closed', 'Pending'];
export const defectEnvironments = ['QA', 'Dev', 'Stage', 'Production'];
export const defectAreas = ['frontend', 'backend', 'infrastructure', 'database', 'other'];

// rows of one page of the List Defects table
export const defectsPageSize = 24;

// Every field is required. A field has a maximum length or a list of allowed values, except the
// title: the "Create Defect" tab of a run fills it with the ID and title of the case, at any length.
export const defectFields = [
  { name: 'defectTitle', label: 'Defect title' },
  { name: 'defectSteps', label: 'Steps to reproduce', maxLength: 1000 },
  { name: 'severity', label: 'Severity', options: defectSeverities },
  { name: 'defectPriority', label: 'Priority', options: defectPriorities },
  { name: 'reporter', label: 'Reporter', maxLength: 40 },
  { name: 'assignee', label: 'Assignee', maxLength: 40 },
  { name: 'buildVersion', label: 'Build version', maxLength: 15 },
  { name: 'status', label: 'Status', options: defectStatuses },
  { name: 'environment', label: 'Environment', options: defectEnvironments },
  { name: 'area', label: 'Area', options: defectAreas },
];

// what a case without a defect shows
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

/** The defect values of a request body, without anything else the body carries. */
export function pickDefectFields(body) {
  return Object.fromEntries(defectFields.map((field) => [field.name, body[field.name]]));
}

/**
 * The values of the newest defect of a case, or nulls when it has none. The case page shows and
 * edits this one; older defects of the case are reached through the List Defects page.
 */
export async function latestDefectValues(Defect, caseId, options = {}) {
  const defect = await Defect.findOne({ where: { caseId }, order: [['id', 'DESC']], ...options });
  return defect ? pickDefectFields(defect) : { ...emptyDefect };
}
