"""
Configuration settings for the backend application
Loads settings from environment variables with defaults for development
"""
import os
from pathlib import Path
from dotenv import load_dotenv

# Загружаем переменные окружения из .env файла
load_dotenv()

# Base directories
BASE_DIR = Path(__file__).resolve().parent
BACKEND_DIR = BASE_DIR
PROJECT_DIR = BACKEND_DIR.parent

# FastAPI Settings
FASTAPI_ENV = os.getenv('FASTAPI_ENV', 'development')
DEBUG = os.getenv('DEBUG', 'True').lower() in ('true', '1', 'yes')
IS_PRODUCTION = FASTAPI_ENV == 'production'

# Server Settings
HOST = os.getenv('HOST', '0.0.0.0')
PORT = int(os.getenv('PORT', '8089'))

# Database Settings
DATABASE_URL = os.getenv('DATABASE_URL', 'sqlite:///equipment_inventory.db')
DATABASE_PATH = os.getenv('EQUIPMENT_DB_PATH', './equipment_inventory.db')

# JWT Settings
SECRET_KEY = os.getenv('SECRET_KEY', 'your-secret-key-change-in-production')
ALGORITHM = os.getenv('ALGORITHM', 'HS256')
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv('ACCESS_TOKEN_EXPIRE_MINUTES', '30'))

# CORS Settings
CORS_ORIGINS = os.getenv('CORS_ORIGINS', '*').split(',')

# Admin Credentials
ADMIN_USERNAME = os.getenv('ADMIN_USERNAME', 'admin')
ADMIN_PASSWORD = os.getenv('ADMIN_PASSWORD', 'admin123')

# Export settings
MAX_FILE_SIZE = int(os.getenv('MAX_FILE_SIZE', '10485760'))  # 10MB default
ALLOWED_EXTENSIONS = set(os.getenv('ALLOWED_EXTENSIONS', 'csv,json,xlsx').split(','))
