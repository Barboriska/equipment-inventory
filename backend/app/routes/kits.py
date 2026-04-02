"""
API маршруты для комплектов
"""
import logging
from typing import List, Optional, Dict, Any
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status, Query, Header, Request, Body
from pydantic import BaseModel

from ..database import EquipmentDatabase
from ..dependencies import get_database, require_admin, get_current_user
from ..auth import decode_token
from ..models import KitCreate, KitUpdate
from ..services import invalidate_kits_statistics_cache, kits_statistics_cache

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/kits", tags=["Комплекты"])


@router.get("", response_model=List[dict])
async def list_kits(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=10000)
):
    """Получить список всех комплектов"""
    db = get_database()
    kits = db.get_all_kits()
    return kits[skip:skip + limit]


@router.post("/search", response_model=List[dict])
async def search_kits(
    filters: dict,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=10000)
):
    """
    Поиск комплектов по критериям

    **Параметры поиска:**
    - name: название комплекта
    - description: описание
    """
    db = get_database()
    kits = db.get_all_kits()
    
    # Фильтрация
    name_filter = filters.get('name', '').lower()
    desc_filter = filters.get('description', '').lower()
    
    filtered_kits = []
    for kit in kits:
        match = True
        
        if name_filter and name_filter not in kit.get('name', '').lower():
            match = False
        
        if desc_filter and desc_filter not in kit.get('description', '').lower():
            match = False
        
        if match:
            filtered_kits.append(kit)
    
    return filtered_kits[skip:skip + limit]


@router.get("/statistics", response_model=dict)
async def get_kits_statistics():
    """Получить статистику по комплектам"""
    # Проверяем кэш
    cached = kits_statistics_cache.get("kits_statistics")
    if cached is not None:
        return cached

    db = get_database()
    result = db.get_kits_statistics()

    # Сохраняем в кэш
    kits_statistics_cache.set("kits_statistics", result)

    return result


@router.get("/maintenance/overdue", response_model=dict)
async def get_overdue_maintenance():
    """Получить комплекты с просроченным ТО"""
    db = get_database()
    overdue = db.get_overdue_maintenance()
    return {"count": len(overdue), "kits": overdue}


# ==================== Документы комплектов ====================
# Эти роуты должны быть ДО роутов с {kit_id}

@router.get("/kit-documents", response_model=List[dict])
async def list_kit_documents():
    """Получение списка всех документов"""
    db = get_database()
    return db.get_kit_documents()


@router.post("/kit-documents", response_model=dict, status_code=status.HTTP_201_CREATED)
async def create_kit_document(
    request: Request,
    document_data: dict = Body(...),
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """Создание нового документа (требуется admin)"""
    db = get_database()

    name = document_data.get('name')
    description = document_data.get('description', '')

    if not name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="name является обязательным полем"
        )

    document_id = db.add_kit_document(name, description)

    if document_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ошибка при создании документа (возможно документ с таким именем уже существует)"
        )

    result = {'id': document_id, 'name': name, 'description': description}

    # Аудит
    db.log_audit(
        action_type="CREATE",
        entity_type="kit_document",
        entity_id=document_id,
        user_id=current_user['id'],
        username=None,
        old_values=None,
        new_values=result,
        ip_address=request.client.host if request.client else None
    )

    return result


@router.put("/kit-documents/{document_id}", response_model=dict)
async def update_kit_document(
    request: Request,
    document_id: int,
    document_data: dict = Body(...),
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """Обновление документа (требуется admin)"""
    db = get_database()

    old_doc = db.get_kit_documents()
    old_doc = next((d for d in old_doc if d['id'] == document_id), None)
    
    if old_doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Документ с ID {document_id} не найден"
        )

    name = document_data.get('name')
    description = document_data.get('description')

    success = db.update_kit_document(document_id, name, description)

    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ошибка при обновлении документа"
        )

    result = {'id': document_id, 'name': name or old_doc['name'], 'description': description if description is not None else old_doc['description']}

    # Аудит
    db.log_audit(
        action_type="UPDATE",
        entity_type="kit_document",
        entity_id=document_id,
        user_id=current_user['id'],
        username=None,
        old_values=old_doc,
        new_values=result,
        ip_address=request.client.host if request.client else None
    )

    return result


@router.delete("/kit-documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_kit_document(
    request: Request,
    document_id: int,
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """Удаление документа (требуется admin)"""
    db = get_database()

    documents = db.get_kit_documents()
    old_doc = next((d for d in documents if d['id'] == document_id), None)
    
    if old_doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Документ с ID {document_id} не найден"
        )

    success = db.delete_kit_document(document_id)

    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ошибка при удалении документа"
        )

    # Аудит
    db.log_audit(
        action_type="DELETE",
        entity_type="kit_document",
        entity_id=document_id,
        user_id=current_user['id'],
        username=None,
        old_values=old_doc,
        new_values=None,
        ip_address=request.client.host if request.client else None
    )


@router.get("/{kit_id}", response_model=dict)
async def get_kit(kit_id: int):
    """Получить комплект по ID"""
    db = get_database()
    kit = db.get_kit_by_id(kit_id)
    
    if kit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Комплект с ID {kit_id} не найден"
        )
    
    return kit


@router.post("", response_model=dict, status_code=status.HTTP_201_CREATED)
async def create_kit(
    request: Request,
    kit: KitCreate,
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """Создать новый комплект (требуется admin)"""
    db = get_database()
    
    kit_data = kit.dict(exclude_none=True)
    kit_id = db.add_kit(kit_data)
    
    if kit_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ошибка при создании комплекта"
        )
    
    result = db.get_kit_by_id(kit_id)
    
    # Аудит
    db.log_audit(
        action_type="CREATE",
        entity_type="kit",
        entity_id=kit_id,
        user_id=current_user['id'],
        username=None,
        old_values=None,
        new_values=result,
        ip_address=request.client.host if request.client else None
    )

    # Инвалидация кэша статистики
    invalidate_kits_statistics_cache()

    return result


@router.put("/{kit_id}", response_model=dict)
async def update_kit(
    request: Request,
    kit_id: int,
    kit: KitUpdate,
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """Обновить комплект (требуется admin)"""
    db = get_database()

    old_kit = db.get_kit_by_id(kit_id)
    if old_kit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Комплект с ID {kit_id} не найден"
        )

    kit_data = {k: v for k, v in kit.dict().items() if v is not None and k not in ['devices', 'documents']}
    success = db.update_kit(kit_id, kit_data)

    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ошибка при обновлении комплекта"
        )

    # Обновляем устройства если предоставлены
    if kit.devices is not None:
        # Удаляем все текущие устройства
        for device in old_kit.get('devices', []):
            db.remove_device_from_kit(kit_id, device['device_id'])
        
        # Добавляем новые устройства
        for device_item in kit.devices:
            device_id = device_item.get('device_id')
            quantity = device_item.get('quantity', 1)
            if device_id:
                db.add_device_to_kit(kit_id, device_id, quantity)

    # Обновляем документы если предоставлены
    if kit.documents is not None:
        # Получаем текущие документы
        old_doc_ids = set(d['document_id'] for d in old_kit.get('documents', []))
        new_doc_ids = set(d.get('document_id') or d.get('id') for d in kit.documents if d.get('document_id') or d.get('id'))
        
        # Удаляем документы которых нет в новом списке
        for doc_id in old_doc_ids - new_doc_ids:
            db.remove_document_from_kit(kit_id, doc_id)
        
        # Добавляем новые документы
        for doc_item in kit.documents:
            doc_id = doc_item.get('document_id') or doc_item.get('id')
            if doc_id and doc_id not in old_doc_ids:
                db.add_document_to_kit(kit_id, doc_id)

    result = db.get_kit_by_id(kit_id)

    # Аудит
    db.log_audit(
        action_type="UPDATE",
        entity_type="kit",
        entity_id=kit_id,
        user_id=current_user['id'],
        username=None,
        old_values=old_kit,
        new_values=result,
        ip_address=request.client.host if request.client else None
    )

    # Инвалидация кэша статистики
    invalidate_kits_statistics_cache()

    return result


@router.delete("/{kit_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_kit(
    request: Request,
    kit_id: int,
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """Удалить комплект (требуется admin)"""
    db = get_database()
    
    kit = db.get_kit_by_id(kit_id)
    if kit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Комплект с ID {kit_id} не найден"
        )
    
    success = db.delete_kit(kit_id)
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ошибка при удалении комплекта"
        )
    
    # Аудит
    db.log_audit(
        action_type="DELETE",
        entity_type="kit",
        entity_id=kit_id,
        user_id=current_user['id'],
        username=None,
        old_values=kit,
        new_values=None,
        ip_address=request.client.host if request.client else None
    )

    # Инвалидация кэша статистики
    invalidate_kits_statistics_cache()


# ==================== Устройства в комплекте ====================

@router.post("/{kit_id}/devices", response_model=dict)
async def add_device_to_kit(
    request: Request,
    kit_id: int,
    device_data: dict = Body(...),
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """Добавить устройство в комплект (требуется admin)"""
    db = get_database()

    # Проверяем существование комплекта
    kit = db.get_kit_by_id(kit_id)
    if kit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Комплект с ID {kit_id} не найден"
        )

    device_id = device_data.get('device_id')
    quantity = device_data.get('quantity', 1)

    if not device_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="device_id является обязательным полем"
        )

    # Проверяем существование устройства
    device = db.get_device_by_id(device_id)
    if device is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Устройство с ID {device_id} не найдено"
        )

    # Добавляем устройство в комплект
    try:
        db.cursor.execute('''
            INSERT INTO kit_devices (kit_id, device_id, quantity)
            VALUES (?, ?, ?)
            ON CONFLICT(kit_id, device_id) DO UPDATE SET quantity = quantity + ?
        ''', (kit_id, device_id, quantity, quantity))
        db.conn.commit()

        # Аудит
        db.log_audit(
            action_type="ADD_DEVICE",
            entity_type="kit_device",
            entity_id=kit_id,
            user_id=current_user['id'],
            username=None,
            old_values=None,
            new_values={'device_id': device_id, 'quantity': quantity},
            ip_address=request.client.host if request.client else None
        )

        # Инвалидация кэша статистики
        invalidate_kits_statistics_cache()

        return {'success': True, 'kit_id': kit_id, 'device_id': device_id, 'quantity': quantity}
    except Exception as e:
        logger.error(f"Error adding device to kit: {e}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ошибка при добавлении устройства: {str(e)}"
        )


@router.delete("/{kit_id}/devices/{device_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_device_from_kit(
    request: Request,
    kit_id: int,
    device_id: int,
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """Удалить устройство из комплекта (требуется admin)"""
    db = get_database()

    kit = db.get_kit_by_id(kit_id)
    if kit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Комплект с ID {kit_id} не найден"
        )

    # Проверяем наличие устройства в комплекте
    db.cursor.execute('SELECT quantity FROM kit_devices WHERE kit_id = ? AND device_id = ?', (kit_id, device_id))
    row = db.cursor.fetchone()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Устройство {device_id} не найдено в комплекте"
        )

    old_quantity = row[0]

    # Удаляем устройство
    db.cursor.execute('DELETE FROM kit_devices WHERE kit_id = ? AND device_id = ?', (kit_id, device_id))
    db.conn.commit()

    # Аудит
    db.log_audit(
        action_type="REMOVE_DEVICE",
        entity_type="kit_device",
        entity_id=kit_id,
        user_id=current_user['id'],
        username=None,
        old_values={'device_id': device_id, 'quantity': old_quantity},
        new_values=None,
        ip_address=request.client.host if request.client else None
    )

    # Инвалидация кэша статистики
    invalidate_kits_statistics_cache()


@router.put("/{kit_id}/devices/{device_id}", response_model=dict)
async def update_device_quantity(
    request: Request,
    kit_id: int,
    device_id: int,
    quantity_data: dict = Body(...),
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """Обновить количество устройства в комплекте (требуется admin)"""
    db = get_database()

    kit = db.get_kit_by_id(kit_id)
    if kit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Комплект с ID {kit_id} не найден"
        )

    new_quantity = quantity_data.get('quantity', 1)

    # Проверяем наличие устройства в комплекте
    db.cursor.execute('SELECT quantity FROM kit_devices WHERE kit_id = ? AND device_id = ?', (kit_id, device_id))
    row = db.cursor.fetchone()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Устройство {device_id} не найдено в комплекте"
        )

    old_quantity = row[0]

    # Обновляем количество
    db.cursor.execute('UPDATE kit_devices SET quantity = ? WHERE kit_id = ? AND device_id = ?', 
                      (new_quantity, kit_id, device_id))
    db.conn.commit()

    # Аудит
    db.log_audit(
        action_type="UPDATE_DEVICE_QUANTITY",
        entity_type="kit_device",
        entity_id=kit_id,
        user_id=current_user['id'],
        username=None,
        old_values={'device_id': device_id, 'quantity': old_quantity},
        new_values={'device_id': device_id, 'quantity': new_quantity},
        ip_address=request.client.host if request.client else None
    )

    # Инвалидация кэша статистики
    invalidate_kits_statistics_cache()

    return {'success': True, 'kit_id': kit_id, 'device_id': device_id, 'quantity': new_quantity}


# ==================== ТО комплектов ====================

@router.get("/{kit_id}/maintenance", response_model=Optional[dict])
async def get_kit_maintenance(kit_id: int):
    """Получение информации о ТО комплекта"""
    db = get_database()
    
    # Проверяем существование комплекта
    kit = db.get_kit_by_id(kit_id)
    if kit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Комплект с ID {kit_id} не найден"
        )
    
    maintenance = db.get_kit_maintenance(kit_id)
    return maintenance


@router.post("/{kit_id}/maintenance", response_model=dict)
async def create_kit_maintenance(
    request: Request,
    kit_id: int,
    maintenance_data: dict = Body(...),
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """Создание или обновление ТО для комплекта (требуется admin)"""
    db = get_database()
    
    # Проверяем существование комплекта
    kit = db.get_kit_by_id(kit_id)
    if kit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Комплект с ID {kit_id} не найден"
        )
    
    # Проверяем существует ли уже ТО
    existing = db.get_kit_maintenance(kit_id)
    
    maintenance_interval = maintenance_data.get('maintenance_interval', 'Ежеквартально')
    next_maintenance_date = maintenance_data.get('next_maintenance_date')
    notes = maintenance_data.get('notes')
    
    if existing:
        # Обновляем существующее
        db.update_kit_maintenance(
            kit_id,
            maintenance_interval=maintenance_interval,
            next_maintenance_date=next_maintenance_date,
            notes=notes
        )
        result = db.get_kit_maintenance(kit_id)
        action_type = "UPDATE"
    else:
        # Создаём новое
        maintenance_id = db.create_kit_maintenance(
            kit_id,
            maintenance_interval=maintenance_interval,
            next_maintenance_date=next_maintenance_date,
            notes=notes
        )
        if maintenance_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ошибка при создании ТО"
            )
        result = db.get_kit_maintenance(kit_id)
        action_type = "CREATE"

    # Инвалидация кэша статистики
    invalidate_kits_statistics_cache()

    # Аудит
    db.log_audit(
        action_type=action_type,
        entity_type="kit_maintenance",
        entity_id=kit_id,
        user_id=current_user['id'],
        username=None,
        old_values=None,
        new_values=result,
        ip_address=request.client.host if request.client else None
    )

    return result


@router.put("/{kit_id}/maintenance", response_model=dict)
async def update_kit_maintenance(
    request: Request,
    kit_id: int,
    maintenance_data: dict = Body(...),
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """Обновление ТО комплекта (требуется admin)"""
    db = get_database()
    
    kit = db.get_kit_by_id(kit_id)
    if kit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Комплект с ID {kit_id} не найден"
        )
    
    old_maintenance = db.get_kit_maintenance(kit_id)
    if old_maintenance is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"ТО для комплекта {kit_id} не найдено"
        )
    
    db.update_kit_maintenance(kit_id, **maintenance_data)
    result = db.get_kit_maintenance(kit_id)

    # Инвалидация кэша статистики
    invalidate_kits_statistics_cache()

    # Аудит
    db.log_audit(
        action_type="UPDATE",
        entity_type="kit_maintenance",
        entity_id=kit_id,
        user_id=current_user['id'],
        username=None,
        old_values=old_maintenance,
        new_values=result,
        ip_address=request.client.host if request.client else None
    )

    return result


@router.post("/{kit_id}/maintenance/complete", response_model=dict)
async def complete_kit_maintenance(
    request: Request,
    kit_id: int,
    completion_data: Optional[dict] = Body(None),
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """Завершение ТО комплекта (требуется admin)"""
    db = get_database()
    
    kit = db.get_kit_by_id(kit_id)
    if kit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Комплект с ID {kit_id} не найден"
        )
    
    maintenance = db.get_kit_maintenance(kit_id)
    if maintenance is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"ТО для комплекта {kit_id} не найдено"
        )
    
    performed_by = completion_data.get('performed_by') if completion_data else None
    notes = completion_data.get('notes') if completion_data else None
    
    success = db.complete_kit_maintenance(kit_id, performed_by, notes)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ошибка при завершении ТО"
        )
    
    result = db.get_kit_maintenance(kit_id)

    # Инвалидация кэша статистики
    invalidate_kits_statistics_cache()

    # Аудит
    db.log_audit(
        action_type="COMPLETE",
        entity_type="kit_maintenance",
        entity_id=kit_id,
        user_id=current_user['id'],
        username=None,
        old_values=maintenance,
        new_values=result,
        ip_address=request.client.host if request.client else None
    )

    return result


@router.get("/{kit_id}/maintenance/logs", response_model=List[dict])
async def get_maintenance_logs(kit_id: int):
    """Получение логов ТО комплекта"""
    db = get_database()

    kit = db.get_kit_by_id(kit_id)
    if kit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Комплект с ID {kit_id} не найден"
        )

    return db.get_maintenance_logs(kit_id)


@router.post("/{kit_id}/documents/{document_id}", response_model=dict)
async def add_document_to_kit(
    request: Request,
    kit_id: int,
    document_id: int,
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """Добавление документа в комплект (требуется admin)"""
    db = get_database()

    # Проверяем существование комплекта
    kit = db.get_kit_by_id(kit_id)
    if kit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Комплект с ID {kit_id} не найден"
        )

    # Проверяем существование документа
    documents = db.get_kit_documents()
    doc = next((d for d in documents if d['id'] == document_id), None)
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Документ с ID {document_id} не найден"
        )

    success = db.add_document_to_kit(kit_id, document_id)

    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ошибка при добавлении документа в комплект"
        )

    # Аудит
    db.log_audit(
        action_type="ADD_DOCUMENT",
        entity_type="kit_document",
        entity_id=kit_id,
        user_id=current_user['id'],
        username=None,
        old_values=None,
        new_values={'document_id': document_id},
        ip_address=request.client.host if request.client else None
    )

    return {'success': True, 'kit_id': kit_id, 'document_id': document_id}


@router.delete("/{kit_id}/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_document_from_kit(
    request: Request,
    kit_id: int,
    document_id: int,
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """Удаление документа из комплекта (требуется admin)"""
    db = get_database()

    kit = db.get_kit_by_id(kit_id)
    if kit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Комплект с ID {kit_id} не найден"
        )

    success = db.remove_document_from_kit(kit_id, document_id)

    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ошибка при удалении документа из комплекта"
        )

    # Аудит
    db.log_audit(
        action_type="REMOVE_DOCUMENT",
        entity_type="kit_document",
        entity_id=kit_id,
        user_id=current_user['id'],
        username=None,
        old_values={'document_id': document_id},
        new_values=None,
        ip_address=request.client.host if request.client else None
    )
