# T-15·T-16 독립 리뷰

## 시작 조건과 변경 범위

사용자가 Claude의 두 작업 구현 완료를 보고했다. 보고된 파일과 실제 변경이 일치했고 동일 파일의 병행 수정이 진행 중이라는 보고는 없었다. 두 작업의 결과는 각각 판정한다. `git status --short`, `git diff HEAD`, `git ls-files --others --exclude-standard`로 확인했다. 추적 파일 변경은 `.kiro/specs/spec-1-task-core/tasks.md`와 `src/main/resources/static/css/common.css`이며 삭제 파일은 없다. 미추적 구현 파일 `src/main/resources/static/js/api.js`, `render.js`는 전체를 직접 읽었다. 기존 T-13·T-14 미추적 산출물과 T-18·T-20의 완료 체크는 대상에서 제외했다. 작업 체크박스와 프로덕션 코드는 수정하지 않았다.

검토 기준은 개발 계획 C10·C11 및 V10·V11 중 T-15·T-16 범위, Requirements REQ-3-1~3·3-7 및 REQ-4-0·4-2~7, Design 3-3·4-4, 기술·코드·프론트엔드 규칙이다. 이벤트 연결, 앱 시계, 자동 갱신은 T-17 범위다.

## 확인 결과

| 대상 | 확인 결과 |
|---|---|
| API 이름·인자·요청 | `api.js:51` 이후의 `fetchDashboard()`, `fetchTasks(statusFilter)`, `createTask(payload)`, `patchTask(id, body)`가 tasks.md와 일치한다. 상태 배열·쉼표 문자열·필터 없음, POST/PATCH 본문을 Chrome의 모의 fetch로 확인했다. 앱 JS의 fetch 호출은 `api.js:38` 한 곳이다. |
| API 응답·예외 | 정상 JSON을 수정 없이 반환하며 204는 null이다. 409 JSON의 code·message·status, JSON이 아닌 502의 기본 오류, 연결 실패의 NETWORK_ERROR가 호출부에 전달되고 콘솔에 기록됐다. 200 응답의 JSON 파싱 실패는 T-15-R01 참조. |
| DTO·enum | `DashboardResponse.java:7`의 topBar/todayTodo/done/wish와 중첩 record의 dateLabel·doingTask·progress(done/total/percent)·items·totalCount·hiddenCount·doneCount가 사용처와 일치한다. `today`는 이 렌더러에서 읽지 않는다. `TaskResponse.java:10`의 id·title·status·priority·category·dueLabel·urgent·doneAt이 사용처와 일치한다. HIGH/MEDIUM/LOW가 각각 높음/보통/낮음이며 DOING 비교 값이 TaskStatus와 일치한다. |
| 서버 값 유지 | `render.js:157`, `:173`, `:181`, `:188`은 받은 목록을 map으로 순서대로 그린다. 7/4/4개와 비연속 ID 순서, 남은 9개·완료 5건·WISH 총 6개, 각 숨김 2개, 진행률 36%·5/14를 DOM에서 확인했다. dueLabel/urgent를 그대로 사용하며 formatDeadline/isUrgent는 없다. 완료 시각은 ISO 값을 서울 HH:mm으로 서식화만 하며, UTC 03:04가 12:04로 표시됐다. REQ-4-0은 날짜·시간 계산을 서버에 두며 REQ-4-4는 HH:mm 표시를 요구한다. 현재 DTO에는 완료 표시용 문구 필드가 따로 없다. |
| 사용자 텍스트 | `render.js:35`의 textContent로 제목·카테고리를 표시하고, 버튼 이름은 setAttribute로 설정한다. innerHTML 사용은 없다. 제목과 카테고리에 태그처럼 보이는 문자열을 넣었을 때 화면·속성에 문자열로 남았고 해당 태그 요소는 0개였다. |
| 동작과 접근성 | complete·start·promote의 data-action, data-id, type=button 및 제목을 포함한 한국어 aria-label을 확인했다. DOING 행에는 진행 중 표시가 있고 시작 버튼은 없다. 완료 버튼에 포커스를 주었을 때 윤곽선이 표시됐다. 긴 제목에서의 화면 내 버튼 노출은 T-16-R01 참조. |
| 빈 상태와 재렌더링 | items=[], hiddenCount=0, doingTask=null에서 오류 없이 빈 안내, 빈 숨김 문구, 0/0, 파란 점 숨김을 확인했다. 대표 응답을 연속해서 두 번 그려도 행이 중복되지 않았다. 구현 예정 안내는 T-16-R03 참조. |
| CSS·요약 주석 | Bootstrap 5.3.8 로드 및 실제 사용을 확인했다. 추가 CSS의 명시적 테마 색과 글꼴은 변수 참조이며 색상 코드를 컴포넌트에 직접 추가하지 않았다. 투명 배경과 길이·애니메이션 값에는 리터럴이 있다. 새 클래스 prefix는 등록된 종류 또는 허용 예외다. 네 단어 클래스 두 개는 T-16-R04 참조. 두 JS 모듈의 모든 선언 함수와 생성자에 한 줄 한국어 요약 주석이 있다. |

## P0/P1 결함

| ID | 심각도 | 파일:줄 | 문제 | 재현/근거 | 기대 동작 | 상태 |
|---|---|---|---|---|---|---|
| T-16-R01 | P1 | `src/main/resources/static/js/render.js:139`, `src/main/resources/static/css/common.css:132` | 긴 WISH 제목이 오른쪽 열을 화면 밖으로 밀어 승격 버튼과 한 일의 완료 시각을 볼 수 없다. 좁아진 왼쪽·가운데 열의 표시도 깨진다. | 1920×1080 Chrome에서 WISH 제목을 `'긴 제목'.repeat(66)`(실제 264자)으로 채운 대표 응답을 렌더링한다. `build/t15-t16-review.png`에서 오른쪽 패널과 버튼이 화면 끝에서 잘린다. 바깥 스크롤이 숨겨져 문서 크기만 측정하면 이 결함을 놓친다. | 허용된 긴 제목을 행 안에서 줄여 표시하고 세 열, 완료 시각, 승격 버튼을 화면 안에 유지한다(REQ-4-1·4-4·4-5, V10). | RESOLVED — 정확히 198자인 제목과 50자 카테고리로 재검증 통과. 아래 재검증 참조 |

## P2/P3 개선 사항

- **T-15-R01(P2, RESOLVED)** — 최초 검증에서는 JSON이 아닌 200 본문에서 콘솔 기록 없이 SyntaxError가 전파됐다. 재검증 결과는 아래와 같다.
- **T-16-R02(P2)** — DOING 행은 파란 테두리만 적용되고 일반 TODO와 배경이 같다.
- **T-16-R03(P2)** — 렌더링 후 일정 안내가 중복되고 하단에서 지정된 Spec 4 안내가 사라진다. 정적 HTML을 수정했던 T-14-R01 이력과 구분한다.
- **T-16-R04(P3)** — 우선순위 높음·긴급 마감 클래스 두 개가 세 단계 제한을 넘는다.

세부 재현과 기대 동작은 `docs/review/backlog.md`에 기록했다. P2 3건, P3 1건이다.

## 실행 증거와 미검증 범위

`python build/t15-t16-review.py`로 원본 HTML·CSS·브라우저 모듈을 로컬 정적 서버에 올리고, 임시 Chrome 프로필에서 DTO 형태의 샘플과 모의 fetch를 실행했다. 실제 DB·앱 서버·변경 요청·새 의존성은 사용하지 않았다. 초기 두 실행은 결과 추출 방식과 Chrome의 비동기 처리 대기 문제로 결과를 수집하지 못했고, 보정 후 Chrome 실행과 DOM 수집이 완료됐다. 별도 Node 구문 검사는 경로 접근 권한 문제로 미완료이며, 두 모듈은 Chrome에서 실제 로드·실행됐다.

샘플, 스크립트, DOM 결과 JSON과 화면 캡처는 `build/`에만 저장했다. Chrome DOM·계산 스타일과 1920×1080의 대표 화면을 확인했다. 기준 이미지와의 정식 시각 비교, 다른 브라우저·뷰포트, 보조기기 확인, 감소된 모션 모드 실행, 실제 Spring HTTP 연동은 검증 미완료다.

실행 결과: Chrome API 모의 호출과 DOM 검증 완료. 200 비정상 본문 및 화면 결함 재현.
T-15 판정: **PASS** — 필수 요청·정상 응답·서버 오류 계약 확인, P2 1건.
최초 T-16 판정: **FAIL** — 긴 제목에서 핵심 화면 요소가 잘리는 P1 1건. 최신 판정은 아래와 같다.

## 수정 항목 재검증

Chrome에 기존과 같은 방식으로 원본 HTML·CSS·모듈을 로드했다. `python build/t15-t16-review.py t15-t16-retest`로 실행했으며 스크립트, 결과 JSON, 스크린샷은 `build/`에 저장했다.

| ID | 코드 위치 | 재검증 결과 | 상태 |
|---|---|---|---|
| T-15-R01 | `src/main/resources/static/js/api.js:54` | JSON이 아닌 HTTP 200 응답에서 콘솔 오류 1건을 기록했다. 호출부가 실제 ApiError 인스턴스(code=UNKNOWN_ERROR, status=200, 한국어 메시지)를 받았다. | RESOLVED |
| T-16-R01 | `src/main/resources/static/css/common.css:139`, `src/main/resources/static/js/render.js:139` | 1920×1080에서 198자 제목을 오늘 할 일 7행, 한 일 4행, 하고 싶은 일 4행 및 상단 집중 영역에 동시에 적용하고 50자 카테고리 4개를 표시했다. 제목과 카테고리는 원문을 DOM에 유지하며 말줄임으로 표시됐다. 완료·시작·승격 버튼과 완료 시각·우선순위·마감 문구가 화면과 조상 요소의 잘림 범위 안에 있었다. 짧은 제목 대비 세 열과 상단 세 영역의 폭은 동일했고 페이지 스크롤 이동은 0이었다. | RESOLVED |

최초 재현 문자열 `'긴 제목'.repeat(66)`은 공백을 포함해 264자였다. 위 결과는 정확히 198자인 입력으로 다시 측정한 것이다. T-16-R02·R03·R04는 재검증 범위에서 제외되어 OPEN 상태를 유지한다.

재검증 결과는 두 항목 모두 통과다.
T-15 최종 판정은 **PASS**다. P2 1건을 해결로 갱신했다.
T-16 최종 판정은 **PASS**다. 기존 P1 1건을 해결로 갱신했으며 P2 2건과 P3 1건이 열려 있다.
