FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY backend /app/backend
COPY ai_engine /app/ai_engine

ENV PYTHONPATH=/app/backend:/app \
    HF_HOME=/tmp/huggingface \
    DOCUMENT_STORAGE_DIR=/tmp/expertdesk/documents

RUN mkdir -p /tmp/huggingface /tmp/expertdesk/documents && chmod -R 777 /tmp/huggingface /tmp/expertdesk

EXPOSE 7860
CMD ["sh", "-c", "cd /app/backend && alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-7860}"]
