"""
Dependency injection для приложения
"""
from contextlib import asynccontextmanager
from typing import AsyncGenerator, Optional
from fastapi import Header, HTTPException, status
import logging

from .database import EquipmentDatabase
from .config import DATABASE_PATH
from .auth import decode_token

logger = logging.getLogger(__name__)

# Глобальный экземпляр БД для lifespan context
_db_instance: Optional[EquipmentDatabase] = None


def get_database() -> EquipmentDatabase:
    """
    Получение экземпляра базы данных
    
    Returns:
        Экземпляр EquipmentDatabase
    """
    global _db_instance
    if _db_instance is None:
        _db_instance = EquipmentDatabase(DATABASE_PATH)
        logger.info("Database connection initialized")
    return _db_instance


@asynccontextmanager
async def get_db_session() -> AsyncGenerator[EquipmentDatabase, None]:
    """
    Контекстный менеджер для сессии БД
    
    Yields:
        EquipmentDatabase: Экземпляр базы данных
    """
    db = EquipmentDatabase(DATABASE_PATH)
    try:
        yield db
    finally:
        db.close()


def init_database() -> EquipmentDatabase:
    """
    Инициализация базы данных при старте приложения
    
    Returns:
        EquipmentDatabase: Инициализированный экземпляр
    """
    global _db_instance
    _db_instance = EquipmentDatabase(DATABASE_PATH)
    logger.info(f"Database initialized at {DATABASE_PATH}")
    return _db_instance


def close_database():
    """Закрытие соединения с базой данных"""
    global _db_instance
    if _db_instance:
        _db_instance.close()
        _db_instance = None
        logger.info("Database connection closed")


# ===== Authentication Dependencies =====

async def get_current_user(authorization: Optional[str] = Header(None)) -> Optional[dict]:
    """
    Получение текущего пользователя из токена
    
    Args:
        authorization: Заголовок Authorization с токеном
        
    Returns:
        Данные пользователя или None
    """
    if not authorization:
        return None
    
    try:
        parts = authorization.split()
        if len(parts) != 2 or parts[0].lower() != "bearer":
            return None
        token = parts[1]
    except (ValueError, IndexError):
        return None
    
    token_data = decode_token(token)
    if not token_data:
        return None
    
    db = get_database()
    return db.get_user_by_username(token_data['username'])


async def require_admin(authorization: Optional[str] = Header(None)) -> dict:
    """
    Проверка прав администратора
    
    Args:
        authorization: Заголовок Authorization с токеном
        
    Returns:
        Данные пользователя если это администратор
        
    Raises:
        HTTPException: Если нет токена, токен невалиден или недостаточно прав
    """
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Отсутствует токен авторизации"
        )
    
    try:
        parts = authorization.split()
        if len(parts) != 2 or parts[0].lower() != "bearer":
            raise ValueError()
        token = parts[1]
    except (ValueError, IndexError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный формат токена"
        )
    
    token_data = decode_token(token)
    if not token_data:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Невалидный токен"
        )
    
    db = get_database()
    user = db.get_user_by_username(token_data['username'])
    
    if not user or user.get('role') != 'admin':
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Доступ запрещен"
        )
    
    return user
