"""
Конфигурация приложения
"""
import os
import secrets
import re
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

# Базовая директория (корень проекта)
BASE_DIR = Path(__file__).parent.parent.parent

# Database - используем EQUIPMENT_DB_PATH из env или путь относительно BASE_DIR
DATABASE_PATH = os.getenv("EQUIPMENT_DB_PATH") or str(BASE_DIR / "equipment_inventory.db")
DATABASE_URL = os.getenv("DATABASE_URL") or f"sqlite:///{DATABASE_PATH}"

# Security - генерируем случайный ключ если не задан
SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY or SECRET_KEY == "your-secret-key-change-in-production":
    # Генерируем новый случайный ключ и сохраняем в .env если файл существует
    SECRET_KEY = secrets.token_urlsafe(32)
    env_file = BASE_DIR / ".env"
    if env_file.exists():
        try:
            with open(env_file, "a", encoding="utf-8") as f:
                f.write(f"\nSECRET_KEY={SECRET_KEY}\n")
        except Exception:
            pass  # Не удалось сохранить, используем в памяти

ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30"))

# Admin credentials - требуем сложный пароль
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD")
if not ADMIN_PASSWORD or ADMIN_PASSWORD == "admin123":
    # Генерируем случайный пароль если не задан или используется дефолтный
    ADMIN_PASSWORD = secrets.token_urlsafe(16)
    env_file = BASE_DIR / ".env"
    if env_file.exists():
        try:
            with open(env_file, "r+", encoding="utf-8") as f:
                content = f.read()
                if "ADMIN_PASSWORD=" not in content:
                    f.write(f"\nADMIN_PASSWORD={ADMIN_PASSWORD}\n")
        except Exception:
            pass

def validate_password(password: str) -> tuple[bool, str]:
    """
    Проверка сложности пароля
    
    Требования:
    - Минимум 8 символов
    - Хотя бы одна заглавная буква
    - Хотя бы одна цифра
    - Хотя бы один специальный символ
    """
    if len(password) < 8:
        return False, "Пароль должен содержать минимум 8 символов"
    if not re.search(r"[A-Z]", password):
        return False, "Пароль должен содержать хотя бы одну заглавную букву"
    if not re.search(r"\d", password):
        return False, "Пароль должен содержать хотя бы одну цифру"
    if not re.search(r"[!@#$%^&*(),.?\":{}|<>]", password):
        return False, "Пароль должен содержать хотя бы один специальный символ"
    return True, "Пароль соответствует требованиям"

# CORS
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "*")

# Server
HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "8000"))

# File upload limits
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {".csv", ".json"}

# Logging
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO")

# Production mode
FASTAPI_ENV = os.getenv("FASTAPI_ENV", "development")
IS_PRODUCTION = FASTAPI_ENV == "production"

# Security settings
SESSION_COOKIE_NAME = "access_token"
COOKIE_SECURE = IS_PRODUCTION
COOKIE_HTTPONLY = True
COOKIE_SAMESITE = "lax"
