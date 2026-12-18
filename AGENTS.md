# FoodWise AI — Development Instructions

## Project context

Read PROJECT_REQUIREMENTS.md before implementing any major feature.

This is a professional AI-powered FoodTech application being developed by a student team for a hackathon.

## Technology stack

- Frontend: React, Vite, Tailwind CSS.
- Backend: Java, Spring Boot, Maven.
- AI services: Python, FastAPI.
- Database: MySQL.
- Text recognition: Tesseract, through the Windows OCR worker.
- Barcodes: ZXing, with product data from Open Food Facts.
- Accessibility: assisted mode and multilingual voice assistance, using the browser's Web Speech API.

## Development rules

- Follow the architecture defined in PROJECT_REQUIREMENTS.md.
- Implement the project phase by phase.
- Do not attempt to build the entire project in one task.
- Explain major technical decisions before implementation.
- Use modular, reusable and understandable code.
- Avoid unnecessary frameworks and dependencies.
- Do not delete or overwrite working functionality without justification.
- Ask for approval before making major architectural changes.
- Never hardcode passwords, API keys or database credentials.
- Use environment variables and provide .env.example.
- Do not fabricate scientific evidence, ML accuracy or food safety predictions.
- Clearly distinguish temporary mock data from actual results.
- Maintain English, Telugu and Hindi support throughout the application.
- Test every completed module before proceeding.
- Maintain README.md and docs/DEVELOPMENT_PROGRESS.md.
- Document installation commands, dependencies and execution instructions.
- Keep the application suitable for student-level understanding while maintaining professional software quality.

## Workflow

For every development task:

1. Inspect the existing project.
2. Explain the implementation plan.
3. Identify the files that need to be created or modified.
4. Implement the approved task.
5. Run appropriate tests.
6. Report errors and unresolved dependencies.
7. Summarize the changes.
8. Update development progress.

Do not proceed to the next major phase until the current phase has been reviewed.

## Development environment and build constraints

- Use Python 3.12 and the project-specific .venv environment.
- Use the existing Java JDK 17 installation.
- Select a Spring Boot version compatible with Java 17.
- Use Maven Wrapper exclusively for backend builds and tests.
- Do not require or install Apache Maven globally.
- Include mvnw, mvnw.cmd and .mvn/wrapper/ in the backend repository.
- Use .\mvnw.cmd commands on Windows.
- Reuse the existing MySQL Server 8.0 installation.
- Verify dependency compatibility before installation.
- Do not modify system security settings.
- Request approval before installing dependencies or pushing changes to GitHub.