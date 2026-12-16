import { DefectsMessages } from '@/types/defect';

/** The strings of the List Defects and Update Defect pages, from the "Defects" namespace. */
export function buildDefectsMessages(t: (key: string) => string): DefectsMessages {
  return {
    listDefects: t('list_defects'),
    updateDefect: t('update_defect'),
    testCaseId: t('test_case_id'),
    defectId: t('defect_id'),
    area: t('area'),
    buildVersion: t('build_version'),
    priority: t('priority'),
    reporter: t('reporter'),
    assignee: t('assignee'),
    status: t('status'),
    search: t('search'),
    reset: t('reset'),
    close: t('close'),
    testCaseTitle: t('test_case_title'),
    noRecordsFound: t('no_records_found'),
    firstPage: t('first_page'),
    previousPage: t('previous_page'),
    nextPage: t('next_page'),
    lastPage: t('last_page'),
    searchFailed: t('search_failed'),
    defectTitle: t('defect_title'),
    stepsToReproduce: t('steps_to_reproduce'),
    severity: t('severity'),
    environment: t('environment'),
    areaFrontend: t('area_frontend'),
    areaBackend: t('area_backend'),
    areaInfrastructure: t('area_infrastructure'),
    areaDatabase: t('area_database'),
    areaOther: t('area_other'),
    statusOpen: t('status_open'),
    statusClosed: t('status_closed'),
    statusPending: t('status_pending'),
    update: t('update'),
    delete: t('delete'),
    cancel: t('cancel'),
    continueDeletion: t('continue_deletion'),
    areYouSureDelete: t('are_you_sure_delete'),
    recordDeleted: t('record_deleted'),
    defectUpdated: t('defect_updated'),
    updateFailed: t('update_failed'),
    deleteFailed: t('delete_failed'),
    notAllowed: t('not_allowed'),
    fieldsRequired: t('fields_required'),
    defectNotFound: t('defect_not_found'),
  };
}

/**
 * What the dropdowns and radio buttons show for the values the database holds. A value without
 * a translation (one added to `defectOptions` later) is shown as it is stored.
 */
export function buildDefectLabels(messages: DefectsMessages, priorityMessages: Record<string, string>) {
  const labels: Record<string, Record<string, string>> = {
    area: {
      frontend: messages.areaFrontend,
      backend: messages.areaBackend,
      infrastructure: messages.areaInfrastructure,
      database: messages.areaDatabase,
      other: messages.areaOther,
    },
    priority: {
      Critical: priorityMessages.critical,
      High: priorityMessages.high,
      Medium: priorityMessages.medium,
      Low: priorityMessages.low,
    },
    status: {
      Open: messages.statusOpen,
      Closed: messages.statusClosed,
      Pending: messages.statusPending,
    },
  };
  return (kind: string, value: string) => labels[kind]?.[value] ?? value;
}
