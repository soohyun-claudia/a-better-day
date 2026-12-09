# T-16 후속 리뷰

검증일: 2026-12-09. 최종 판정: **PASS** — 요청한 수정 3건, 미사용 선택자 삭제 및 지정 회귀를 검증했다.

## 범위와 시작 조건

사용자의 Claude 수정 완료 보고와 리뷰 요청을 인수 근거로 삼았다. 실제 파일에 수정이 반영됐고, 검증 중 프로덕션 diff가 추가로 변하지 않았다. 다른 에이전트의 실행 상태 자체를 확인한 것은 아니다. T-16 후속 수정이 주 대상이며 T-20-R02 확인과 지정된 백로그 이월은 사용자의 명시적 요청에 따른다.

`git status --short`, `git diff HEAD`, `git ls-files --others --exclude-standard`로 확인한 시작 상태:

| 파일 | 분류 |
|---|---|
| `src/main/resources/static/css/common.css` | DOING 배경 변수·적용, 두 강조 클래스 이름 변경, 미사용 .btn_icon 및 해당 포커스 선택자 삭제 |
| `src/main/resources/static/js/render.js` | 두 강조 클래스 참조 변경, 일정·하단 안내 처리 수정 |
| `docs/review/backlog.md` | T-16-R02·R03·R04의 FIXED 기록 |
| `docs/review/T-13-screen.png`, `T-14-screen.png` | 시작 전부터 존재한 미추적 이미지. 직접 열어 확인했으며 이번 실행의 증거로 사용하거나 수정하지 않음 |

삭제된 파일은 없었다. `api.js`, `app.js`, `index.html`, Java, tasks.md는 미커밋 변경에 포함되지 않았다. `common.css:300`의 .num_week_done 글꼴 굵기 700은 HEAD에도 동일하므로 이번 변경과 구분한다. T-20-R02의 메서드 삭제도 이번 프로덕션 diff가 아닌 현재 코드 상태를 별도로 확인했다.

AGENTS.md, tech/code/frontend-conventions와 개발 계획 C10(T-16), 해당 요구사항을 기준으로 검토했다. 모델명 및 reasoning 설정은 이 세션에서 전환·확인할 수 없어 요청한 모델 설정이 적용됐다는 보장은 기록하지 않는다.

## Chrome에서 직접 확인한 사실

실제 설치된 Chrome의 headless 모드와 루프백 임시 서버를 사용했다. 운영 HTML·CSS·렌더러를 제공하고 입력 데이터만 모의 응답으로 구성했다. 측정 시 `innerWidth × innerHeight = 1920 × 1080`을 확인했다. 네이티브 마우스·키보드 수동 조작이 아니라 Chrome 안에서 DOM 클릭·키 이벤트·focus()와 computed style을 검사한 결과다.

| 항목 | 실행 및 관측 결과 | 판정 |
|---|---|---|
| T-16-R02 | DOING 배경 rgba(98, 174, 255, 0.12), 일반 TODO 배경 rgb(27, 32, 48). DOING 테두리 rgb(98, 174, 255), “진행 중” 뱃지 유지 | PASS → RESOLVED |
| T-16-R03 | 원본 index.html에 일정·하단 렌더러를 반복 실행. #sectionSchedule의 “Spec 3에서 구현 예정”, #bottomBar의 “Spec 4에서 구현 예정”이 각각 정확히 1회 | PASS → RESOLVED |
| T-16-R04 | .txt_priority_high와 .txt_due_urgent의 실제 색상 모두 rgb(255, 154, 82), font-weight 모두 700. 캡처에서도 주황 강조 표시 확인 | PASS → RESOLVED |
| .btn_icon 삭제 | 체크·시작·승격·빠른 추가에 포커스를 주면 :focus-visible 일치, 실제 포커스 대상 일치, solid 2px rgb(98, 174, 255) 윤곽선 확인 | PASS |
| 긴 제목 회귀 | 198자 제목, 50자 카테고리. 오늘 할 일 7행·한 일 4행·하고 싶은 일 4행·상단 집중할 일 검증. 제목 16개와 태그 4개 말줄임 확인 | PASS |
| 필수 요소 및 레이아웃 | 완료 버튼 7개, 시작 버튼 6개, 승격 버튼 4개, 완료 시각 4개, 우선순위·마감 문구 각 7개가 화면과 잘라내기 영역 안에 있음. 필수 문구의 Range 영역도 잘리지 않음. 짧은 제목과 긴 제목에서 세 본문 열·상단 세 영역 너비가 동일. 문서 크기 1920×1080, 스크롤 시도 결과 (0,0) | PASS |
| 체크·시작·승격 | 아이콘 자식 및 버튼 클릭에서 모의 서버에 PATCH DONE·DOING·TODO 전달. 동일 작업 연타는 요청 1회. 성공 후 GET 갱신. PATCH 오류 및 PATCH 성공 뒤 GET 오류에서도 화면 보존·오류 토스트·다시 요청 가능 | PASS |
| 빠른 추가 | trim된 title, TODO, MEDIUM, 서버 날짜 2031-01-02 전달. 중복 Enter는 POST 1회. 성공 후 입력 비움·포커스 유지, 실패 후 입력·화면 보존. 빈 값·201자·합성 IME 분기는 요청 없음, 200자 허용. 초기 날짜 미확정은 요청 없이 안내 | PASS |

버튼 focus-visible 검증은 **기존 버튼 자체의 스타일 유지**를 확인한 것이다. 갱신으로 DOM이 교체될 때 버튼 포커스를 복원하는 T-17a-R02가 해결됐다는 의미가 아니다.

이벤트 회귀는 기존 `build/t17b-review.py`와 `build/t17b-review.mjs`를 수정 없이 재실행했다. 이 스크립트는 30초 주기 갱신을 꺼서 이벤트 시나리오를 분리하며, 모의 서버는 요청 계약과 UI 오류 처리를 검증할 뿐 실제 백엔드의 상태 전이를 구현하지 않는다.

## 정적 코드 분석 근거

| 대상 | 파일·위치 | 확인 내용 |
|---|---|---|
| DOING 강조 | `src/main/resources/static/css/common.css:109`, `:348` | 파랑 배경을 CSS 변수로 정의하고 DOING에 적용. 기존 파란 border-color 유지 |
| 안내 요구사항 | `.kiro/specs/spec-1-task-core/requirements.md:187`, `:190` | REQ-4-6 원문 “Spec 3에서 구현 예정”, REQ-4-7 원문 “Spec 4에서 구현 예정”과 DOM 문구가 일치 |
| 안내 구현 | `src/main/resources/static/index.html:40`, `:88`; `src/main/resources/static/js/render.js:9`, `:195`, `:200` | 일정 본문은 replaceChildren()로 비워 헤더 안내만 남김. 하단은 기존 안내가 있는 boxWeekdayDone의 자식을 교체하므로 추가 누적되지 않음 |
| 클래스 변경 | `src/main/resources/static/js/render.js:105`, `:108`; `src/main/resources/static/css/common.css:383` | 등록된 txt prefix 및 세 단계 규칙 준수. HEAD 대비 색상 변수·700 선언은 동일하고 선택자 이름만 변경 |
| 참조 검색 | `src/` 전체 | 옛 두 클래스 및 btn_icon 0건. 검사 명령의 rg 종료 코드 1은 검색 일치 없음 |
| 포커스 선택자 | `src/main/resources/static/css/common.css:282`, `:419` | .tf_task_add:focus-visible은 독립적인 유효 규칙으로 남고 실제 버튼 세 종류의 규칙도 유지 |
| 이벤트 회귀 근거 | `src/main/resources/static/js/app.js:30`, `:169`, `:186`, `:201`, `:224` | 기존 이벤트 위임·상태 매핑·서버 날짜 사용 코드에는 이번 diff 없음. 실제 모의 요청으로 재확인 |
| T-20-R02 | `src/main/java/com/abetterday/task/service/TaskService.java:66`; `src/main/java/com/abetterday/dashboard/service/DashboardService.java:52`; `src/test/java/com/abetterday/dashboard/service/DashboardServiceTest.java:37`, `:135` | LocalDate 인자를 받는 메서드만 존재. src 내 인자 없는 선언·호출 0건, 호출부·목·검증 모두 날짜 전달 |

변경된 렌더러 함수의 한 줄 JSDoc을 확인했다. 추가 데이터 계산·fetch·사용자 입력의 HTML 삽입은 이번 diff에 없다. T-20-R02는 저장소 내부의 불필요한 메서드 제거와 회귀 확인 범위에서 RESOLVED로 판정한다.

## 실행 기록과 산출물

- `python src/test/t16_followup.py`: Chrome 결과 생성 성공. 결과 JSON의 예외 유무, 각 검사군이 비어 있지 않은지, 모든 가시성·문구·말줄임 결과, 너비·스크롤·안내 개수를 별도로 확인했다.
- `python build/t17b-review.py`: Chrome 이벤트 회귀 완료, 예외 없음. 서버 요청 로그와 UI 결과를 대조했다.
- `.\gradlew.bat test --tests com.abetterday.dashboard.service.DashboardServiceTest --offline --no-daemon --rerun-tasks`: **23건 실행, 실패 0, 오류 0, 건너뜀 0**, BUILD SUCCESSFUL. Spring 컨텍스트·DB 없이 Mockito와 Clock으로 실행했다. Lombok Unsafe 및 JVM 클래스 공유 경고가 있었으나 실패는 없었다.
- 검증 코드: `src/test/t16_followup.py`, `src/test/t16_followup.mjs`.
- 이번 화면·결과: `build/t16-followup.png`, `build/t16-followup-result.json`, `build/t17b-result.json`.
- Java 결과: `build/test-results/test/TEST-com.abetterday.dashboard.service.DashboardServiceTest.xml`.
- 임시 서버는 각 스크립트의 finally에서 종료했고 Chrome 검증 프로세스도 종료됐다. 개발 DB·실제 Spring 앱에 연결하지 않았고 .env를 읽지 않았다. 프로덕션 코드·tasks.md 수정 및 커밋 없음.

## 추정과 검증하지 않은 범위

- 색상 유지 판단은 현재 Chrome computed style와 변경 전후 동일한 CSS 선언에 근거한다. 이전 버전을 별도로 실행한 픽셀 단위 이미지 비교는 수행하지 않았다.
- 실제 한글 IME 조합, 물리 키보드 탐색·마우스 호버, 실제 슬립 복귀, 실제 Spring/DB 연동 및 전체 Java 테스트는 이번에 실행하지 않았다. 합성 이벤트 결과로 해당 항목의 완료를 주장하지 않는다.
- 저장소 외부에서 삭제된 Java 메서드를 호출하는지까지 확인하지 않았다.
- 이월한 OPEN 항목은 재검증하거나 해결 처리하지 않았다. 기존 보고서의 다른 미완료 항목도 상태를 바꾸지 않았다.

## 백로그 처리와 판정

T-16-R02·R03·R04와 T-20-R02만 RESOLVED로 갱신하고 기존 수정 설명에 이번 근거를 덧붙였다. T-17a-R01·R02, T-14-R02, T-13-R01은 OPEN을 유지하며 “Spec 2 정리 작업으로 이월”, T-17a-R03은 OPEN을 유지하며 “Spec 4로 이월”을 추가했다. 표 내부 빈 줄만 제거했고 기존 문제·근거·권장 사항은 보존했다.

새 P0/P1 결함 0건. 새 P2/P3 개선 사항 0건. 기존 개선 사항과 이월 기록은 [backlog.md](backlog.md)에 있다.

실행 결과: Chrome 화면·DOM·computed style·이벤트 회귀 통과, DashboardServiceTest 23/23 통과.
최종 판정: **PASS**.
근거: 지정 수정 및 회귀의 필수 검증 완료, 새 P0/P1 없음. 미실행 범위와 기존 OPEN 항목은 해결 판정에서 제외함.

