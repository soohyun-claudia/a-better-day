# 리뷰 개선 사항 백로그

| ID | 작업 | 심각도 | 파일:줄 | 문제 | 재현/근거 | 기대 동작 및 수정 권장 | 상태 |
|---|---|---|---|---|---|---|---|
| T-19-R02 | T-19 | 이전 P2, 오등록 철회 | `src/main/java/com/abetterday/task/service/DueLabeler.java:53-54` | 요구사항 해석 오류로 “오늘 마감”을 기대한 테스트 문제였으며 프로덕션 결함이 아님 | REQ-4-3 및 design의 실제 문구는 “오늘 중”. 오늘 분기가 일요일보다 먼저 적용됨. 기대값 정정 후 일요일 자정·정오·23:59:59 테스트 3개 모두 통과 | 테스트 기대값을 “오늘 중”, urgent=false로 정정함. 프로덕션 문구 변경 권고 철회. 상세 근거는 `docs/review/T-19-review.md` 2·4·5절 참조 | RESOLVED |

| T-20-R01 | T-20 | P2 잠재 위험 | `src/main/java/com/abetterday/dashboard/service/DashboardService.java:47`, `src/main/java/com/abetterday/task/service/TaskService.java:71` | 자정 걸침 요청에서 완료 조회 구간과 상단 날짜가 달라질 수 있었음 | `DashboardServiceTest.java:220`에서 자정 직전·직후 요청이 각각 요청 시작일의 완료 구간과 상단 날짜를 사용하는지 확인함 | 요청 시작의 서울 날짜를 완료 조회와 상단 날짜에 공유함. 재검증 결과는 `docs/review/T-20-review.md` 7절 참조 | RESOLVED |

| T-13-R01 | T-13 | P3 | `src/main/resources/static/css/common.css:128`, `:200` | 기본 3단·하단 배치를 직접 CSS grid와 gap으로 정의하여 Bootstrap 기본 배치 유틸리티 우선 원칙 반영이 부족함 | `#mainContent`의 display/grid-template-columns/gap 및 `#bottomBar`의 동일 속성을 직접 선언. tech·frontend-conventions는 기본 뼈대와 간격에 Bootstrap grid/flex/spacing 우선 사용 명시 | Bootstrap 배치·간격 유틸리티로 옮길 수 있는 부분을 우선 사용하고 고유 열 비율 등만 CSS로 유지. T-14 HTML과 함께 후속 조정하되 이번 리뷰에서 수정하지 않음 | OPEN |

| T-14-R01 | T-14 | P2 | `src/main/resources/static/index.html:40`, `:88` | 일정·하단 자리의 지정된 구현 예정 안내 누락 | REQ-4-6/7의 문구가 누락되었으나, 수정 후 일정에 “Spec 3에서 구현 예정”, 하단에 “Spec 4에서 구현 예정”이 표시됨 | 지정된 안내를 각 자리에 표시하고 아직 구현되지 않은 집계로 오해하지 않도록 정리 | RESOLVED |
| T-14-R02 | T-14 | P3 | `src/main/resources/static/index.html:30` | 진행률 막대가 일반 div여서 보조기술에 진행률 역할·이름·범위·값을 제공하지 않음 | box_progress_bar/progressFill에 role 및 aria 속성 없음. 별도 텍스트 0/0은 있으나 진행률 위젯으로 연결되지 않음 | Bootstrap 5.3.8 progress 패턴에 맞춰 역할·aria-labelledby·min/max/now를 제공하고 향후 렌더링 시 값도 함께 갱신 | OPEN |

| T-20-R02 | T-20 | P3 | `src/main/java/com/abetterday/task/service/TaskService.java:66` | 인자 없는 공개 메서드 `getDoneToday()`가 호환용으로 남아 있음 | `src/main`과 `src/test`의 참조를 검색한 결과 인자 없는 호출은 0건이며 대시보드는 날짜를 전달함 | 저장소 밖의 호출 여부와 기존 API 호환성, 공개 메서드를 유지할 필요를 별도로 검토한 뒤 삭제 여부 결정 | FIXED — 인자 없는 `getDoneToday()` 삭제, `getDoneToday(LocalDate)` 오버로드만 유지 |

| T-15-R01 | T-15 | P2 | `src/main/resources/static/js/api.js:54` | 성공 HTTP 상태에서 JSON 파싱 실패 시 오류 형식과 콘솔 기록이 빠짐 | 모의 fetch가 JSON이 아닌 HTTP 200 본문을 반환하면 SyntaxError가 전파되고 콘솔 오류는 0건 | 실패를 기록하고 호출부가 처리할 code·message가 있는 오류로 전파 | RESOLVED — HTTP 200의 잘못된 JSON에서 콘솔 오류 1건과 UNKNOWN_ERROR ApiError 전파를 Chrome에서 확인 |
| T-16-R02 | T-16 | P2 | `src/main/resources/static/css/common.css:244`, `:252` | DOING 행의 파란 배경 강조 누락 | Chrome에서 일반 TODO와 DOING 모두 배경 rgb(27, 32, 48), DOING 테두리만 파랑 | REQ-4-3에 따라 파랑 계열 배경으로 강조하고 진행 중 뱃지 유지 | OPEN |
| T-16-R03 | T-16 | P2 | `src/main/resources/static/js/render.js:196`, `:201` | 일정 안내 중복과 하단 Spec 4 안내 삭제 | 기존 HTML에서 두 자리 렌더러를 실행하면 일정에 기존 Spec 3 외의 안내가 추가되고 하단의 Spec 4 안내가 일반 문구로 교체됨. T-14-R01의 정적 골격 정정 이후 렌더 단계에서 생긴 문제 | 일정과 하단에 지정된 Spec 3·4 안내를 각 한 번 표시(REQ-4-6·4-7) | OPEN |
| T-16-R04 | T-16 | P3 | `src/main/resources/static/js/render.js:106`, `:109` | 생성 클래스 이름 두 개가 최대 세 단계 규칙을 넘음 | `txt_task_priority_high`와 `txt_task_due_urgent`는 네 단계이며 common.css:279에서도 사용 | 등록된 prefix를 유지하면서 세 단계 이내로 이름을 정리 | OPEN |

| T-17a-R01 | T-17a | P2 | `src/main/resources/static/js/app.js:56`, `src/main/resources/static/js/api.js:65` | 15초 후 타이머는 정리되지만 기존 HTTP 요청이 취소되지 않음 | Chrome에서 7번 응답을 보류한 채 15초를 기다리면 토스트가 뜨고 8번이 시작되지만 7번은 여전히 대기 중이며 signal이 없다. 영구 지연이 반복될 때 연결이 쌓일 수 있다. | 제한 시 실제 요청도 취소하고 타이머 정리와 늦은 응답 차단을 유지 | OPEN |
| T-17a-R02 | T-17a | P2 | `src/main/resources/static/js/app.js:68`, `src/main/resources/static/js/render.js:65` | 갱신 시 작업 버튼의 키보드 포커스가 사라짐 | 완료 버튼에 포커스 후 주기 갱신 콜백을 실행하면 기존 버튼이 DOM에서 제거되고 포커스가 body로 이동. 입력창은 유지됨 | 새 행에 같은 data-action과 data-id의 버튼이 있으면 포커스를 복원하고, 삭제된 행의 이동 기준도 정함 | OPEN |
| T-17a-R03 | T-17a | P3 | `src/main/resources/static/index.html:83`, `src/main/resources/static/js/app.js:72` | 하단 이번 주 완료 숫자가 서버 데이터와 연결되지 않음 | 샘플 응답 갱신 뒤에도 weekDoneNum은 대시다. 현재 DashboardResponse에는 주간 완료 집계 필드가 없음 | 후속 Spec의 주간 완료 계약과 렌더링을 함께 연결 | OPEN |
| T-17a-R04 | T-17a | P3 | `src/main/resources/static/js/app.js:77`, `:79`, `:86`, `:135`, `:140` | 기존 일부 함수의 주석이 한 줄 요약 형식과 달랐음 | T-17b에서 콜백을 이름 있는 함수로 분리하고 각 함수 및 refreshAll에 한 줄 JSDoc을 적용한 것을 정적으로 확인 | 한 줄 함수 요약 형식 적용 완료. 상세 근거는 T-17b-review.md 참조 | RESOLVED |

T-19 오등록 정정 이력은 보존한다.
