# The private analysis service for online use. Label photo reading needs Windows, so it is off here.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

COPY requirements.txt requirements-preprocess.txt constraints-win-py312.txt ./
RUN pip install --no-cache-dir --only-binary=:all: -r requirements.txt -r requirements-preprocess.txt

COPY . .
RUN useradd --system foodwise
USER foodwise

# Render gives the port in PORT.
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
