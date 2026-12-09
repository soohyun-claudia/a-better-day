package com.abetterday.task.repository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.abetterday.support.PostgresContainerSupport;
import com.abetterday.task.domain.Task;
import com.abetterday.task.domain.TaskPriority;
import com.abetterday.task.domain.TaskStatus;
import jakarta.persistence.EntityManager;
import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

/** 실제 PostgreSQL(Testcontainers)에 Flyway V1을 적용해 TaskRepository와 DB 제약을 검증한다. */
@DataJpaTest(showSql = false, properties = "spring.config.location=classpath:t21-isolated.properties")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class TaskRepositoryTest extends PostgresContainerSupport {

    private static final OffsetDateTime TODAY_START = OffsetDateTime.parse("2026-11-10T00:00:00+09:00");
    private static final OffsetDateTime TODAY_END = OffsetDateTime.parse("2026-11-11T00:00:00+09:00");

    @Autowired
    private TaskRepository repository;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private EntityManager entityManager;

    /** 상태·완료 시각·삭제 여부를 직접 지정해 행을 넣는다. 제약 위반 행도 만들기 위해 SQL로 넣는다. */
    private void insert(String title, String status, OffsetDateTime doneAt, String deletedYn) {
        jdbc.update("INSERT INTO task (title, status, done_at, deleted_yn) VALUES (?, ?, ?, ?)",
                title, status, doneAt, deletedYn);
    }

    /** SQL로 넣은 행이 영속성 컨텍스트 캐시에 가려지지 않도록 비운다. */
    private void clearPersistenceContext() {
        entityManager.flush();
        entityManager.clear();
    }

    /** 조회 결과의 제목만 뽑는다. */
    private List<String> titles(List<Task> tasks) {
        return tasks.stream().map(Task::getTitle).toList();
    }

    /** 새 TODO task를 만든다. */
    private Task newTask(String title, TaskStatus status) {
        return Task.create(title, status, TaskPriority.MEDIUM, null, null, null);
    }

    /** 실제 V1 SQL이 Flyway 이력에 성공으로 남고 체크섬이 기록되는지 검증한다. */
    @Test
    @DisplayName("실제 V1 마이그레이션이 격리 DB에 성공적으로 적용된다")
    void migrationV1IsApplied() {
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM flyway_schema_history
                WHERE version = '1' AND script = 'V1__create_task.sql'
                  AND success = true AND checksum IS NOT NULL
                """, Integer.class)).isEqualTo(1);
    }

    /** 삭제된 DOING 여러 건과 활성 DOING 한 건 뒤의 두 번째 활성 행을 차단한다. */
    @Test
    @DisplayName("삭제된 DOING을 제외하고 활성 DOING만 한 개로 제한한다")
    void deletedAndActiveDoingRespectPartialIndex() {
        insert("삭제 진행 하나", "DOING", null, "Y");
        insert("삭제 진행 둘", "DOING", null, "Y");
        repository.saveAndFlush(newTask("활성 진행", TaskStatus.DOING));
        assertThatThrownBy(() -> repository.saveAndFlush(newTask("활성 진행 중복", TaskStatus.DOING)))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("uq_task_single_doing");
    }

    /** 범용 전체 조회에서도 논리 삭제한 항목이 제외되는지 검증한다. */
    @Test
    @DisplayName("findAll도 논리 삭제한 항목을 제외한다")
    void findAllExcludesDeleted() {
        insert("삭제됨", "WISH", null, "Y");
        insert("남음", "WISH", null, "N");
        clearPersistenceContext();
        assertThat(titles(repository.findAll())).containsExactly("남음");
    }

    /** findDoneToday는 어제 완료된 항목을 제외한다 검증한다. */
    @Test
    @DisplayName("findDoneToday는 어제 완료된 항목을 제외한다")
    void findDoneTodayExcludesYesterday() {
        // given
        insert("어제 막판", "DONE", OffsetDateTime.parse("2026-11-09T23:59:59+09:00"), "N");
        insert("오늘 오전", "DONE", OffsetDateTime.parse("2026-11-10T09:00:00+09:00"), "N");
        clearPersistenceContext();

        // when
        List<Task> result = repository.findDoneToday(TODAY_START, TODAY_END);

        // then
        assertThat(titles(result)).containsExactly("오늘 오전");
    }

    /** findDoneToday는 자정 정각은 포함하고 다음 날 자정은 제외한다 검증한다. */
    @Test
    @DisplayName("findDoneToday는 자정 정각은 포함하고 다음 날 자정은 제외한다")
    void findDoneTodayBoundaries() {
        // given
        insert("오늘 자정 정각", "DONE", TODAY_START, "N");
        insert("내일 자정 정각", "DONE", TODAY_END, "N");
        clearPersistenceContext();

        // when
        List<Task> result = repository.findDoneToday(TODAY_START, TODAY_END);

        // then
        assertThat(titles(result)).containsExactly("오늘 자정 정각");
    }

    /** findDoneToday는 완료 시각 내림차순으로 돌려준다 검증한다. */
    @Test
    @DisplayName("findDoneToday는 완료 시각 내림차순으로 돌려준다")
    void findDoneTodayOrdersByDoneAtDesc() {
        // given
        insert("이른", "DONE", OffsetDateTime.parse("2026-11-10T08:00:00+09:00"), "N");
        insert("늦은", "DONE", OffsetDateTime.parse("2026-11-10T20:00:00+09:00"), "N");
        insert("중간", "DONE", OffsetDateTime.parse("2026-11-10T12:00:00+09:00"), "N");
        clearPersistenceContext();

        // when
        List<Task> result = repository.findDoneToday(TODAY_START, TODAY_END);

        // then
        assertThat(titles(result)).containsExactly("늦은", "중간", "이른");
    }

    /** findDoneToday는 논리 삭제된 완료 항목을 제외한다 검증한다. */
    @Test
    @DisplayName("findDoneToday는 논리 삭제된 완료 항목을 제외한다")
    void findDoneTodayExcludesDeleted() {
        // given
        insert("삭제됨", "DONE", OffsetDateTime.parse("2026-11-10T10:00:00+09:00"), "Y");
        insert("남음", "DONE", OffsetDateTime.parse("2026-11-10T11:00:00+09:00"), "N");
        clearPersistenceContext();

        // when
        List<Task> result = repository.findDoneToday(TODAY_START, TODAY_END);

        // then
        assertThat(titles(result)).containsExactly("남음");
    }

    /** findByStatusIn은 지정한 상태의 항목만 돌려준다 검증한다. */
    @Test
    @DisplayName("findByStatusIn은 지정한 상태의 항목만 돌려준다")
    void findByStatusInFiltersByStatus() {
        // given
        insert("위시", "WISH", null, "N");
        insert("투두", "TODO", null, "N");
        insert("진행", "DOING", null, "N");
        insert("완료", "DONE", TODAY_START, "N");
        clearPersistenceContext();

        // when
        List<Task> result = repository.findByStatusIn(List.of(TaskStatus.TODO, TaskStatus.DOING));

        // then
        assertThat(titles(result)).containsExactlyInAnyOrder("투두", "진행");
    }

    /** findByStatusIn은 논리 삭제된 항목을 제외한다 검증한다. */
    @Test
    @DisplayName("findByStatusIn은 논리 삭제된 항목을 제외한다")
    void findByStatusInExcludesDeleted() {
        // given
        insert("삭제됨", "TODO", null, "Y");
        insert("남음", "TODO", null, "N");
        clearPersistenceContext();

        // when
        List<Task> result = repository.findByStatusIn(List.of(TaskStatus.TODO));

        // then
        assertThat(titles(result)).containsExactly("남음");
    }

    /** findById와 findFirstByStatus는 논리 삭제된 항목을 찾지 못한다 검증한다. */
    @Test
    @DisplayName("findById와 findFirstByStatus는 논리 삭제된 항목을 찾지 못한다")
    void singleLookupsExcludeDeleted() {
        // given
        insert("삭제된 진행", "DOING", null, "Y");
        clearPersistenceContext();
        Long id = jdbc.queryForObject("SELECT id FROM task WHERE title = '삭제된 진행'", Long.class);

        // when & then
        assertThat(repository.findById(id)).isEmpty();
        assertThat(repository.findFirstByStatus(TaskStatus.DOING)).isEmpty();
    }

    /** 삭제되지 않은 DOING이 있으면 두 번째 DOING 삽입은 예외가 난다 검증한다. */
    @Test
    @DisplayName("삭제되지 않은 DOING이 있으면 두 번째 DOING 삽입은 예외가 난다")
    void secondDoingViolatesUniqueIndex() {
        // given
        repository.saveAndFlush(newTask("첫 진행", TaskStatus.DOING));

        // when & then
        assertThatThrownBy(() -> repository.saveAndFlush(newTask("두 번째 진행", TaskStatus.DOING)))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("uq_task_single_doing");
    }

    /** 삭제된 DOING은 unique index에서 제외되어 새 DOING을 넣을 수 있다 검증한다. */
    @Test
    @DisplayName("삭제된 DOING은 unique index에서 제외되어 새 DOING을 넣을 수 있다")
    void deletedDoingDoesNotBlockNewDoing() {
        // given
        insert("삭제된 진행", "DOING", null, "Y");
        clearPersistenceContext();

        // when
        Task saved = repository.saveAndFlush(newTask("새 진행", TaskStatus.DOING));

        // then
        assertThat(saved.getId()).isNotNull();
    }

    /** DONE인데 done_at이 없으면 제약 위반 예외가 난다 검증한다. */
    @Test
    @DisplayName("DONE인데 done_at이 없으면 제약 위반 예외가 난다")
    void doneWithoutDoneAtViolatesCheck() {
        // given
        Task task = newTask("완료인데 시각 없음", TaskStatus.DONE);

        // when & then
        assertThatThrownBy(() -> repository.saveAndFlush(task))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("chk_task_done_at");
    }

    /** DONE이 아닌데 done_at이 있으면 제약 위반 예외가 난다 검증한다. */
    @Test
    @DisplayName("DONE이 아닌데 done_at이 있으면 제약 위반 예외가 난다")
    void doneAtWithoutDoneViolatesCheck() {
        // when & then
        assertThatThrownBy(() -> insert("투두인데 시각 있음", "TODO", TODAY_START, "N"))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("chk_task_done_at");
    }

    /** 허용되지 않은 status 값은 제약 위반 예외가 난다 검증한다. */
    @Test
    @DisplayName("허용되지 않은 status 값은 제약 위반 예외가 난다")
    void invalidStatusViolatesCheck() {
        // when & then
        assertThatThrownBy(() -> insert("이상한 상태", "UNKNOWN", null, "N"))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("chk_task_status");
    }
}
