# T-17b 이벤트·빠른 추가 리뷰

## 범위와 시작 조건

사용자가 Claude의 구현 완료를 보고했다. 완료 보고를 기준으로 구현 작업 종료를 판단하고 실제 파일을 대조했다. `git status --short`, `git diff HEAD`, `git ls-files --others --exclude-standard`를 확인했다. 변경은 `src/main/resources/static/js/app.js`와 `.kiro/specs/spec-1-task-core/tasks.md`의 T-17b 체크에 한정된다. 삭제 파일은 없다. 미추적 T-13·T-14 이미지·JSON 네 파일은 기존 산출물이다.

예상 밖의 프로덕션 변경은 없다. api.js·render.js·modal.js·index.html·common.css·Java는 HEAD 대비 변경이 없다. 프로덕션과 tasks.md 수정 및 커밋은 수행하지 않았다.

근거는 개발 계획 C11·V11의 T-17b 범위, tasks T-17b, Requirements REQ-3 상태 변경과 REQ-4-3·REQ-5, Design 3-3의 API 및 CreateTaskRequest, 4-4의 빠른 추가, tech·code-conventions·frontend-conventions다.

## 검토 결과

| 항목 | 판단과 근거 |
|---|---|
| 이벤트 등록 | `app.js:223`에서 listTodo·listWish의 click과 tfTodoAdd의 keydown을 각각 한 번 등록한다. Chrome 계측에서도 각각 1회였고 여러 번의 재렌더 뒤 추가 등록은 없었다. |
| 이벤트 위임 | `app.js:169`의 closest와 currentTarget.contains로 목록 내부 버튼을 찾는다. 완료·시작·승격 아이콘과 승격 버튼 본체 클릭을 실제 DOM 이벤트로 전달했다. 서버에는 각각 PATCH /api/tasks/{id}와 DONE·DOING·TODO가 도달했다. 렌더러의 글자는 버튼의 텍스트 노드이므로 글자 영역의 브라우저 이벤트 대상 역시 버튼이다. 실제 마우스 좌표 클릭은 수행하지 않았다. |
| 같은 task 잠금 | `app.js:156`의 pendingTaskIds 등록은 첫 await 이전이다. 완료 요청이 진행 중일 때 같은 task의 시작·완료를 더 눌러도 PATCH는 1건이었다. 성공·PATCH 409·PATCH 성공 후 GET 500 뒤 같은 task의 후속 클릭이 각각 새 PATCH를 보냈다. finally에서 잠금이 해제된다. |
| 변경 뒤 재조회 | `app.js:160`, `:197`에서 refreshAll을 호출한다. 서버 로그상 성공한 PATCH 6건과 POST 5건 모두 뒤에 GET이 있었다. 실패한 PATCH·POST 뒤에는 재조회가 없었다. |
| 빠른 추가 DTO | `app.js:186`은 title·status=TODO·priority=MEDIUM·dueDate를 보낸다. `CreateTaskRequest.java:12`와 Design 3-3의 이름·타입에 맞고 선택 항목 category·dueTime은 생략한다. 서버 today를 2031-01-02로 설정하자 모든 POST에 같은 dueDate가 도달했다. 브라우저 날짜 계산은 생성 본문에 사용하지 않는다. |
| 입력 검증 | `app.js:201`의 trim·공백 무시·200자 초과 거부를 확인했다. 201자 입력은 POST 0건, 정확히 200자는 성공했다. isComposing=true와 keyCode=229의 합성 Enter는 요청을 보내지 않았다. 초기 GET을 보류해 lastRenderedToday가 null인 상태에서도 POST 0건과 안내 토스트를 확인했다. |
| 추가 잠금과 입력 | `app.js:183`은 POST 대기 동안 Enter 중복을 막는다. 연속 Enter는 POST 1건이었다. 성공 시 입력은 비워지고 포커스는 유지됐다. POST 400에서는 입력·목록 노드가 유지되고 오류 메시지가 표시됐으며 재시도가 가능했다. 요청 중 다른 내용을 입력하면 그 내용을 보존했다. |
| 생성 성공 후 조회 실패 | POST 201 뒤 GET 500에서도 이전 목록 노드와 서버 오류 토스트를 확인했다. 생성이 성공했으므로 입력은 비워졌으며 후속 생성이 가능했다. 추가 잠금은 POST 종료 시 해제되고 재조회 종료까지 유지하지 않는 구조다. |
| 실패 화면 보존 | PATCH 409와 후속 GET 500에서 원래 목록 노드가 유지됐다. 토스트 본문은 가짜 서버가 내려준 ApiError의 메시지와 일치했다. |
| 모듈 책임 | fetch는 앱 소스에서 `api.js:38` 한 곳이다. 신규 상태는 모듈 내부이며 window에 노출되지 않았다. 서버 응답의 정렬·집계·마감 문구를 재계산하는 변경은 없다. new Date는 기존 시계 표시에서만 사용한다. |
| 주석 | app.js의 모든 함수에 한 줄 JSDoc 요약이 있다. 기존 인라인 콜백이 startTimeout·rejectByTimeout·clearTimer·releaseRefreshLock으로 분리됐고 refreshAll도 한 줄 주석이다. T-17a-R04를 RESOLVED로 갱신했다. |
| 기존 CSS | `common.css:327`에 체크 버튼 호버의 초록 테두리·배경과 아이콘 표시, `:337`에 세 버튼의 focus-visible, `:390`에 2초 pulse, `:399`에 prefers-reduced-motion의 animation:none이 있다. 이번 검증은 해당 선언의 정적 확인이다. |

## 실행 방법과 한계

`python build/t17b-review.py`로 루프백 임시 서버와 Chrome을 실행했다. HTML 응답의 진입 모듈만 검증 스크립트로 연결하고 원본 app.js와 의존 모듈을 불러왔다. 실제 콘텐츠 뷰포트는 1920×1080이었다. 가짜 서버가 GET·POST·PATCH를 받아 요청 본문과 응답 상태를 기록했다. 단위 시나리오에 주기 갱신이 끼어들지 않도록 30초 interval은 계측 코드에서 중단했다.

샘플은 같은 task의 재시도를 관찰할 수 있도록 성공 뒤에도 같은 목록 ID를 돌려준다. 이 결과는 프론트의 전송·잠금·재조회·오류 처리 증거이며 실제 백엔드 상태 전환 검증은 별도다. 검증 코드와 결과는 `build/t17b-review.py`, `build/t17b-review.mjs`, `build/t17b-result.json`에 저장했다. 임시 서버와 Chrome은 종료했다.

검증 미완료 항목은 실제 한글 IME 조합, 실제 Spring 연동, 눈으로 확인한 호버·포커스 모습, 감소된 모션 설정에서의 실제 애니메이션이다. 합성 이벤트와 CSS 선언 확인 범위를 넘어선 성공을 주장하지 않는다.

확인된 P0/P1 결함은 0건이며 신규 P2/P3는 0건이다. T-17a-R04는 주석 수정 확인 후 RESOLVED로 갱신했고, 그 밖의 기존 백로그는 재검증하지 않았다.

실행 결과는 Chrome에서 클릭 위임·중복 방지·성공과 실패 후 잠금 해제·빠른 추가 검증 통과다.
최종 판정은 **PASS**다. T-17b 필수 로직과 요청 계약을 확인했으며 P0/P1 결함은 없다.
한계는 실제 IME·Spring 연동·육안 스타일 검증 미완료이며, 상세 근거와 주석 해결 상태는 본 보고서와 backlog.md에 기록했다.
