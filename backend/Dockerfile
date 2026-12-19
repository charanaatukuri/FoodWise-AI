FROM eclipse-temurin:17-jdk AS build
# The Maven Wrapper checks the hash of the .zip file, and uses another file when unzip is missing.
RUN apt-get update && apt-get install -y --no-install-recommends curl unzip && rm -rf /var/lib/apt/lists/*
WORKDIR /build
COPY .mvn .mvn
COPY mvnw pom.xml ./
COPY src src
# The tests run in GitHub Actions.
RUN sh ./mvnw -B -ntp package -DskipTests && cp target/foodwise-api-*.jar app.jar

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /build/app.jar app.jar
RUN useradd --system foodwise
USER foodwise

# Settings for a small server with 512 MB.
ENV SERVER_ADDRESS=0.0.0.0 JAVA_TOOL_OPTIONS="-XX:+UseSerialGC -XX:MaxRAMPercentage=55 -XX:TieredStopAtLevel=1"
# Render gives the port in PORT.
CMD ["sh", "-c", "exec java -jar app.jar --server.port=${PORT:-8080}"]
