"""
API маршруты для экспорта/импорта с валидацией файлов
"""
import csv
import json
import logging
import re
from io import StringIO, BytesIO
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, UploadFile, File, HTTPException, status, Header, Request, Depends
from fastapi.responses import JSONResponse

from ..database import EquipmentDatabase
from ..dependencies import get_database, get_current_user, require_admin
from ..auth import decode_token
from ..config import MAX_FILE_SIZE, ALLOWED_EXTENSIONS

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["Экспорт/Импорт"])


def normalize_serial_number(serial: str) -> str:
    """Нормализация серийного номера - удаление пробелов и приведение к верхнему регистру"""
    if not serial:
        return ""
    # Удаляем все пробельные символы (пробелы, табуляции, переносы строк)
    normalized = re.sub(r'\s+', '', serial.strip())
    return normalized.upper()


# Допустимые значения статуса
VALID_STATUS_VALUES = [
    'На складе', 'Выдано', 'В кабинете', 'Списан',
    'Неисправен на складе', 'Неисправен в кабинете',
    'В ремонте', 'Резерв', 'Временное хранение'
]

# Маппинг возможных вариантов статуса из CSV
STATUS_MAPPING = {
    'неисправно': 'Неисправен на складе',
    'исправно': 'На складе',
    'на складе': 'На складе',
    'выдано': 'Выдано',
    'в кабинете': 'В кабинете',
    'списан': 'Списан',
    'в ремонте': 'В ремонте',
    'резерв': 'Резерв',
    'временное хранение': 'Временное хранение',
}


def normalize_status(status: str) -> str:
    """Нормализация значения статуса"""
    if not status:
        return 'На складе'  # значение по умолчанию
    
    status_lower = status.strip().lower()
    
    # Проверяем маппинг
    if status_lower in STATUS_MAPPING:
        return STATUS_MAPPING[status_lower]
    
    # Проверяем точное совпадение (с учётом регистра)
    status_trimmed = status.strip()
    if status_trimmed in VALID_STATUS_VALUES:
        return status_trimmed
    
    # Значение по умолчанию
    return 'На складе'


def validate_file(file: UploadFile) -> None:
    """
    Валидация загруженного файла
    
    Args:
        file: Загруженный файл
    
    Raises:
        HTTPException: Если файл невалиден
    """
    # Проверка размера
    if file.size and file.size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Файл слишком большой. Максимальный размер: {MAX_FILE_SIZE // (1024*1024)} MB"
        )
    
    # Проверка расширения
    if file.filename:
        ext = '.' + file.filename.split('.')[-1].lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Недопустимый формат файла. Разрешены: {', '.join(ALLOWED_EXTENSIONS)}"
            )


@router.get("/export/csv")
async def export_csv(authorization: Optional[str] = Header(None)):
    """
    Экспорт устройств в CSV формате
    
    **Возвращает:** JSON с данными CSV и именем файла
    """
    db = get_database()
    devices = db.get_all_devices()
    
    output = StringIO()
    fieldnames = [
        'id', 'serial_number', 'inventory_number', 'device_type', 'model',
        'manufacturer', 'processor', 'ram_gb', 'storage_gb', 'specifications',
        'purchase_date', 'warranty_until', 'status', 'operational_status',
        'current_user', 'material_responsible', 'room_number', 'cabinet_number',
        'ip_address', 'mac_address', 'price', 'notes'
    ]
    
    writer = csv.DictWriter(output, fieldnames=fieldnames, extrasaction='ignore')
    writer.writeheader()
    
    for device in devices:
        writer.writerow(device)
    
    filename = f"devices_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    
    return {
        "filename": filename,
        "data": output.getvalue(),
        "total": len(devices)
    }


@router.post("/import/csv")
async def import_csv(
    request: Request,
    file: UploadFile = File(...),
    authorization: Optional[str] = Header(None),
    current_user: dict = Depends(require_admin)
):
    """
    Импорт устройств из CSV файла
    
    **Требуется:** роль admin
    
    **Формат CSV:**
    - serial_number (обязательно)
    - inventory_number
    - device_type
    - model, manufacturer, processor
    - ram_gb, storage_gb
    - specifications
    - purchase_date, warranty_until
    - status, operational_status
    - current_user, material_responsible
    - room_number, cabinet_number
    - ip_address, mac_address
    - price, notes
    """
    # Валидация файла
    validate_file(file)
    
    db = get_database()
    
    try:
        content = await file.read()
        content_str = content.decode('utf-8')
        reader = csv.DictReader(StringIO(content_str))

        results = {"added": 0, "updated": 0, "errors": 0, "error_details": []}

        for row_num, row in enumerate(reader, start=2):
            try:
                if not row.get('serial_number'):
                    results["errors"] += 1
                    results["error_details"].append(f"Строка {row_num}: отсутствует serial_number")
                    continue

                # Нормализуем серийный номер для сравнения
                raw_serial = row['serial_number']
                normalized_serial = normalize_serial_number(raw_serial)
                
                logger.info(f"Строка {row_num}: raw_serial='{raw_serial}', normalized='{normalized_serial}'")

                # Проверяем существует ли устройство (прямой запрос с нормализацией)
                db.cursor.execute('''
                    SELECT id, serial_number
                    FROM devices
                    WHERE UPPER(TRIM(serial_number)) = ?
                ''', (normalized_serial,))
                existing_row = db.cursor.fetchone()

                if existing_row:
                    logger.info(f"Строка {row_num}: Найдено существующее устройство ID={existing_row[0]}, SN='{existing_row[1]}'")
                    # Обновляем существующее
                    device_id = existing_row[0]
                    update_data = {k: v for k, v in row.items() if v and k != 'serial_number'}

                    # Удаляем служебные поля которые не нужно обновлять
                    update_data.pop('id', None)
                    update_data.pop('type_name', None)  # type_name это не поле устройства
                    update_data.pop('device_type', None)  # будет обработано отдельно
                    update_data.pop('cable_type', None)
                    update_data.pop('length_meters', None)
                    update_data.pop('connector_from', None)
                    update_data.pop('connector_to', None)
                    update_data.pop('color', None)

                    # Обработка device_type -> device_type_id при обновлении
                    device_type_name = row.get('device_type')
                    if device_type_name:
                        device_type_id = db.get_or_create_device_type_by_name(device_type_name)
                        if device_type_id:
                            update_data['device_type_id'] = device_type_id

                    # Нормализация статуса
                    if 'status' in update_data:
                        update_data['status'] = normalize_status(update_data['status'])

                    db.update_device(device_id, update_data)
                    results["updated"] += 1

                    # Аудит (упрощённо без username)
                    db.log_audit(
                        action_type="UPDATE",
                        entity_type="device",
                        entity_id=device_id,
                        user_id=current_user['id'],
                        username=None,  # Убираем username
                        old_values={'id': existing_row[0], 'serial_number': existing_row[1]},
                        new_values=update_data,
                        ip_address=request.client.host if request.client else None
                    )
                else:
                    logger.info(f"Строка {row_num}: Устройство не найдено, создаём новое")
                    
                    # Нормализация статуса
                    raw_status = row.get('status', 'На складе')
                    normalized_status = normalize_status(raw_status)
                    
                    device_data = {
                        'serial_number': normalized_serial,  # Сохраняем нормализованный серийный номер
                        'inventory_number': row.get('inventory_number'),
                        'model': row.get('model'),
                        'manufacturer': row.get('manufacturer'),
                        'processor': row.get('processor'),
                        'specifications': row.get('specifications'),
                        'purchase_date': row.get('purchase_date'),
                        'warranty_until': row.get('warranty_until'),
                        'status': normalized_status,  # Нормализованный статус
                        'operational_status': row.get('operational_status', 'Неизвестно'),
                        'current_user': row.get('current_user'),
                        'material_responsible': row.get('material_responsible'),
                        'room_number': row.get('room_number'),
                        'cabinet_number': row.get('cabinet_number'),
                        'ip_address': row.get('ip_address'),
                        'mac_address': row.get('mac_address'),
                        'notes': row.get('notes'),
                        'price': float(row['price']) if row.get('price') else None,
                    }

                    # Обработка device_type -> device_type_id
                    device_type_name = row.get('device_type')
                    device_type_id = None
                    
                    if device_type_name:
                        device_type_id = db.get_or_create_device_type_by_name(device_type_name)
                        if device_type_id:
                            device_data['device_type_id'] = device_type_id
                            logger.info(f"Строка {row_num}: device_type='{device_type_name}' -> id={device_type_id}")
                        else:
                            logger.warning(f"Строка {row_num}: Не удалось создать/найти device_type='{device_type_name}'")
                    else:
                        # Пытаемся получить device_type из строки CSV (может быть в другом столбце)
                        device_type_name = row.get('type_name')
                        if device_type_name:
                            device_type_id = db.get_or_create_device_type_by_name(device_type_name)
                            if device_type_id:
                                device_data['device_type_id'] = device_type_id
                    
                    # Если device_type_id так и не был установлен, создаём тип "Неизвестно"
                    if not device_type_id:
                        device_type_id = db.get_or_create_device_type_by_name('Неизвестно')
                        if device_type_id:
                            device_data['device_type_id'] = device_type_id
                            logger.warning(f"Строка {row_num}: device_type не указан, использовано 'Неизвестно'")
                        else:
                            logger.error(f"Строка {row_num}: Не удалось получить device_type_id")
                            results["errors"] += 1
                            results["error_details"].append(f"Строка {row_num}: не указан тип устройства")
                            continue

                    # Преобразование числовых значений
                    if row.get('ram_gb'):
                        try:
                            device_data['ram_gb'] = int(row['ram_gb'])
                        except ValueError:
                            pass

                    if row.get('storage_gb'):
                        try:
                            device_data['storage_gb'] = int(row['storage_gb'])
                        except ValueError:
                            pass

                    device_id = db.add_device(device_data)
                    if device_id:
                        results["added"] += 1
                        logger.info(f"Строка {row_num}: Создано устройство ID={device_id}, SN='{normalized_serial}'")

                        # Аудит (без username)
                        db.log_audit(
                            action_type="CREATE",
                            entity_type="device",
                            entity_id=device_id,
                            user_id=current_user['id'],
                            username=None,
                            old_values=None,
                            new_values=device_data,
                            ip_address=request.client.host if request.client else None
                        )
                    else:
                        results["errors"] += 1
                        results["error_details"].append(f"Строка {row_num}: ошибка при создании")
                        logger.error(f"Строка {row_num}: Не удалось создать устройство")

            except Exception as e:
                results["errors"] += 1
                results["error_details"].append(f"Строка {row_num}: {str(e)}")

        logger.info(f"CSV import completed: added={results['added']}, updated={results['updated']}, errors={results['errors']}")
        return results
        
    except Exception as e:
        logger.error(f"CSV import error: {e}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ошибка при импорте: {str(e)}"
        )


@router.get("/export/json")
async def export_json():
    """Экспорт устройств в JSON формате"""
    db = get_database()
    devices = db.get_all_devices()

    filename = f"devices_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"

    return {
        "filename": filename,
        "data": devices,
        "total": len(devices)
    }


@router.get("/export/excel")
async def export_excel():
    """
    Экспорт устройств в Excel формате (XLSX)

    **Возвращает:** JSON с данными Excel и именем файла
    """
    from openpyxl import Workbook
    from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
    
    db = get_database()
    devices = db.get_all_devices()

    # Создаём книгу Excel
    wb = Workbook()
    ws = wb.active
    ws.title = "Устройства"

    # Заголовки
    headers = [
        'ID', 'Серийный номер', 'Инвентарный номер', 'Тип', 'Модель',
        'Производитель', 'Процессор', 'ОЗУ (ГБ)', 'Хранилище (ГБ)',
        'Спецификации', 'Дата покупки', 'Гарантия до', 'Статус',
        'Исправность', 'Пользователь', 'Мат.ответственный',
        'Кабинет', 'IP адрес', 'MAC адрес', 'Цена (руб.)', 'Примечания'
    ]

    # Стили заголовков
    header_font = Font(bold=True, color="FFFFFF")
    header_alignment = Alignment(horizontal="center", vertical="center")
    header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    
    # Добавляем заголовки
    ws.append(headers)
    header_row = ws[ws.max_row]
    for cell in header_row:
        cell.font = header_font
        cell.alignment = header_alignment
        cell.fill = header_fill

    # Добавляем данные
    for device in devices:
        ws.append([
            device.get('id', ''),
            device.get('serial_number', ''),
            device.get('inventory_number', ''),
            device.get('device_type', ''),
            device.get('model', ''),
            device.get('manufacturer', ''),
            device.get('processor', ''),
            device.get('ram_gb', ''),
            device.get('storage_gb', ''),
            device.get('specifications', ''),
            device.get('purchase_date', ''),
            device.get('warranty_until', ''),
            device.get('status', ''),
            device.get('operational_status', ''),
            device.get('current_user', ''),
            device.get('material_responsible', ''),
            device.get('room_number', ''),
            device.get('ip_address', ''),
            device.get('mac_address', ''),
            device.get('price', ''),
            device.get('notes', '')
        ])

    # Автоширина колонок
    for column in ws.columns:
        max_length = 0
        column_letter = column[0].column_letter
        for cell in column:
            try:
                if len(str(cell.value)) > max_length:
                    max_length = len(str(cell.value))
            except:
                pass
        adjusted_width = (max_length + 2) * 1.2
        ws.column_dimensions[column_letter].width = min(adjusted_width, 50)

    # Сохраняем в буфер
    buffer = BytesIO()
    wb.save(buffer)
    buffer.seek(0)

    filename = f"devices_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"

    return {
        "filename": filename,
        "data": buffer.getvalue().decode('latin-1'),  # Кодируем для JSON
        "total": len(devices)
    }


@router.get("/health")
async def health_check():
    """Проверка здоровья API"""
    return {
        "status": "ok",
        "timestamp": datetime.now().isoformat()
    }
