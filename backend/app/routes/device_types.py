"""
API маршруты для типов устройств
"""
import logging
from typing import List, Dict, Any, Optional

from fastapi import APIRouter, Depends, HTTPException, status, Header, Request

from ..database import EquipmentDatabase
from ..dependencies import get_database, require_admin

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/device-types", tags=["Типы устройств"])


@router.get("", response_model=List[dict])
async def list_device_types():
    """
    Получить список всех типов устройств
    """
    db = get_database()
    return db.get_device_types()


@router.post("", response_model=dict, status_code=status.HTTP_201_CREATED)
async def create_device_type(
    request: Request,
    device_type: dict,
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """
    Создать новый тип устройства

    **Требуется:** роль admin

    **Поля:**
    - type_name: название типа (обязательное)
    - description: описание (опционально)
    """
    db = get_database()

    type_name = device_type.get("type_name")
    description = device_type.get("description", "")

    if not type_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="type_name является обязательным полем"
        )

    type_id = db.add_device_type(type_name, description)

    if type_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ошибка при создании типа устройства"
        )

    result = db.get_device_type_by_id(type_id)

    # Аудит
    db.log_audit(
        action_type="CREATE",
        entity_type="device_type",
        entity_id=type_id,
        user_id=current_user['id'],
        username=current_user['username'],
        old_values=None,
        new_values=result,
        ip_address=request.client.host if request.client else None
    )

    return result


@router.put("/{type_id}", response_model=dict)
async def update_device_type(
    request: Request,
    type_id: int,
    device_type: dict,
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """
    Обновить тип устройства

    **Требуется:** роль admin
    """
    db = get_database()

    # Получаем текущее состояние для аудита
    old_type = db.get_device_type_by_id(type_id)
    if old_type is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Тип устройства с ID {type_id} не найден"
        )

    type_name = device_type.get("type_name")
    description = device_type.get("description")

    if type_name:
        success = db.update_device_type(type_id, type_name, description)
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="type_name является обязательным полем"
        )

    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ошибка при обновлении типа устройства"
        )

    result = db.get_device_type_by_id(type_id)

    # Аудит
    db.log_audit(
        action_type="UPDATE",
        entity_type="device_type",
        entity_id=type_id,
        user_id=current_user['id'],
        username=current_user['username'],
        old_values=old_type,
        new_values=result,
        ip_address=request.client.host if request.client else None
    )

    return result
