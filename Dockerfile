# Multi-stage docker build для Equipment Inventory API
# Stage 1: Построить frontend
FROM node:20-alpine AS frontend-builder

WORKDIR /app/frontend

# Копируем package файлы
COPY frontend/package*.json ./

# Устанавливаем зависимости (включая dev)
RUN npm ci

# Копируем исходный код frontend
COPY frontend/src ./src
COPY frontend/index.html ./
COPY frontend/vite.config.js ./
COPY frontend/tailwind.config.js ./
COPY frontend/postcss.config.js ./

# Собираем production build
RUN npm run build

# Stage 2: Финальный образ с Python backend + собранный frontend
FROM python:3.11-slim

WORKDIR /app

# Установка системных зависимостей
RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice \
    && rm -rf /var/lib/apt/lists/*

# Копируем requirements и устанавливаем Python зависимости
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && \
    pip install --no-cache-dir uvicorn

# Копируем backend код
COPY backend ./backend

# Копируем собранный frontend из первого stage
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

# Создаем директорию для БД (volume)
RUN mkdir -p /app/data

# Сохраняем путь для database файла
ENV EQUIPMENT_DB_PATH=/app/data/equipment_inventory.db

# Переменные окружения production
ENV PYTHONUNBUFFERED=1
ENV FASTAPI_ENV=production
ENV DATABASE_URL=sqlite:////app/data/equipment_inventory.db
ENV PYTHONPATH=/app/backend

# Expose порт
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD python -c "import requests; requests.get('http://localhost:8000/api/health', timeout=5)" || exit 1

# Запуск приложения через uvicorn
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
