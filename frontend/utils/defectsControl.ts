import Config from '@/config/config';
import { DefectType } from '@/utils/defect';
import { DefectSearch, buildDefectQuery } from '@/utils/defectList';
import { DefectListType, DefectOptionsType, DefectRecordType } from '@/types/defect';
const apiServer = Config.apiServer;

/** A defect request the backend refused; `status` is the HTTP status (403: not allowed, 404: gone). */
export class DefectRequestError extends Error {
  status: number;

  constructor(status: number) {
    super(`HTTP error! Status: ${status}`);
    this.name = 'DefectRequestError';
    this.status = status;
  }
}

// Every function throws DefectRequestError when the backend refuses, so that a page
// never reports a rejected request as a success.
async function request(jwt: string, method: string, path: string, body?: object) {
  const response = await fetch(`${apiServer}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${jwt}`,
    },
    ...(body && { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    throw new DefectRequestError(response.status);
  }
  return response.status === 204 ? null : response.json();
}

/** The dropdown lists of the defect pages, read from the database. */
async function fetchDefectOptions(jwt: string): Promise<DefectOptionsType> {
  return request(jwt, 'GET', '/defects/options');
}

/** One page of the defects of a case of the project that match the filters. */
async function fetchDefects(jwt: string, projectId: number, search: DefectSearch): Promise<DefectListType> {
  return request(jwt, 'GET', `/defects?projectId=${projectId}&${buildDefectQuery(search)}`);
}

async function fetchDefect(jwt: string, defectId: number): Promise<DefectRecordType> {
  return request(jwt, 'GET', `/defects/${defectId}`);
}

/** Adds a defect to a case. */
async function createDefect(jwt: string, caseId: number, defect: DefectType): Promise<DefectRecordType> {
  return request(jwt, 'POST', `/defects?caseId=${caseId}`, defect);
}

async function updateDefect(jwt: string, defectId: number, defect: DefectType): Promise<DefectRecordType> {
  return request(jwt, 'PUT', `/defects/${defectId}`, defect);
}

async function deleteDefect(jwt: string, defectId: number): Promise<void> {
  await request(jwt, 'DELETE', `/defects/${defectId}`);
}

export { fetchDefectOptions, fetchDefects, fetchDefect, createDefect, updateDefect, deleteDefect };
