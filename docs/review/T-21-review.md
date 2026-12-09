# T-21 TaskRepository 통합 테스트 (Testcontainers)

최종 판정: **PASS** (P0/P1 없음). Codex 독립 재검증 결과는 9절에 있다. 1~8절은 Claude의 최초 자체 검증 이력이다.

## 1. 범위 및 근거

- 대상은 커밋된 `TaskRepository`와 `V1__create_task.sql`이다. design.md 6-2, tasks.md T-21, db-conventions.md의 unique·partial index 규칙(28, 33~34줄)만 참고했다.
- 이 문서는 구현자(Claude)가 사용자 지시로 직접 작성한 자체 검증 기록이다. Codex의 독립 리뷰가 아니다.
- `src/main`, `build.gradle`은 수정하지 않았다. 개발 DB(5433)와 `.env`는 읽거나 접속하지 않았다.

## 2. 작성·변경 파일

| 구분 | 파일 |
|---|---|
| 신규 | `src/test/java/com/abetterday/support/PostgresContainerSupport.java` |
| 신규 | `src/test/java/com/abetterday/task/repository/TaskRepositoryTest.java` |
| 수정 | `src/test/java/com/abetterday/AbetterdayApplicationTests.java` |
| 수정 | `.kiro/specs/spec-1-task-core/tasks.md` (T-21 체크) |

## 3. 설계 요약

- **컨테이너**: Testcontainers 2.0.5. 1.x와 달리 `org.testcontainers.postgresql.PostgreSQLContainer`를 쓴다(jar에서 확인). 이미지는 개발 DB와 같은 `postgres:17`이다.
- **격리**: `PostgresContainerSupport`가 JVM당 컨테이너 하나를 띄우고, `@DynamicPropertySource`로 `spring.datasource.url/username/password`를 컨테이너 값으로 덮어쓴다. 테스트에는 `spring.config.import=`를 줘서 `.env`를 읽지 않게 했다.
- **마이그레이션**: `@DataJpaTest` + `@AutoConfigureTestDatabase(replace = NONE)`라서 Flyway가 실제 V1 SQL을 컨테이너에 적용하고, JPA `ddl-auto=validate`가 엔티티와 스키마 일치를 함께 검증한다. 제약 위반 메시지에 V1의 제약·인덱스 이름이 나오는 것으로 실제 SQL 적용을 확인했다.
- **데이터 준비**: 삭제 행, 제약 위반 행, 특정 완료 시각 행은 엔티티 API로 만들 수 없어 JdbcTemplate SQL로 넣고, 조회 전에 flush·clear 한다. 엔티티 API로 넣을 수 있는 경우(DOING 중복, DONE 완료 시각 누락)는 `saveAndFlush`를 쓴다. 각 테스트는 트랜잭션 롤백으로 서로 격리된다.

## 4. 테스트 케이스와 결과 (TaskRepositoryTest 12건)

| 메서드 | 검증 내용 |
|---|---|
| findDoneTodayExcludesYesterday | 어제 23:59:59 완료 제외, 오늘 완료 포함 |
| findDoneTodayBoundaries | 오늘 자정 정각 포함, 다음 날 자정 정각 제외 |
| findDoneTodayOrdersByDoneAtDesc | 완료 시각 내림차순 |
| findDoneTodayExcludesDeleted | 논리 삭제된 완료 항목 제외 |
| findByStatusInFiltersByStatus | TODO·DOING 지정 시 해당 상태만 반환 |
| findByStatusInExcludesDeleted | 삭제 항목 제외 |
| singleLookupsExcludeDeleted | findById, findFirstByStatus가 삭제 항목을 못 찾음 |
| secondDoingViolatesUniqueIndex | 두 번째 DOING 삽입 시 `uq_task_single_doing` 위반 예외 |
| deletedDoingDoesNotBlockNewDoing | 삭제된 DOING이 있어도 새 DOING 삽입 성공 |
| doneWithoutDoneAtViolatesCheck | DONE인데 done_at 없음 → `chk_task_done_at` 예외 |
| doneAtWithoutDoneViolatesCheck | TODO인데 done_at 있음 → `chk_task_done_at` 예외 |
| invalidStatusViolatesCheck | 허용 외 status → `chk_task_status` 예외 |

실행: `./gradlew test --tests '*TaskRepositoryTest' --tests '*AbetterdayApplicationTests'`
- TaskRepositoryTest: tests=12, skipped=0, failures=0, errors=0.
- AbetterdayApplicationTests: tests=1, skipped=0, failures=0, errors=0.
- 두 클래스 모두 임시 컨테이너에 연결했다고 기록했다. 종료 후 테스트 컨테이너가 남아 있지 않음을 `docker ps`로 확인했다는 최초 실행 이력이다.

## 5. AbetterdayApplicationTests 처리

삭제하지 않고 Testcontainers 기반으로 바꿨다. 이유는 다음과 같다.
- 변경 전에는 `@SpringBootTest`가 `application.yml`과 `.env`의 접속 정보로 개발 DB에 붙을 수 있었다.
- 전체 컨텍스트(Flyway + JPA validate + 모든 빈 조립)가 실제로 뜨는지 확인하는 유일한 테스트라서 가치가 있다.
- 같은 `PostgresContainerSupport`를 상속해 컨테이너를 TaskRepositoryTest와 공유한다. 이 클래스는 컨텍스트가 뜨는 데 약 42초 걸렸다.

## 6. 발견 사항

P0/P1/P2 없음. 참고 사항은 다음과 같다.
- (참고) 컨테이너 첫 기동은 이미지 상태에 따라 시간이 걸린다. 이번 전체 빌드는 약 1분 51초였다.
- (참고) `due_time`만 있는 행(`chk_task_due`) 위반은 T-21 항목에 없어 이번에 넣지 않았다. 필요하면 후속 항목으로 추가할 수 있다.

## 7. 확인하지 못한 것

- 이 테스트가 실제로 결함을 잡는지 확인하는 변이 검증(인덱스·제약을 일부러 빼고 실패하는지 보기)은 하지 않았다.
- `spring.config.import=` 덕에 `.env`가 읽히지 않았는지는 컨텍스트 로딩 성공으로만 간접 확인했고, 로그로 직접 확인하지는 않았다.
- `@DataJpaTest`의 전체 컨텍스트와 다른 슬라이스 환경, 동시 요청 시 DOING 경합은 다루지 않았다.

## 8. 판정

T-21 요구 3항목(findDoneToday, findByStatusIn, DOING partial unique index)과 요청한 추가 항목(삭제 제외, done_at·status 제약)이 모두 실제 PostgreSQL에서 통과했다. 판정은 **PASS**다.

## 9. Codex 독립 재검증

사용자가 Claude의 작업을 독립적으로 확인하고 부족한 테스트를 보완하도록 요청했다. Git 상태·HEAD diff·미추적 목록으로 변경 범위를 확인했다. 기존 변경은 AbetterdayApplicationTests, 신규 컨테이너 기반 클래스·Repository 테스트·본 보고서, tasks 체크다. 미추적 정적 폰트와 기존 T-13·T-14 산출물은 T-21 범위 밖으로 두었다. TaskRepository·V1·build.gradle은 HEAD 대비 변경이 없었다.

tasks T-21, Design 6-2와 db-conventions의 마이그레이션·논리 삭제·task 제약 부분을 대조했다. 기존 12건의 검증은 요청 범위를 대부분 충족했지만, 실제 V1 적용 이력과 테스트 설정의 격리 여부를 자동 단언하는 부분이 부족했다.

### 보완 내용

- 두 테스트 클래스의 `spring.config.location`을 `classpath:t21-isolated.properties`로 지정했다. 테스트 전용 설정은 빈 config.import, JPA validate, 실제 classpath 마이그레이션 경로, Flyway 활성화 및 clean 금지를 명시한다.
- `PostgresContainerSupport`는 Testcontainers가 생성한 주소를 DataSource와 Flyway 양쪽에 명시적으로 주입하고, 호스트 매핑 포트가 5433이면 컨텍스트를 만들기 전에 중단한다. 재사용 컨테이너 설정은 false다.
- 매 테스트 전에 컨테이너 실행 상태, 데이터소스·Flyway의 컨테이너 주소 일치, 실제 current_database 일치, 설정 소스에 .env·application.yml이 없음을 단언했다. .env 파일 자체는 읽지 않았다. 접속 값은 검사 출력에 노출하지 않는다.
- `migrationV1IsApplied`는 flyway_schema_history의 V1__create_task.sql 성공과 체크섬 존재를 확인한다. Hibernate는 validate이므로 테이블 생성 주체는 Flyway다.
- `deletedAndActiveDoingRespectPartialIndex`는 삭제된 DOING 2건과 활성 DOING 1건을 허용한 뒤 두 번째 활성 DOING에서 uq_task_single_doing 위반을 확인한다.
- `findAllExcludesDeleted`로 범용 조회의 삭제 제외도 추가했다. 기존 테스트 함수에 한 줄 요약 주석을 보완했다.

기존 findDoneToday의 어제 제외·시작 포함·종료 제외·정렬·삭제 제외, 상태 필터, 단건 조회 삭제 제외, DOING 중복 및 삭제된 DOING 허용, DONE/완료 시각 양방향 불일치, 잘못된 상태값 검증도 모두 유지하고 재실행했다.

### 실행과 안전성

Docker Desktop 프로세스 실행을 확인한 뒤 docker info로 데몬 응답을 확인했다. 새로 Docker Desktop을 시작하는 동작은 없었다. 캐시의 testcontainers-postgresql-2.0.5.jar를 jar tf로 확인했으며 `org/testcontainers/postgresql/PostgreSQLContainer.class`가 실제로 존재했다. JAR에는 예전 패키지의 클래스도 함께 있으므로 1.x 패키지가 무조건 없다고 가정하지 않았다.

기존 Java 25와 Gradle 캐시를 사용해 다음 명령으로 실행했다.

```powershell
.\gradlew.bat --offline --no-daemon test --tests com.abetterday.task.repository.TaskRepositoryTest --tests com.abetterday.AbetterdayApplicationTests
```

결과는 BUILD SUCCESSFUL in 40s, 종료 코드 0이다. TaskRepositoryTest 15건과 AbetterdayApplicationTests 1건 모두 실패·오류·건너뜀 0건이었다. 테스트 소스가 새로 컴파일됐고 test 태스크가 실행됐다. 결과 XML은 `build/test-results/test/`, 실행 로그는 `build/t21-codex-run.log`에 있다. 실행 뒤 추가한 변경은 함수 요약 주석뿐이다.

Testcontainers 라벨로 종료 후 컨테이너를 조회한 결과 0건이었다. 개발 DB에 SQL을 실행하거나 Compose·개발 볼륨을 변경하는 명령은 수행하지 않았다. 기존 운영 코드와 공용 빌드 설정을 수정할 필요는 확인되지 않았다. 새 의존성 추가는 없었다.

AbetterdayApplicationTests는 전체 빈 조립·Flyway·JPA validate 확인을 위해 유지한다. 이번 실행에서는 테스트 전용 설정과 같은 격리 컨테이너 기반 클래스로 안전하게 기동됨을 확인했다.

확인된 프로덕션 결함과 신규 P2/P3는 0건이다. 동시 요청 경합과 마이그레이션 변이 검증은 이번 요청의 검증 범위 밖이며 실행하지 않았다. tasks 체크박스는 Codex가 수정하지 않았고 커밋하지 않았다.

테스트 결과: Repository 15건 + 전체 컨텍스트 1건 통과, 실패·오류·건너뜀 0건.
최종 판정: **PASS** — 실제 V1과 요청된 조회·제약 검증 및 테스트 DB 격리 확인 완료.
변경 범위: src/test의 테스트·전용 설정과 본 리뷰 보고서. 프로덕션·개발 DB·tasks 변경 및 커밋 없음.
