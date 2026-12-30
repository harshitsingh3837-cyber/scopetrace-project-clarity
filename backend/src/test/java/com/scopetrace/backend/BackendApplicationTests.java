package com.scopetrace.backend;

import static org.mockito.Mockito.mockStatic;

import org.junit.jupiter.api.Test;
import org.mockito.MockedStatic;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class BackendApplicationTests {

	@Test
	void contextLoads() {
	}

	@Test
	void mainDelegatesArgumentsToSpringApplication() {
		String[] args = {"--server.port=0"};

		try (MockedStatic<SpringApplication> springApplication = mockStatic(SpringApplication.class)) {
			BackendApplication.main(args);

			springApplication.verify(() -> SpringApplication.run(BackendApplication.class, args));
		}
	}

}
