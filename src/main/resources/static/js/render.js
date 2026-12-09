/* 화면 그리기 모듈: 서버 응답을 받아 DOM만 만든다. 정렬·개수 제한·문구·긴급 판정은 다시 계산하지 않는다. */

const FOCUS_EMPTY_TEXT = '▶를 눌러 집중할 일을 골라 보세요';
const DONE_EMPTY_TEXT = '아직 끝낸 일이 없어요';
const TODO_EMPTY_TEXT = '남은 할 일이 없어요';
const WISH_EMPTY_TEXT = '하고 싶은 일을 적어 보세요';
const DOING_BADGE_TEXT = '진행 중';
const PROMOTE_BUTTON_TEXT = '이번 주';
const SCHEDULE_PLACEHOLDER_TEXT = '일정은 다음 단계에서 구현됩니다';
const BOTTOM_PLACEHOLDER_TEXT = '다음 단계에서 구현됩니다';
const DASH_TEXT = '-';
const DOING_STATUS = 'DOING';
const DISPLAY_TIME_ZONE = 'Asia/Seoul';

/** 우선순위 enum을 화면 문구와 강조 여부로 바꾸는 표시용 매핑이다. 이 매핑 외에는 enum을 해석하지 않는다. */
const PRIORITY_LABELS = {
  HIGH: { text: '우선순위 높음', isHigh: true },
  MEDIUM: { text: '우선순위 보통', isHigh: false },
  LOW: { text: '우선순위 낮음', isHigh: false },
};

const DONE_TIME_FORMAT = new Intl.DateTimeFormat('ko-KR', {
  timeZone: DISPLAY_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** id로 요소를 찾는다. */
function byId(id) {
  return document.getElementById(id);
}

/** 태그와 class, 텍스트로 요소를 만든다. 텍스트는 textContent로만 넣는다. */
function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text !== undefined && text !== null) {
    el.textContent = text;
  }
  return el;
}

/** 아이콘 버튼을 만든다. 라벨은 aria-label로, 동작과 대상은 data 속성으로 붙인다. */
function createActionButton(className, glyph, action, id, ariaLabel) {
  const button = createEl('button', className);
  button.type = 'button';
  button.dataset.action = action;
  button.dataset.id = String(id);
  button.setAttribute('aria-label', ariaLabel);
  const icon = createEl('span', 'ico_btn_glyph', glyph);
  icon.setAttribute('aria-hidden', 'true');
  button.append(icon);
  return button;
}

/** 안내 문구 한 줄짜리 빈 상태 요소를 만든다. */
function createEmptyItem(text) {
  return createEl('li', 'txt_empty_list', text);
}

/** 목록 요소의 자식을 새 행들로 통째로 바꾼다. */
function replaceList(listEl, rows) {
  listEl.replaceChildren(...rows);
}

/** 숨김 건수 안내 요소의 문구를 바꾼다. 문구가 없으면 비운다. */
function setNote(id, text) {
  byId(id).textContent = text;
}

/** 오늘 할 일 한 행(li)을 만든다. DOING이면 강조하고 ▶ 버튼을 넣지 않는다. */
function createTodoRow(task) {
  const isDoing = task.status === DOING_STATUS;
  const row = createEl('li', 'box_task d-flex align-items-center gap-3');
  if (isDoing) {
    row.classList.add('box_task_doing');
  } else if (task.urgent) {
    row.classList.add('box_task_urgent');
  }
  row.dataset.id = String(task.id);

  row.append(createActionButton('btn_task_check', '✓', 'complete', task.id, `${task.title} 완료`));

  const body = createEl('div', 'box_task_body flex-grow-1');
  body.append(createEl('div', 'txt_task_title text-truncate', task.title));
  body.append(createTodoMeta(task, isDoing));
  row.append(body);

  if (!isDoing) {
    row.append(createActionButton('btn_task_start', '▶', 'start', task.id, `${task.title} 시작`));
  }
  return row;
}

/** 할 일 행의 보조 줄(진행 중 표시, 우선순위, 마감 문구)을 만든다. */
function createTodoMeta(task, isDoing) {
  const meta = createEl('div', 'box_task_meta d-flex align-items-center gap-3');
  if (isDoing) {
    meta.append(createEl('span', 'txt_task_doing', DOING_BADGE_TEXT));
  }
  const priority = PRIORITY_LABELS[task.priority];
  if (priority) {
    meta.append(createEl('span', priority.isHigh ? 'txt_task_priority_high' : 'txt_task_priority', priority.text));
  }
  if (task.dueLabel) {
    meta.append(createEl('span', task.urgent ? 'txt_task_due_urgent' : 'txt_task_due', task.dueLabel));
  }
  return meta;
}

/** 한 일 한 행(li)을 만든다. 완료 시각은 서울 시간 HH:mm으로 표시만 한다. */
function createDoneRow(task) {
  const row = createEl('li', 'box_done d-flex align-items-center gap-3');
  row.dataset.id = String(task.id);
  const check = createEl('span', 'ico_done_check', '✓');
  check.setAttribute('aria-hidden', 'true');
  row.append(check);
  row.append(createEl('span', 'txt_task_title flex-grow-1 text-truncate', task.title));
  row.append(createEl('time', 'time_done', formatDoneTime(task.doneAt)));
  return row;
}

/** 완료 시각(ISO 문자열)을 표시용 HH:mm으로 바꾼다. 값이 없으면 대시를 돌려준다. */
function formatDoneTime(doneAt) {
  if (!doneAt) {
    return DASH_TEXT;
  }
  return DONE_TIME_FORMAT.format(new Date(doneAt));
}

/** 하고 싶은 일 한 행(li)을 만든다. 카테고리가 있으면 #태그로 표시한다. */
function createWishRow(task) {
  const row = createEl('li', 'box_wish d-flex align-items-center gap-3');
  row.dataset.id = String(task.id);
  const body = createEl('div', 'box_wish_body flex-grow-1');
  body.append(createEl('div', 'txt_task_title text-truncate', task.title));
  if (task.category) {
    body.append(createEl('div', 'txt_wish_category text-truncate', `#${task.category}`));
  }
  row.append(body);
  const promote = createEl('button', 'btn_wish_promote');
  promote.type = 'button';
  promote.dataset.action = 'promote';
  promote.dataset.id = String(task.id);
  promote.setAttribute('aria-label', `${task.title} 이번 주 할 일로 올리기`);
  const arrow = createEl('span', 'ico_btn_glyph', '↑');
  arrow.setAttribute('aria-hidden', 'true');
  promote.append(arrow, document.createTextNode(` ${PROMOTE_BUTTON_TEXT}`));
  row.append(promote);
  return row;
}

/** 상단 바(날짜, 집중할 일, 진행률)를 그린다. 시계는 app.js가 맡는다. */
export function renderTopBar(topBar) {
  byId('topDate').textContent = topBar.dateLabel;
  byId('topWeekday').textContent = '';

  const doing = topBar.doingTask;
  byId('focusTitle').textContent = doing ? doing.title : FOCUS_EMPTY_TEXT;
  byId('focusDot').classList.toggle('hide', !doing);
  byId('focusTitle').classList.toggle('txt_focus_empty', !doing);

  const { done, total, percent } = topBar.progress;
  byId('progressLabel').textContent = `오늘 진행률 ${percent}%`;
  byId('progressFill').style.width = `${percent}%`;
  byId('progressNum').textContent = `${done}/${total}`;
}

/** 오늘 할 일 패널을 그린다. 서버가 준 순서와 개수 그대로 그린다. */
export function renderTodoPanel(todayTodo) {
  byId('todoCount').textContent = `남은 ${todayTodo.totalCount}개`;
  const rows = todayTodo.items.map(createTodoRow);
  replaceList(byId('listTodo'), rows.length > 0 ? rows : [createEmptyItem(TODO_EMPTY_TEXT)]);
  setNote('todoHiddenNote', todayTodo.hiddenCount > 0 ? `${todayTodo.hiddenCount}개는 숨김` : '');
}

/** 한 일 패널을 그린다. 항목이 없으면 빈 상태 문구를 보여준다. */
export function renderDonePanel(done) {
  byId('doneCount').textContent = `${done.doneCount}건 완료`;
  const rows = done.items.map(createDoneRow);
  replaceList(byId('listDone'), rows.length > 0 ? rows : [createEmptyItem(DONE_EMPTY_TEXT)]);
}

/** 하고 싶은 일 패널을 그린다. 숨긴 건수는 "외 N개는 접어 두었어요"로 알린다. */
export function renderWishPanel(wish) {
  byId('wishCount').textContent = `총 ${wish.totalCount}개`;
  const rows = wish.items.map(createWishRow);
  replaceList(byId('listWish'), rows.length > 0 ? rows : [createEmptyItem(WISH_EMPTY_TEXT)]);
  setNote('wishHiddenNote', wish.hiddenCount > 0 ? `외 ${wish.hiddenCount}개는 접어 두었어요` : '');
}

/** 오늘 일정 영역에 구현 예정 안내를 그린다. (일정 기능은 다음 Spec) */
export function renderSchedulePlaceholder() {
  byId('scheduleBody').replaceChildren(createEl('div', 'txt_empty_list', SCHEDULE_PLACEHOLDER_TEXT));
}

/** 하단 바의 요일별 완료 영역에 구현 예정 안내를 그린다. (집계 기능은 다음 Spec) */
export function renderBottomBarPlaceholder() {
  byId('boxWeekdayDone').replaceChildren(createEl('div', 'txt_muted', BOTTOM_PLACEHOLDER_TEXT));
}
