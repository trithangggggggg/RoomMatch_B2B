# syntax=docker/dockerfile:1
# =============================================================================
#  Dockerfile Backend - Multi-stage build (Spring Boot 4 / Java 21 / Gradle 9)
# =============================================================================

# ---------- Stage 1: build - biên dịch & đóng gói bằng Gradle Wrapper + JDK 21 ----------
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /workspace

# Copy Gradle wrapper và manifest trước để tận dụng Docker layer cache
COPY gradlew settings.gradle build.gradle ./
COPY gradle ./gradle
RUN chmod +x gradlew && ./gradlew dependencies --no-daemon -q || true

# Copy mã nguồn và đóng gói file JAR (unit test chạy riêng ở CI)
COPY src ./src
RUN ./gradlew bootJar -x test --no-daemon -q

# ---------- Stage 2: runtime - chỉ chứa JRE 21 + file JAR ----------
FROM eclipse-temurin:21-jre-alpine AS runtime

ARG APP_VERSION=dev
ENV APP_VERSION=${APP_VERSION} \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"

WORKDIR /app

# Cài tzdata & chạy bằng user không phải root (spring)
RUN apk add --no-cache tzdata \
    && addgroup -S spring && adduser -S spring -G spring \
    && mkdir -p /app/logs \
    && chown -R spring:spring /app

COPY --from=build --chown=spring:spring /workspace/build/libs/app.jar /app/app.jar
USER spring

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
