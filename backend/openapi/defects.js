// routes/defects/*.js (mounted on /defects).
import { defectsPageSize } from '../config/defect.js';
import {
  access,
  arrayOf,
  forbidden,
  integer,
  internalServerErrorJson,
  json,
  jsonBody,
  jsonError,
  mixedError,
  noContent,
  object,
  pathParam,
  queryParam,
  ref,
  security,
  string,
  unauthorized,
} from './helpers.js';
import { defectProperties } from './components.js';

const tags = ['defects'];
const defectId = pathParam('defectId', 'ID of the defect.');
const defectBody = jsonBody(object(defectProperties, Object.keys(defectProperties)));
const defectNotFound = mixedError(
  'The defect does not exist, or its case is gone.',
  'Defect not found',
  'failed to find projectId'
);
const invalidDefect = (description) => jsonError(description, 'Status must be one of Open, Closed, Pending');
const textFilter = (name, description) =>
  queryParam(name, {
    required: false,
    schema: string,
    description: `${description} Compared as a whole, ignoring case. Left out or empty: not filtered.`,
  });
const optionList = (description) => ({ ...arrayOf(string), description });

export default {
  tags: [{ name: 'defects', description: 'Defects raised against cases' }],
  paths: {
    '/defects/options': {
      get: {
        tags,
        security,
        operationId: 'listDefectOptions',
        summary: 'List the values of the defect dropdowns',
        description: 'Read from the `defectOptions` table on every call, each list in its display order.',
        responses: {
          200: json(
            'The lists.',
            object(
              {
                area: optionList('Areas.'),
                priority: optionList('Priorities.'),
                status: optionList('Statuses.'),
                severity: optionList('Severities.'),
                environment: optionList('Environments.'),
              },
              ['area', 'priority', 'status', 'severity', 'environment']
            )
          ),
          401: unauthorized,
          500: internalServerErrorJson,
        },
      },
    },
    '/defects': {
      get: {
        tags,
        security,
        operationId: 'listDefects',
        summary: 'Search the defects of a case',
        description: `Returns one page of ${defectsPageSize} defects of the case, sorted by ID. Only cases of the given project are searched. ${access.visible}`,
        parameters: [
          queryParam('projectId'),
          queryParam('testCaseId', { description: 'ID of the case (its row ID, not `LOGIN-001`). 1 to 10 digits.' }),
          queryParam('defectId', { required: false, description: 'ID of one defect. 1 to 10 digits.' }),
          textFilter('area', 'Area of the defect.'),
          textFilter('buildVersion', 'Build version.'),
          textFilter('priority', 'Priority of the defect.'),
          textFilter('reporter', 'Name of the reporter.'),
          textFilter('assignee', 'Name of the assignee.'),
          textFilter('status', 'Status of the defect.'),
          queryParam('page', {
            required: false,
            description: 'Page to return, from 1. A page past the end returns the last page.',
          }),
        ],
        responses: {
          200: json(
            'The page of defects.',
            object(
              {
                defects: arrayOf(
                  object(
                    {
                      id: integer,
                      caseId: integer,
                      caseTitle: { type: 'string', description: 'Title of the case.' },
                      defectTitle: { type: 'string', description: 'Title of the defect.' },
                      reporter: string,
                      assignee: string,
                      status: string,
                    },
                    ['id', 'caseId', 'caseTitle', 'defectTitle', 'reporter', 'assignee', 'status']
                  )
                ),
                total: { ...integer, description: 'Number of defects that match, on all pages.' },
                page: { ...integer, description: 'The page that was returned.' },
                pageSize: { ...integer, example: defectsPageSize },
              },
              ['defects', 'total', 'page', 'pageSize']
            )
          ),
          400: jsonError(
            '`projectId` is missing, `testCaseId` is missing or not a number, or `defectId` is not a number.',
            'testCaseId is required and must be a number'
          ),
          401: unauthorized,
          403: forbidden,
          500: internalServerErrorJson,
        },
      },
      post: {
        tags,
        security,
        operationId: 'createDefect',
        summary: 'Add a defect to a case',
        description: `Every value is required. A case can have any number of defects. ${access.developer}`,
        parameters: [queryParam('caseId', { description: 'ID of the case the defect is raised against.' })],
        requestBody: defectBody,
        responses: {
          201: json('The created defect.', ref('Defect')),
          400: invalidDefect(
            '`caseId` is missing, the case has no test case ID yet, or a value is missing or not valid.'
          ),
          401: unauthorized,
          403: forbidden,
          404: mixedError('The case does not exist.', 'Case not found', 'failed to find projectId'),
          500: internalServerErrorJson,
        },
      },
    },
    '/defects/{defectId}': {
      get: {
        tags,
        security,
        operationId: 'getDefect',
        summary: 'Get a defect',
        description: access.visible,
        parameters: [defectId],
        responses: {
          200: json('The defect with the title of its case.', {
            allOf: [ref('Defect'), object({ caseTitle: { type: 'string', nullable: true } })],
          }),
          401: unauthorized,
          403: forbidden,
          404: defectNotFound,
          500: internalServerErrorJson,
        },
      },
      put: {
        tags,
        security,
        operationId: 'updateDefect',
        summary: 'Update a defect',
        description: `Every value is required and all are saved together. The case of the defect cannot be changed. ${access.developer}`,
        parameters: [defectId],
        requestBody: defectBody,
        responses: {
          200: json('The updated defect.', ref('Defect')),
          400: invalidDefect('A value is missing or not valid.'),
          401: unauthorized,
          403: forbidden,
          404: defectNotFound,
          500: internalServerErrorJson,
        },
      },
      delete: {
        tags,
        security,
        operationId: 'deleteDefect',
        summary: 'Delete a defect',
        description: `The case is kept. ${access.developer}`,
        parameters: [defectId],
        responses: {
          204: noContent('The defect was deleted.'),
          401: unauthorized,
          403: forbidden,
          404: defectNotFound,
          500: internalServerErrorJson,
        },
      },
    },
  },
};
