/* 앱 진입 모듈: 대시보드 로드·주기 갱신·시계·오류 표시·목록 버튼과 빠른 추가 이벤트를 맡는다. 서버가 준 값은 가공하지 않는다. */

import { ApiError, createTask, fetchDashboard, patchTask } from './api.js';
import { showToast } from './modal.js';
import {
  renderBottomBarPlaceholder,
  renderDonePanel,
  renderSchedulePlaceholder,
  renderTodoPanel,
  renderTopBar,
  renderWishPanel,
} from './render.js';

const REFRESH_INTERVAL_MS = 30000;
const CLOCK_INTERVAL_MS = 1000;
const REQUEST_TIMEOUT_MS = 15000;
const NETWORK_ERROR_CODE = 'NETWORK_ERROR';
const NETWORK_ERROR_TEXT = '서버에 연결할 수 없어요.';
const UNKNOWN_ERROR_TEXT = '알 수 없는 오류가 발생했어요.';
const RENDER_ERROR_TEXT = '화면을 그리지 못했어요.';
const TITLE_TOO_LONG_TEXT = '제목은 200자 이내로 입력해 주세요.';
const NOT_LOADED_TEXT = '화면을 불러온 뒤에 다시 시도해 주세요.';
const TITLE_MAX_LENGTH = 200;
const IME_KEY_CODE = 229;
const QUICK_ADD_STATUS = 'TODO';
const QUICK_ADD_PRIORITY = 'MEDIUM';

/** 목록 버튼의 data-action별 PATCH 본문이다. 체크는 완료, ▶는 하는 중, 이번 주는 승격(TODO)이다. */
const ACTION_BODIES = {
  complete: { status: 'DONE' },
  start: { status: 'DOING' },
  promote: { status: 'TODO' },
};

/** 진행 중인 갱신 Promise. 없으면 null이다. 갱신이 겹치지 않게 하는 잠금 역할을 한다. */
let inFlightRefresh = null;
/** 갱신 도중 새 요청이 들어왔는지 여부. true면 현재 갱신이 끝난 직후 한 번 더 갱신한다. */
let isRerunQueued = false;
/** 마지막으로 화면에 그린 서버 기준 날짜(topBar.today). 아직 그린 적이 없으면 null이다. */
let lastRenderedToday = null;
/** 시계에 마지막으로 쓴 문구. 같으면 DOM을 건드리지 않는다. */
let lastClockText = '';
/** 상태 변경 요청이 진행 중인 task id 집합. 같은 task의 중복 요청을 막는다. */
const pendingTaskIds = new Set();
/** 빠른 추가 요청이 진행 중인지 여부. true면 Enter를 다시 눌러도 보내지 않는다. */
let isAddInFlight = false;

/** 시계 HH:mm 문구를 만든다. 브라우저 시각이며 표시에만 쓴다. */
function formatClock(now) {
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/** 시계 표시를 현재 브라우저 시각으로 갱신한다. 분이 바뀌지 않았으면 아무것도 하지 않는다. */
function updateClock() {
  const text = formatClock(new Date());
  if (text === lastClockText) {
    return;
  }
  lastClockText = text;
  document.getElementById('clockTime').textContent = text;
}

/** 오류를 토스트에 보여줄 한국어 문구로 바꾼다. 네트워크 오류는 연결 불가 문구를 쓴다. */
function toErrorText(error) {
  if (error instanceof ApiError) {
    return error.code === NETWORK_ERROR_CODE ? NETWORK_ERROR_TEXT : error.message;
  }
  return UNKNOWN_ERROR_TEXT;
}

/** 대시보드를 조회하되 제한 시간을 넘기면 연결 실패로 처리한다. 늦게 온 응답은 버려진다. */
function fetchDashboardWithTimeout() {
  let timerId;

  /** 제한 시간이 지나면 연결 실패로 거부하는 Promise 실행자다. */
  function startTimeout(_, reject) {
    /** 제한 시간 도달 시 연결 실패 오류로 거부한다. */
    function rejectByTimeout() {
      reject(new ApiError(NETWORK_ERROR_CODE, NETWORK_ERROR_TEXT, 0));
    }
    timerId = setTimeout(rejectByTimeout, REQUEST_TIMEOUT_MS);
  }

  /** 조회가 끝나면 제한 시간 타이머를 정리한다. */
  function clearTimer() {
    clearTimeout(timerId);
  }

  return Promise.race([fetchDashboard(), new Promise(startTimeout)]).finally(clearTimer);
}

/** 서버 응답으로 모든 패널을 그린다. 서버가 준 날짜가 바뀌었으면 기록해 둔다. */
function renderDashboard(dashboard) {
  renderTopBar(dashboard.topBar);
  renderTodoPanel(dashboard.todayTodo);
  renderDonePanel(dashboard.done);
  renderWishPanel(dashboard.wish);
  renderSchedulePlaceholder();
  renderBottomBarPlaceholder();

  const today = dashboard.topBar.today;
  if (lastRenderedToday !== null && lastRenderedToday !== today) {
    console.info(`날짜가 바뀌어 전체를 다시 그렸습니다: ${lastRenderedToday} → ${today}`);
  }
  lastRenderedToday = today;
}

/** 대시보드를 한 번 조회해 그린다. 실패하면 화면은 그대로 두고 토스트만 보여준다. */
async function refreshOnce() {
  let dashboard;
  try {
    dashboard = await fetchDashboardWithTimeout();
  } catch (error) {
    showToast(toErrorText(error));
    return;
  }
  try {
    renderDashboard(dashboard);
  } catch (error) {
    console.error('대시보드를 그리는 중 오류가 발생했습니다.', error);
    showToast(RENDER_ERROR_TEXT);
  }
}

/** 갱신 요청이 끝날 때까지 반복한다. 갱신 중에 들어온 요청은 한 번의 재갱신으로 합친다. */
async function runRefreshLoop() {
  do {
    isRerunQueued = false;
    await refreshOnce();
  } while (isRerunQueued);
}

/** 진행 중인 갱신 잠금을 푼다. */
function releaseRefreshLock() {
  inFlightRefresh = null;
}

/** 대시보드를 다시 불러와 그린다. 갱신 중이면 겹치지 않고 끝난 직후 한 번 더 갱신하도록 예약한다. */
function refreshAll() {
  if (inFlightRefresh) {
    isRerunQueued = true;
    return inFlightRefresh;
  }
  inFlightRefresh = runRefreshLoop().finally(releaseRefreshLock);
  return inFlightRefresh;
}

/** 클릭한 버튼의 data-action을 요청 본문으로 바꾼다. 알 수 없는 동작이면 null이다. */
function toActionBody(action) {
  return ACTION_BODIES[action] || null;
}

/** 한 task에 대한 상태 변경 요청을 보내고, 성공하면 대시보드를 다시 그린다. 실패하면 토스트만 보여준다. */
async function runTaskAction(id, body) {
  pendingTaskIds.add(id);
  try {
    await patchTask(id, body);
    await refreshAll();
  } catch (error) {
    showToast(toErrorText(error));
  } finally {
    pendingTaskIds.delete(id);
  }
}

/** 목록 안의 data-action 버튼 클릭을 처리한다. 같은 task의 요청이 진행 중이면 무시한다. */
function handleTaskListClick(event) {
  const button = event.target.closest('button[data-action]');
  if (!button || !event.currentTarget.contains(button)) {
    return;
  }
  const body = toActionBody(button.dataset.action);
  const id = button.dataset.id;
  if (!body || !id || pendingTaskIds.has(id)) {
    return;
  }
  runTaskAction(id, body);
}

/** 빠른 추가 요청을 보내고, 성공하면 입력창을 비운 뒤 대시보드를 다시 그린다. 실패하면 입력을 그대로 둔다. */
async function submitQuickAdd(input, title) {
  isAddInFlight = true;
  try {
    await createTask({ title, status: QUICK_ADD_STATUS, priority: QUICK_ADD_PRIORITY, dueDate: lastRenderedToday });
  } catch (error) {
    showToast(toErrorText(error));
    return;
  } finally {
    isAddInFlight = false;
  }
  // 요청 중에 사용자가 이어서 입력했다면 그 내용은 지우지 않는다.
  if (input.value.trim() === title) {
    input.value = '';
  }
  refreshAll();
}

/** 빠른 추가 입력창의 Enter를 처리한다. IME 조합 중이거나 빈 값이면 무시하고, 200자 초과는 보내지 않는다. */
function handleQuickAddKeydown(event) {
  if (event.key !== 'Enter' || event.isComposing || event.keyCode === IME_KEY_CODE) {
    return;
  }
  event.preventDefault();
  const input = event.currentTarget;
  const title = input.value.trim();
  if (title === '' || isAddInFlight) {
    return;
  }
  if (title.length > TITLE_MAX_LENGTH) {
    showToast(TITLE_TOO_LONG_TEXT);
    return;
  }
  if (lastRenderedToday === null) {
    showToast(NOT_LOADED_TEXT);
    return;
  }
  submitQuickAdd(input, title);
}

/** 오늘 할 일·하고 싶은 일 목록과 빠른 추가 입력창에 이벤트를 한 번씩 연결한다. */
function bindEvents() {
  document.getElementById('listTodo').addEventListener('click', handleTaskListClick);
  document.getElementById('listWish').addEventListener('click', handleTaskListClick);
  document.getElementById('tfTodoAdd').addEventListener('keydown', handleQuickAddKeydown);
}

/** 첫 로드를 하고 시계, 이벤트, 주기 갱신을 시작한다. */
function init() {
  bindEvents();
  updateClock();
  setInterval(updateClock, CLOCK_INTERVAL_MS);
  refreshAll();
  setInterval(refreshAll, REFRESH_INTERVAL_MS);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
