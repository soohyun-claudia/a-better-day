package com.abetterday.support;

import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.jdbc.core.JdbcTemplate;
import static org.assertj.core.api.Assertions.assertThat;

/** 테스트 전용 격리 PostgreSQL 컨테이너를 JVM당 한 번만 띄우고 데이터소스를 그쪽으로 돌리는 기반 클래스. */
public abstract class PostgresContainerSupport {

    /** 개발 DB와 같은 메이저 버전(docker-compose.yml)의 일회용 컨테이너. 종료는 Testcontainers가 정리한다. */
    private static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17")
            .withReuse(false);

    static {
        POSTGRES.start();
        if (POSTGRES.getMappedPort(5432) == 5433) {
            throw new IllegalStateException("격리 테스트에 개발 DB 포트를 사용할 수 없습니다.");
        }
    }

    /** 데이터소스 접속 정보를 컨테이너 값으로 덮어써 개발 DB(5433)에 붙을 수 없게 한다. */
    @DynamicPropertySource
    static void registerDataSource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    /** 설정 소스와 실제 DB를 확인하되 접속 값은 검증 출력에 노출하지 않는다. */
    @BeforeEach
    void verifyIsolation(@Autowired ConfigurableEnvironment environment, @Autowired JdbcTemplate jdbc) {
        assertThat(POSTGRES.isRunning()).isTrue();
        assertThat(POSTGRES.getJdbcUrl().equals(environment.getProperty("spring.datasource.url"))).isTrue();
        assertThat(POSTGRES.getJdbcUrl().equals(environment.getProperty("spring.flyway.url"))).isTrue();
        for (var source : environment.getPropertySources()) {
            assertThat(source.getName().contains(".env")).isFalse();
            assertThat(source.getName().contains("application.yml")).isFalse();
        }
        assertThat(jdbc.queryForObject("SELECT current_database()", String.class)
                .equals(POSTGRES.getDatabaseName())).isTrue();
    }
}
