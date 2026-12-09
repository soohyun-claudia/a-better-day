/* 서버 통신 모듈: fetch 호출은 이 파일에서만 한다. 응답은 가공하지 않고 그대로 돌려준다. */

const API_BASE = '/api';
const JSON_HEADERS = { 'Content-Type': 'application/json' };
const NETWORK_ERROR_CODE = 'NETWORK_ERROR';
const NETWORK_ERROR_MESSAGE = '서버에 연결할 수 없어요.';
const UNKNOWN_ERROR_CODE = 'UNKNOWN_ERROR';
const UNKNOWN_ERROR_MESSAGE = '알 수 없는 오류가 발생했어요.';

/** 서버 오류 응답({code, message})을 담는 예외. 호출부에서 code, message, status를 꺼내 쓴다. */
export class ApiError extends Error {
  /** 오류 코드, 메시지, HTTP 상태(네트워크 오류는 0)로 예외를 만든다. */
  constructor(code, message, status) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

/** 오류 응답 본문에서 {code, message}를 읽어 ApiError로 만든다. 본문이 JSON이 아니면 기본값을 쓴다. */
async function toApiError(response) {
  let body = null;
  try {
    body = await response.json();
  } catch (e) {
    console.error('오류 응답 본문을 읽지 못했습니다.', e);
  }
  const code = body && body.code ? body.code : UNKNOWN_ERROR_CODE;
  const message = body && body.message ? body.message : UNKNOWN_ERROR_MESSAGE;
  return new ApiError(code, message, response.status);
}

/** 요청을 보내고 성공하면 JSON 본문을 그대로 돌려준다. 실패하면 콘솔에 기록하고 ApiError를 던진다. */
async function request(path, options) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, options);
  } catch (e) {
    console.error(`API 호출 실패: ${path}`, e);
    throw new ApiError(NETWORK_ERROR_CODE, NETWORK_ERROR_MESSAGE, 0);
  }
  if (!response.ok) {
    const error = await toApiError(response);
    console.error(`API 오류: ${path}`, error.status, error.code, error.message);
    throw error;
  }
  if (response.status === 204) {
    return null;
  }
  return parseJsonBody(path, response);
}

/** 성공 응답의 JSON 본문을 읽는다. 파싱에 실패하면 콘솔에 기록하고 UNKNOWN_ERROR ApiError를 던진다. */
async function parseJsonBody(path, response) {
  try {
    return await response.json();
  } catch (e) {
    console.error(`API 응답 본문을 읽지 못했습니다: ${path}`, e);
    throw new ApiError(UNKNOWN_ERROR_CODE, UNKNOWN_ERROR_MESSAGE, response.status);
  }
}

/** 화면 전체 데이터를 조회한다. (GET /api/dashboard) */
export function fetchDashboard() {
  return request('/dashboard');
}

/** task 목록을 조회한다. statusFilter는 상태 배열 또는 쉼표 문자열이고, 없으면 전체다. (GET /api/tasks) */
export function fetchTasks(statusFilter) {
  const status = Array.isArray(statusFilter) ? statusFilter.join(',') : statusFilter;
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/tasks${query}`);
}

/** task를 생성한다. (POST /api/tasks) */
export function createTask(payload) {
  return request('/tasks', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(payload) });
}

/** task를 수정하거나 상태를 바꾼다. body 예: {"status":"DOING"} (PATCH /api/tasks/{id}) */
export function patchTask(id, body) {
  return request(`/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  });
}
