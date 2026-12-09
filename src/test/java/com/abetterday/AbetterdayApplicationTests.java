package com.abetterday;

import com.abetterday.support.PostgresContainerSupport;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

/** 격리 PostgreSQL 컨테이너에서 전체 컨텍스트(Flyway V1, JPA validate 포함)가 뜨는지 확인한다. */
@SpringBootTest(properties = "spring.config.location=classpath:t21-isolated.properties")
class AbetterdayApplicationTests extends PostgresContainerSupport {

    /** 컨텍스트 로딩에 성공하면 통과한다. */
    @Test
    @DisplayName("컨테이너 DB로 애플리케이션 컨텍스트가 뜬다")
    void contextLoads() {
    }
}
