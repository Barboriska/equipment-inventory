"""
Equipment Inventory API - главное приложение

Система управления инвентарем оборудования
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address

from config import (
    CORS_ORIGINS, IS_PRODUCTION, BASE_DIR,
    SECRET_KEY, ADMIN_PASSWORD
)
from .dependencies import init_database, close_database, get_database
from .auth import get_password_hash
from .routes import auth_router, devices_router, kits_router, export_router, device_types_router
from .services import get_devices_statistics, invalidate_statistics_cache

# Настройка логирования
logging.basicConfig(
    level=logging.INFO if not IS_PRODUCTION else logging.WARNING,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


# Rate limiter
limiter = Limiter(key_func=get_remote_address)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Lifespan контекст для инициализации и закрытия приложения
    
    Инициализирует:
    - Базу данных
    - Администратора по умолчанию
    
    Закрывает:
    - Соединение с БД
    """
    # Startup
    logger.info("Initializing application...")
    
    # Инициализация БД
    db = init_database()
    logger.info("Database initialized")
    
    # Создание администратора по умолчанию
    try:
        existing_admin = db.get_user_by_username('admin')
        hashed_password = get_password_hash(ADMIN_PASSWORD)
        
        if existing_admin:
            # Обновляем пароль если изменился
            db.cursor.execute(
                'UPDATE users SET password = ? WHERE username = ?',
                (hashed_password, 'admin')
            )
            db.conn.commit()
            logger.info("Admin user password updated")
        else:
            # Создаем нового администратора
            db.cursor.execute(
                'INSERT INTO users (username, password, email, role) VALUES (?, ?, ?, ?)',
                ('admin', hashed_password, 'admin@example.com', 'admin')
            )
            db.conn.commit()
            logger.info("Admin user created")
    except Exception as e:
        logger.error(f"Error initializing admin user: {e}")
    
    logger.info("Application startup complete")
    
    yield
    
    # Shutdown
    logger.info("Shutting down application...")
    close_database()
    logger.info("Application shutdown complete")


# Создание приложения
app = FastAPI(
    title="Equipment Inventory API",
    description="API для управления инвентарем оборудования",
    version="2.0.0",
    lifespan=lifespan
)

# Добавляем rate limiter
app.state.limiter = limiter
app.add_exception_handler(429, _rate_limit_exceeded_handler)


# CORS middleware
if isinstance(CORS_ORIGINS, list):
    cors_origins = CORS_ORIGINS
elif CORS_ORIGINS == "*":
    cors_origins = ["*"]
else:
    cors_origins = [origin.strip() for origin in CORS_ORIGINS.split(",")]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Middleware для логирования запросов (только в development)
if not IS_PRODUCTION:
    @app.middleware("http")
    async def log_requests(request: Request, call_next):
        """Логирование всех запросов"""
        logger.info(f"{request.method} {request.url.path}")
        response = await call_next(request)
        logger.info(f"{request.method} {request.url.path} - {response.status_code}")
        return response
else:
    # В production логируем только ошибки и важные события
    @app.middleware("http")
    async def log_requests(request: Request, call_next):
        """Минимальное логирование в production"""
        response = await call_next(request)
        # Логируем только ошибки (5xx)
        if response.status_code >= 500:
            logger.warning(f"{request.method} {request.url.path} - {response.status_code}")
        return response


# Middleware для управления соединениями БД (ОТКЛЮЧЕН для производительности)
# @app.middleware("http")
# async def manage_db_connections(request: Request, call_next):
#     """Управление соединениями с БД для каждого запроса"""
#     try:
#         response = await call_next(request)
#         return response
#     finally:
#         # Очищаем соединения после каждого запроса
#         db = get_database()
#         if db and hasattr(db, 'conn') and db.conn:
#             db.conn.commit()


# Global Exception Handler
@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    """Глобальный обработчик ошибок для неожиданных ошибок"""
    logger.error(
        f"Unexpected error in {request.method} {request.url.path}: {exc}",
        exc_info=True
    )
    
    # В production не раскрываем детали ошибок
    detail = str(exc) if not IS_PRODUCTION else "Internal Server Error"
    
    return JSONResponse(
        status_code=500,
        content={
            "detail": detail,
            "status_code": 500,
            "type": "error"
        }
    )


# Глобальный эндпоинт статистики
@app.get("/api/statistics")
async def get_statistics():
    """
    Получить объединённую статистику по устройствам

    **Возвращает:**
    - total: всего устройств
    - by_type: по типам
    - by_status: по статусам
    - by_operational_status: по операционным статусам
    - warranty_expires_soon: количество с истекающим сроком службы (30 дней)

    **Кэширование:** 5 минут
    """
    db = get_database()
    return get_devices_statistics(db)


# Монтирование статических файлов фронтенда
frontend_dist_path = BASE_DIR / "frontend" / "dist"
logger.info(f"Frontend dist path: {frontend_dist_path}")
logger.info(f"Frontend dist exists: {frontend_dist_path.exists()}")

if frontend_dist_path.exists():
    app.mount("/assets", StaticFiles(directory=frontend_dist_path / "assets"), name="assets")
    logger.info("Frontend assets mounted")


# Health endpoint с rate limiting
@app.get("/api/health")
@limiter.limit("10/second")
async def health_check(request: Request):
    """
    Проверка здоровья API

    **Rate limit:** 10 запросов в секунду
    """
    from datetime import datetime
    return {
        "status": "ok",
        "timestamp": datetime.now().isoformat(),
        "version": "2.0.0"
    }


# Root endpoint - обслуживает фронтенд
@app.get("/")
async def root():
    """Корневой эндпоинт - отдаёт фронтенд приложение"""
    from pathlib import Path
    frontend_dist_path = Path("/app/frontend/dist")
    logger.info(f"Root endpoint: frontend_dist_path={frontend_dist_path}, exists={frontend_dist_path.exists()}")
    
    if frontend_dist_path.exists():
        index_path = frontend_dist_path / "index.html"
        if index_path.exists():
            logger.info(f"Serving index.html: {index_path}")
            return FileResponse(index_path)
    logger.warning("Frontend dist not found, returning JSON")
    return {
        "message": "Equipment Inventory API",
        "docs": "/docs",
        "health": "/api/health"
    }


# Подключение маршрутов API (должны быть ДО catch-all роута)
app.include_router(auth_router)
app.include_router(devices_router)
app.include_router(kits_router)
app.include_router(export_router)
app.include_router(device_types_router)


# Catch-all route для SPA роутинга (должен быть ПОСЛЕДНИМ)
@app.get("/{full_path:path}")
async def serve_frontend(full_path: str):
    """Обслуживание фронтенд приложения для SPA роутинга"""
    from pathlib import Path
    
    # Не обрабатываем API пути
    if full_path.startswith("api/") or full_path.startswith("docs") or full_path.startswith("redoc"):
        return {"detail": "Not found"}

    frontend_dist_path = Path("/app/frontend/dist")
    
    if frontend_dist_path.exists():
        # Пробуем найти файл
        file_path = frontend_dist_path / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(file_path)

        # Иначе возвращаем index.html для SPA
        index_path = frontend_dist_path / "index.html"
        if index_path.exists():
            return FileResponse(index_path)

    return {"detail": "Not found"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=not IS_PRODUCTION
    )
