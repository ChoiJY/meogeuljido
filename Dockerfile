FROM node:22-alpine AS web
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY src src
COPY build.cjs .
RUN npm run build
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY server/pom.xml .
COPY server/src src
COPY --from=web /app/public src/main/resources/static
RUN mvn -B -q package -DskipTests
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/server-*.jar app.jar
USER 10001
ENTRYPOINT ["java","-jar","app.jar"]
