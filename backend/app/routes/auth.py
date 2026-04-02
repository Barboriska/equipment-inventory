"""
API маршруты для аутентификации
"""
import logging
from datetime import timedelta
from typing import Optional

from fastapi import APIRouter, HTTPException, status, Request, Depends
from fastapi.responses import JSONResponse

from ..auth import verify_password, get_password_hash, create_access_token, decode_token
from ..database import EquipmentDatabase
from ..dependencies import get_database, require_admin
from ..config import ACCESS_TOKEN_EXPIRE_MINUTES, ADMIN_PASSWORD
from ..models import LoginRequest, TokenResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["Аутентификация"])


@router.post("/login", response_model=TokenResponse)
async def login(request: Request, login_data: LoginRequest):
    """
    Аутентификация пользователя
    
    **Возвращает:**
    - access_token: JWT токен для авторизации
    - token_type: Тип токена (bearer)
    - user: Информация о пользователе
    """
    db = get_database()
    
    # Проверка учетных данных
    user = db.get_user_by_username(login_data.username)
    
    if not user or not verify_password(login_data.password, user['password']):
        logger.warning(f"Failed login attempt for user: {login_data.username}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверное имя пользователя или пароль",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Создание токена
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user['username'], "role": user['role']},
        expires_delta=access_token_expires
    )
    
    # Обновление времени последнего входа
    db.update_user_login(user['id'])
    
    # Аудит входа
    db.log_audit(
        action_type="LOGIN",
        entity_type="user",
        entity_id=user['id'],
        user_id=user['id'],
        username=user['username'],
        old_values=None,
        new_values={"status": "success"},
        ip_address=request.client.host if request.client else None
    )
    
    logger.info(f"User {login_data.username} logged in successfully")
    
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user={
            "id": user['id'],
            "username": user['username'],
            "email": user['email'],
            "role": user['role']
        }
    )


@router.post("/register")
async def register(
    request: Request,
    login_data: LoginRequest,
    email: Optional[str] = None,
    current_user: dict = Depends(require_admin)
):
    """
    Регистрация нового пользователя

    **Требуется:** роль admin
    """
    db = get_database()
    
    # Проверка существования пользователя
    existing_user = db.get_user_by_username(login_data.username)
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Пользователь с таким именем уже существует"
        )
    
    # Хеширование пароля и создание пользователя
    hashed_password = get_password_hash(login_data.password)
    success = db.create_user(login_data.username, hashed_password, email, role='user')
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ошибка при регистрации пользователя"
        )
    
    # Аудит
    new_user = db.get_user_by_username(login_data.username)
    db.log_audit(
        action_type="CREATE",
        entity_type="user",
        entity_id=new_user['id'] if new_user else None,
        user_id=new_user['id'] if new_user else None,
        username=login_data.username,
        old_values=None,
        new_values={"username": login_data.username, "email": email},
        ip_address=request.client.host if request.client else None
    )
    
    logger.info(f"User {login_data.username} registered successfully")
    
    return {"message": "Пользователь успешно зарегистрирован", "username": login_data.username}


@router.get("/me")
async def get_current_user_info(authorization: Optional[str] = None):
    """
    Получение информации о текущем пользователе
    
    **Требуется:** Bearer токен
    """
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Отсутствует токен авторизации"
        )
    
    # Извлечение токена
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
    
    # Декодирование токена
    token_data = decode_token(token)
    if not token_data:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Невалидный или истекший токен"
        )
    
    db = get_database()
    user = db.get_user_by_username(token_data['username'])
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Пользователь не найден"
        )
    
    return {
        "id": user['id'],
        "username": user['username'],
        "email": user['email'],
        "role": user['role'],
        "is_active": bool(user['is_active'])
    }
