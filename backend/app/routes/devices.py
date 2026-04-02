"""
API маршруты для устройств
"""
import logging
from typing import List, Optional, Dict, Any
from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException, status, Query, Body, Request, Header
from fastapi.responses import JSONResponse, StreamingResponse

from ..database import EquipmentDatabase
from ..dependencies import get_database, require_admin, get_current_user
from ..auth import decode_token
from ..services import get_devices_statistics, invalidate_statistics_cache
from ..models import DeviceCreate, DeviceUpdate

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/devices", tags=["Устройства"])

@router.get("", response_model=List[dict])
async def list_devices(
    skip: int = Query(0, ge=0, description="Пропустить N записей"),
    limit: int = Query(20, ge=1, le=1000, description="Максимум записей"),
    sort_by: str = Query("warranty_until", description="Поле для сортировки"),
    sort_order: str = Query("desc", description="Порядок сортировки (asc/desc)")
):
    """
    Получить список устройств с пагинацией и сортировкой

    **Параметры:**
    - skip: количество записей для пропуска
    - limit: максимальное количество записей (1-1000)
    - sort_by: поле для сортировки (id, serial_number, device_type, model, price, purchase_date, warranty_until, status, operational_status)
    - sort_order: порядок сортировки (asc/desc)

    **Оптимизация:**
    - Пагинация на уровне БД
    - Сортировка с использованием индексов
    """
    db = get_database()
    devices = db.get_devices_paginated(skip, limit, sort_by, sort_order)
    return devices


@router.get("/count", response_model=dict)
async def get_devices_count():
    """
    Получить общее количество устройств

    **Возвращает:** {"count": N}
    """
    db = get_database()
    return {"count": db.get_devices_count()}


@router.get("/expiring-warranty", response_model=List[dict])
async def get_expiring_warranty_devices(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    days: int = Query(30, ge=1, le=365, description="Период в днях")
):
    """
    Получить устройства с истекающей или истекшей гарантией

    **Параметры:**
    - skip: количество записей для пропуска
    - limit: максимальное количество записей
    - days: период в днях (по умолчанию 30)

    **Оптимизация:**
    - Фильтрация на уровне SQL
    - Использует индекс warranty_until
    """
    db = get_database()
    devices = db.get_devices_with_expiring_warranty(days, skip, limit)
    return devices


@router.get("/expiring-warranty/count", response_model=dict)
async def get_expiring_warranty_count(days: int = Query(30, ge=1, le=365)):
    """
    Получить количество устройств с истекающей гарантией
    """
    db = get_database()
    return {"count": db.get_expiring_warranty_count(days)}


@router.get("/statistics", response_model=dict)
async def get_devices_statistics_endpoint():
    """
    Получить статистику по устройствам

    **Возвращает:**
    - total_devices: всего устройств
    - by_type: по типам
    - by_status: по статусам
    - operational_status: по операционным статусам
    - warranty_expires_soon: количество с истекающим сроком службы (30 дней)
    
    **Кэширование:** 5 минут
    """
    db = get_database()
    return get_devices_statistics(db)


@router.post("", response_model=dict, status_code=status.HTTP_201_CREATED)
async def create_device(
    request: Request,
    device: DeviceCreate,
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """
    Создать новое устройство
    
    **Требуется:** роль admin
    
    **Поля:**
    - serial_number: обязательное, уникальный серийный номер
    - device_type_id: ссылка на тип устройства
    - остальные поля опциональны
    """
    db = get_database()
    
    device_data = device.dict(exclude_none=True)
    device_id = db.add_device(device_data)
    
    if device_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ошибка при добавлении устройства"
        )
    
    result = db.get_device_by_id(device_id)
    
    # Аудит
    db.log_audit(
        action_type="CREATE",
        entity_type="device",
        entity_id=device_id,
        user_id=current_user['id'],
        username=current_user['username'],
        old_values=None,
        new_values=result,
        ip_address=request.client.host if request.client else None
    )
    
    invalidate_statistics_cache()

    return result


@router.post("/search", response_model=List[dict])
async def search_devices(
    filters: dict,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000)
):
    """
    Поиск устройств по критериям
    """
    db = get_database()
    
    # Логирование для отладки
    import json
    print(f"=== SEARCH DEBUG ===")
    print(f"Filters received: {filters}")
    print(f"Filters type: {type(filters)}")
    print(f"Filters keys: {list(filters.keys())}")
    logger.info(f"SEARCH: filters={json.dumps(filters, ensure_ascii=False)}, skip={skip}, limit={limit}")
    
    # Передаем skip и limit напрямую в db.search_devices
    devices = db.search_devices(skip=skip, limit=limit, **filters)
    
    print(f"Devices found: {len(devices)}")
    logger.info(f"SEARCH: found {len(devices)} devices")
    
    return devices


@router.delete("/all")
async def delete_all_devices(
    request: Request,
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """
    Удалить ВСЕ устройства

    **Требуется:** роль admin
    **Внимание:** Это действие необратимо!

    **Возвращает:**
    - message: сообщение с количеством удаленных устройств
    """
    db = get_database()

    # Получаем все устройства для аудита
    all_devices = db.get_all_devices()
    deleted_count = len(all_devices)

    # Удаляем все устройства
    for device in all_devices:
        db.delete_device(device['id'])
        # Аудит
        db.log_audit(
            action_type="DELETE",
            entity_type="device",
            entity_id=device['id'],
            user_id=current_user['id'],
            username=current_user['username'],
            old_values=device,
            new_values=None,
            ip_address=request.client.host if request.client else None
        )

    invalidate_statistics_cache()

    return {"message": f"Удалено {deleted_count} устройств", "deleted_count": deleted_count}


@router.put("/{device_id}", response_model=dict)
async def update_device(
    request: Request,
    device_id: int,
    device: DeviceUpdate,
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """
    Обновить устройство

    **Требуется:** роль admin
    """
    db = get_database()

    # Получаем текущее состояние для аудита
    old_device = db.get_device_by_id(device_id)
    if old_device is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Устройство с ID {device_id} не найдено"
        )

    device_data = {k: v for k, v in device.dict().items() if v is not None}
    success = db.update_device(device_id, device_data)

    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ошибка при обновлении устройства"
        )

    result = db.get_device_by_id(device_id)

    # Аудит
    db.log_audit(
        action_type="UPDATE",
        entity_type="device",
        entity_id=device_id,
        user_id=current_user['id'],
        username=current_user['username'],
        old_values=old_device,
        new_values=result,
        ip_address=request.client.host if request.client else None
    )

    invalidate_statistics_cache()

    return result


@router.delete("/{device_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_device(
    request: Request,
    device_id: int,
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """
    Удалить устройство
    
    **Требуется:** роль admin
    """
    db = get_database()
    
    device = db.get_device_by_id(device_id)
    if device is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Устройство с ID {device_id} не найдено"
        )
    
    success = db.delete_device(device_id)
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ошибка при удалении устройства"
        )
    
    # Аудит
    db.log_audit(
        action_type="DELETE",
        entity_type="device",
        entity_id=device_id,
        user_id=current_user['id'],
        username=current_user['username'],
        old_values=device,
        new_values=None,
        ip_address=request.client.host if request.client else None
    )
    
    invalidate_statistics_cache()


@router.get("/{device_id}", response_model=dict)
async def get_device(device_id: int):
    """
    Получить устройство по ID

    **Параметры:**
    - device_id: ID устройства
    """
    db = get_database()
    device = db.get_device_by_id(device_id)

    if device is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Устройство с ID {device_id} не найдено"
        )

    return device


@router.get("/{device_id}/history", response_model=List[dict])
async def get_device_history(device_id: int):
    """
    Получить историю изменений устройства
    """
    db = get_database()
    
    device = db.get_device_by_id(device_id)
    if device is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Устройство с ID {device_id} не найдено"
        )
    
    return db.get_history(device_id)


# ==================== QR-коды и бирки ====================

@router.get("/{device_id}/qrcode")
async def generate_qrcode(device_id: int):
    """
    Сгенерировать QR-код для устройства

    **Возвращает:** PNG изображение QR-кода
    """
    import qrcode
    
    db = get_database()
    device = db.get_device_by_id(device_id)
    
    if device is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Устройство с ID {device_id} не найдено"
        )
    
    # Создаём QR-код с информацией об устройстве
    qr_data = f"Device ID: {device_id}\nSN: {device['serial_number']}\nType: {device.get('device_type', 'N/A')}\nModel: {device.get('model', 'N/A')}"
    
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_L,
        box_size=10,
        border=4,
    )
    qr.add_data(qr_data)
    qr.make(fit=True)
    
    img = qr.make_image(fill_color="black", back_color="white")
    
    # Сохраняем в буфер
    buffer = BytesIO()
    img.save(buffer, format='PNG')
    buffer.seek(0)
    
    return StreamingResponse(
        buffer,
        media_type="image/png",
        headers={"Content-Disposition": f"attachment; filename=qrcode_{device['serial_number']}.png"}
    )


@router.get("/{device_id}/tag")
async def generate_tag(device_id: int):
    """
    Сгенерировать бирку для устройства (DOCX)

    **Возвращает:** DOCX файл с биркой
    """
    from docx import Document
    from docx.shared import Cm, Pt
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.oxml.ns import qn

    db = get_database()
    device = db.get_device_by_id(device_id)

    if device is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Устройство с ID {device_id} не найдено"
        )

    # Создаём документ Word
    doc = Document()

    # Заголовок
    heading = doc.add_heading('БИРКА ОБОРУДОВАНИЯ', level=1)
    heading.alignment = WD_ALIGN_PARAGRAPH.CENTER

    # Таблица с информацией
    table = doc.add_table(rows=1, cols=2)
    table.style = 'Table Grid'

    # Данные для бирки
    data = [
        ("Серийный номер:", device.get('serial_number', 'N/A')),
        ("Инвентарный номер:", device.get('inventory_number', 'N/A')),
        ("Тип:", device.get('device_type', 'N/A')),
        ("Модель:", device.get('model', 'N/A')),
        ("Производитель:", device.get('manufacturer', 'N/A')),
        ("Статус:", device.get('status', 'N/A')),
        ("Исправность:", device.get('operational_status', 'N/A')),
        ("Кабинет:", device.get('room_number', 'N/A')),
        ("Пользователь:", device.get('current_user', 'N/A')),
    ]

    # Заполняем таблицу
    for label, value in data:
        row = table.add_row()
        row.cells[0].text = label
        row.cells[1].text = value
        # Форматирование первой колонки
        for paragraph in row.cells[0].paragraphs:
            paragraph.runs[0].bold = True
            paragraph.runs[0].font.size = Pt(10)
        # Форматирование второй колонки
        for paragraph in row.cells[1].paragraphs:
            paragraph.runs[0].font.size = Pt(10)

    # Устанавливаем ширину колонок
    table.columns[0].width = Cm(5)
    table.columns[1].width = Cm(10)

    # Сохраняем в буфер
    buffer = BytesIO()
    doc.save(buffer)
    buffer.seek(0)

    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f"attachment; filename=tag_{device['serial_number']}.docx"}
    )
