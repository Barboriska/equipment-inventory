"""
Скрипт для оптимизации существующей базы данных
Добавляет индексы для ускорения поиска и фильтрации

Запуск:
    python optimize_db.py
"""
import sqlite3
import logging

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

DB_PATH = "equipment_inventory.db"

INDEXES = [
    # Индексы для таблицы devices
    ('idx_devices_serial_number', 'devices', 'serial_number'),
    ('idx_devices_inventory_number', 'devices', 'inventory_number'),
    ('idx_devices_device_type_id', 'devices', 'device_type_id'),
    ('idx_devices_status', 'devices', 'status'),
    ('idx_devices_operational_status', 'devices', 'operational_status'),
    ('idx_devices_current_user', 'devices', 'current_user'),
    ('idx_devices_material_responsible', 'devices', 'material_responsible'),
    ('idx_devices_room_number', 'devices', 'room_number'),
    ('idx_devices_warranty_until', 'devices', 'warranty_until'),
    ('idx_devices_purchase_date', 'devices', 'purchase_date'),
    ('idx_devices_last_updated', 'devices', 'last_updated DESC'),
    # Составные индексы
    ('idx_devices_status_type', 'devices', 'status, device_type_id'),
    ('idx_devices_room_status', 'devices', 'room_number, status'),
    # Индексы для таблицы kits
    ('idx_kits_name', 'kits', 'name'),
    ('idx_kits_template_id', 'kits', 'kit_template_id'),
    # Индексы для таблицы kit_devices
    ('idx_kit_devices_kit_id', 'kit_devices', 'kit_id'),
    ('idx_kit_devices_device_id', 'kit_devices', 'device_id'),
    # Индексы для таблицы history
    ('idx_history_device_id', 'history', 'device_id'),
    ('idx_history_date', 'history', 'changed_date DESC'),
    # Индексы для таблицы audit_logs
    ('idx_audit_entity', 'audit_logs', 'entity_type, entity_id'),
    ('idx_audit_date', 'audit_logs', 'created_date DESC'),
    ('idx_audit_user', 'audit_logs', 'user_id'),
]


def optimize_database(db_path=DB_PATH):
    """Оптимизация базы данных"""
    logger.info(f"Подключение к базе данных: {db_path}")
    
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        # Включаем WAL режим для лучшей производительности
        logger.info("Включение WAL режима...")
        cursor.execute("PRAGMA journal_mode=WAL")
        wal_result = cursor.fetchone()
        logger.info(f"WAL режим: {wal_result[0]}")
        
        # Увеличиваем размер кэша
        logger.info("Настройка размера кэша...")
        cursor.execute("PRAGMA cache_size=-64000")  # 64 MB кэш
        
        # Создаем индексы
        created_count = 0
        skipped_count = 0
        
        for idx_name, table, columns in INDEXES:
            try:
                # Проверяем существует ли индекс
                cursor.execute(
                    "SELECT name FROM sqlite_master WHERE type='index' AND name=?",
                    (idx_name,)
                )
                if cursor.fetchone():
                    logger.info(f"✓ Индекс {idx_name} уже существует")
                    skipped_count += 1
                    continue
                
                # Создаем индекс
                sql = f"CREATE INDEX {idx_name} ON {table} ({columns})"
                cursor.execute(sql)
                logger.info(f"✓ Создан индекс: {idx_name} на {table}({columns})")
                created_count += 1
                
            except Exception as e:
                logger.error(f"✗ Ошибка создания индекса {idx_name}: {e}")
        
        # Сохраняем изменения
        conn.commit()
        
        # Выполняем ANALYZE для оптимизации планов запросов
        logger.info("Выполнение ANALYZE для оптимизации планов запросов...")
        cursor.execute("ANALYZE")
        conn.commit()
        
        # Получаем размер базы данных
        cursor.execute("SELECT page_count * page_size as size FROM pragma_page_count(), pragma_page_size()")
        db_size = cursor.fetchone()[0]
        
        logger.info("=" * 50)
        logger.info("ОПТИМИЗАЦИЯ ЗАВЕРШЕНА")
        logger.info("=" * 50)
        logger.info(f"Создано индексов: {created_count}")
        logger.info(f"Пропущено (существуют): {skipped_count}")
        logger.info(f"Размер базы данных: {db_size / 1024 / 1024:.2f} MB")
        logger.info("=" * 50)
        
        # Рекомендации
        logger.info("\nРЕКОМЕНДАЦИИ:")
        logger.info("1. Регулярно выполняйте VACUUM для оптимизации размера БД")
        logger.info("2. В production используйте WAL режим (уже включен)")
        logger.info("3. Для больших объемов данных рассмотрите PostgreSQL")
        
    except Exception as e:
        logger.error(f"Критическая ошибка: {e}")
        raise
    finally:
        if conn:
            conn.close()
            logger.info("Соединение с БД закрыто")


if __name__ == "__main__":
    optimize_database()
