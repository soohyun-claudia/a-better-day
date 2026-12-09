/* 앱 진입 모듈: 대시보드 로드·주기 갱신·시계·오류 표시를 맡는다. 서버가 준 값은 가공하지 않고 render.js에 넘긴다. */

import { ApiError, fetchDashboard } from './api.js';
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

/** 진행 중인 갱신 Promise. 없으면 null이다. 갱신이 겹치지 않게 하는 잠금 역할을 한다. */
let inFlightRefresh = null;
/** 갱신 도중 새 요청이 들어왔는지 여부. true면 현재 갱신이 끝난 직후 한 번 더 갱신한다. */
let isRerunQueued = false;
/** 마지막으로 화면에 그린 서버 기준 날짜(topBar.today). 아직 그린 적이 없으면 null이다. */
let lastRenderedToday = null;
/** 시계에 마지막으로 쓴 문구. 같으면 DOM을 건드리지 않는다. */
let lastClockText = '';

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
  const timeout = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new ApiError(NETWORK_ERROR_CODE, NETWORK_ERROR_TEXT, 0)), REQUEST_TIMEOUT_MS);
  });
  return Promise.race([fetchDashboard(), timeout]).finally(() => clearTimeout(timerId));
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

/**
 * 대시보드를 다시 불러와 전체 패널을 그린다.
 * 이미 갱신 중이면 새 요청을 겹쳐 보내지 않고, 끝난 직후 한 번 더 갱신하도록 예약한다.
 */
function refreshAll() {
  if (inFlightRefresh) {
    isRerunQueued = true;
    return inFlightRefresh;
  }
  inFlightRefresh = runRefreshLoop().finally(() => {
    inFlightRefresh = null;
  });
  return inFlightRefresh;
}

/** 첫 로드를 하고 시계와 주기 갱신을 시작한다. */
function init() {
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
