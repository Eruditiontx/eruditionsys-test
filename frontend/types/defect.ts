import { DefectType } from '@/utils/defect';

/** A row of the List Defects table. */
export type DefectListRowType = {
  id: number;
  caseId: number;
  caseTitle: string;
  defectTitle: string;
  reporter: string;
  assignee: string;
  status: string;
};

/** One page of a search of the List Defects page. */
export type DefectListType = {
  defects: DefectListRowType[];
  total: number;
  page: number;
  pageSize: number;
};

/** A defect as the Update Defect page loads it. */
export type DefectRecordType = DefectType & {
  id: number;
  caseId: number;
  caseTitle: string | null;
};

/** The dropdown lists of the defect pages, as the database holds them. */
export type DefectOptionsType = {
  area: string[];
  priority: string[];
  status: string[];
  severity: string[];
  environment: string[];
};

export type DefectsMessages = {
  listDefects: string;
  updateDefect: string;
  testCaseId: string;
  defectId: string;
  area: string;
  buildVersion: string;
  priority: string;
  reporter: string;
  assignee: string;
  status: string;
  search: string;
  reset: string;
  close: string;
  testCaseTitle: string;
  noRecordsFound: string;
  firstPage: string;
  previousPage: string;
  nextPage: string;
  lastPage: string;
  searchFailed: string;
  defectTitle: string;
  stepsToReproduce: string;
  severity: string;
  environment: string;
  areaFrontend: string;
  areaBackend: string;
  areaInfrastructure: string;
  areaDatabase: string;
  areaOther: string;
  statusOpen: string;
  statusClosed: string;
  statusPending: string;
  update: string;
  delete: string;
  cancel: string;
  continueDeletion: string;
  areYouSureDelete: string;
  recordDeleted: string;
  defectUpdated: string;
  updateFailed: string;
  deleteFailed: string;
  notAllowed: string;
  fieldsRequired: string;
  defectNotFound: string;
};
