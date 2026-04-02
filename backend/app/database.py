"""
Модуль работы с базой данных
"""
import sqlite3
import logging
import json
from typing import Optional, List, Dict, Any
from datetime import datetime

logger = logging.getLogger(__name__)


class EquipmentDatabase:
    """Класс для работы с базой данных оборудования"""
    
    def __init__(self, db_name: str = "equipment_inventory.db"):
        """Инициализация базы данных"""
        self.db_path = db_name
        self.conn = sqlite3.connect(db_name, check_same_thread=False)
        self.conn.row_factory = sqlite3.Row
        self.cursor = self.conn.cursor()
        self.create_tables()
    
    def create_tables(self):
        """Создание таблиц базы данных"""
        # Таблица типов устройств
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS device_types (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                type_name TEXT UNIQUE NOT NULL,
                description TEXT,
                is_custom INTEGER DEFAULT 0
            )
        ''')
        
        # Стандартные типы устройств
        standard_types = [
            ('Компьютер', 'Персональный компьютер или ноутбук', 0),
            ('Сервер', 'Серверное оборудование', 0),
            ('Монитор', 'Монитор или дисплей', 0),
            ('Принтер', 'Принтер, МФУ или сканер', 0),
            ('Сетевое оборудование', 'Коммутатор, роутер, точка доступа', 0),
            ('Кабель', 'Сетевой, силовой или другой кабель', 0),
            ('ИБП', 'Источник бесперебойного питания', 0),
            ('Клавиатура/мышь', 'Устройства ввода', 0),
            ('Другое', 'Прочее оборудование', 0)
        ]
        
        for type_name, description, is_custom in standard_types:
            try:
                self.cursor.execute('''
                    INSERT OR IGNORE INTO device_types (type_name, description, is_custom)
                    VALUES (?, ?, ?)
                ''', (type_name, description, is_custom))
            except sqlite3.IntegrityError:
                pass
        
        # Таблица устройств
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS devices (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                serial_number TEXT NOT NULL,
                inventory_number TEXT,
                device_type_id INTEGER,
                model TEXT,
                manufacturer TEXT,
                processor TEXT,
                ram_gb INTEGER,
                storage_gb INTEGER,
                specifications TEXT,
                purchase_date DATE,
                warranty_until DATE,
                status TEXT,
                operational_status TEXT DEFAULT 'Неизвестно',
                current_user TEXT,
                material_responsible TEXT,
                room_number TEXT,
                cabinet_number TEXT,
                ip_address TEXT,
                mac_address TEXT,
                notes TEXT,
                created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                price REAL,
                precious_metals_content TEXT,
                FOREIGN KEY (device_type_id) REFERENCES device_types (id)
            )
        ''')
        
        # Добавляем колонки если не существуют
        self._add_column_if_not_exists('devices', 'price', 'REAL')
        self._add_column_if_not_exists('devices', 'precious_metals_content', 'TEXT')
        # Миграция для audit_logs - добавляем username если нет
        self._add_column_if_not_exists('audit_logs', 'username', 'TEXT')

        # Таблица кабелей
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS cables (
                device_id INTEGER PRIMARY KEY,
                cable_type TEXT,
                length_meters REAL,
                connector_from TEXT,
                connector_to TEXT,
                color TEXT,
                FOREIGN KEY (device_id) REFERENCES devices (id) ON DELETE CASCADE
            )
        ''')
        
        # Таблица истории
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                device_id INTEGER,
                action TEXT,
                details TEXT,
                changed_by TEXT DEFAULT 'System',
                changed_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (device_id) REFERENCES devices (id)
            )
        ''')
        
        # Таблица шаблонов комплектов
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS kit_templates (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                description TEXT,
                created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        
        # Стандартные шаблоны
        standard_templates = [
            ('ПО', 'Программное обеспечение'),
            ('Ведомость эксплуатационных документов', 'Документы по эксплуатации'),
            ('Схема электрических соединений', 'Электрическая схема'),
            ('Ведомость ЗИП', 'Запасные и комплектующие изделия'),
            ('Руководство по эксплуатации', 'Основное руководство'),
            ('Руководство оператора', 'Руководство для оператора')
        ]
        
        for template_name, description in standard_templates:
            try:
                self.cursor.execute('''
                    INSERT OR IGNORE INTO kit_templates (name, description)
                    VALUES (?, ?)
                ''', (template_name, description))
            except sqlite3.IntegrityError:
                pass
        
        # Таблица комплектов
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS kits (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                description TEXT,
                kit_template_id INTEGER,
                created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                created_by TEXT DEFAULT 'System',
                FOREIGN KEY (kit_template_id) REFERENCES kit_templates (id)
            )
        ''')
        
        # Таблица устройств в комплекте
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS kit_devices (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                kit_id INTEGER NOT NULL,
                device_id INTEGER NOT NULL,
                quantity INTEGER DEFAULT 1,
                added_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (kit_id) REFERENCES kits (id) ON DELETE CASCADE,
                FOREIGN KEY (device_id) REFERENCES devices (id) ON DELETE CASCADE,
                UNIQUE(kit_id, device_id)
            )
        ''')
        
        # Таблица документов комплектов
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS kit_documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                description TEXT,
                created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        
        # Таблица связи документов и комплектов
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS kits_documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                kit_id INTEGER NOT NULL,
                document_id INTEGER NOT NULL,
                added_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (kit_id) REFERENCES kits (id) ON DELETE CASCADE,
                FOREIGN KEY (document_id) REFERENCES kit_documents (id) ON DELETE CASCADE,
                UNIQUE(kit_id, document_id)
            )
        ''')
        
        # Таблица ТО для комплектов
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS kit_maintenance (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                kit_id INTEGER NOT NULL UNIQUE,
                maintenance_interval TEXT DEFAULT 'Ежеквартально',
                last_maintenance_date DATE,
                next_maintenance_date DATE,
                is_overdue INTEGER DEFAULT 0,
                notes TEXT,
                created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (kit_id) REFERENCES kits (id) ON DELETE CASCADE
            )
        ''')
        
        # Таблица логов ТО
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS kit_maintenance_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                kit_id INTEGER NOT NULL,
                maintenance_date DATE NOT NULL,
                performed_by TEXT,
                notes TEXT,
                created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (kit_id) REFERENCES kits (id) ON DELETE CASCADE
            )
        ''')
        
        # Таблица пользователей
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                email TEXT,
                role TEXT DEFAULT 'user',
                is_active INTEGER DEFAULT 1,
                created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                last_login TIMESTAMP
            )
        ''')
        
        # Таблица аудита
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                action_type TEXT NOT NULL,
                entity_type TEXT NOT NULL,
                entity_id INTEGER,
                user_id INTEGER,
                username TEXT,
                old_values TEXT,
                new_values TEXT,
                ip_address TEXT,
                created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')

        self.conn.commit()

        # Создаем индексы для оптимизации производительности
        self._create_indexes()

        # Стандартные документы для комплектов (после создания всех таблиц)
        self._init_standard_documents()

    def _create_indexes(self):
        """Создание индексов для ускорения поиска и фильтрации"""
        indexes = [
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
            # Составные индексы для частых запросов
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

        for idx_name, table, columns in indexes:
            try:
                self.cursor.execute(f'CREATE INDEX IF NOT EXISTS {idx_name} ON {table} ({columns})')
            except Exception as e:
                logger.debug(f"Index {idx_name} already exists or error: {e}")
        
        self.conn.commit()

    def _init_standard_documents(self):
        """Инициализация стандартных документов"""
        # Добавляем стандартные документы
        standard_documents = [
            ('Руководство пользователя', 'Основное руководство по использованию'),
            ('Ведомость материалов', 'Перечень всех компонентов и материалов'),
            ('Техническая спецификация', 'Технические характеристики и параметры'),
            ('Схема соединений', 'Электрическая или логическая схема'),
            ('Ведомость запасных частей', 'Список запасных и комплектующих изделий'),
            ('Паспорт изделия', 'Паспорт и свидетельство о качестве'),
            ('Гарантийный документ', 'Гарантийное обязательство производителя'),
            ('Сертификат соответствия', 'Сертификат соответствия стандартам'),
            ('Ведомость комплектации', 'Документ с перечнем оборудования в комплекте'),
            ('Технический паспорт', 'Паспорт изделия'),
            ('Руководство по эксплуатации', 'Инструкция по использованию оборудования'),
            ('Гарантийный талон', 'Гарантийные обязательства'),
            ('Акт приёма-передачи', 'Документ передачи оборудования'),
        ]

        for doc_name, doc_desc in standard_documents:
            try:
                self.cursor.execute('''
                    INSERT OR IGNORE INTO kit_documents (name, description)
                    VALUES (?, ?)
                ''', (doc_name, doc_desc))
            except sqlite3.IntegrityError:
                pass
        self.conn.commit()

    def _add_column_if_not_exists(self, table: str, column: str, column_type: str):
        """Добавляет колонку если она не существует"""
        try:
            self.cursor.execute(f'ALTER TABLE {table} ADD COLUMN {column} {column_type}')
        except sqlite3.OperationalError:
            pass
        self.conn.commit()
    
    def row_to_dict(self, row) -> Dict[str, Any]:
        """Преобразование строки результата в словарь"""
        columns = [
            'id', 'serial_number', 'inventory_number', 'device_type_id', 'model',
            'manufacturer', 'processor', 'ram_gb', 'storage_gb', 'specifications',
            'purchase_date', 'warranty_until', 'status', 'operational_status',
            'current_user', 'material_responsible', 'room_number', 'cabinet_number',
            'ip_address', 'mac_address', 'notes', 'created_date', 'last_updated',
            'price', 'precious_metals_content', 'type_name', 'cable_type',
            'length_meters', 'connector_from', 'connector_to', 'color'
        ]
        
        result = dict(zip(columns, row))
        result['device_type'] = result.get('type_name', 'Неизвестно')
        
        if result.get('cable_type') or result.get('length_meters'):
            result['cable'] = {
                'device_id': result['id'],
                'cable_type': result.get('cable_type'),
                'length_meters': result.get('length_meters'),
                'connector_from': result.get('connector_from'),
                'connector_to': result.get('connector_to'),
                'color': result.get('color')
            }
        
        return result
    
    # ==================== Типы устройств ====================

    def get_device_types(self) -> List[Dict[str, Any]]:
        """Получение списка типов устройств"""
        self.cursor.execute('SELECT id, type_name, description, is_custom FROM device_types ORDER BY type_name')
        return [
            {'id': row[0], 'type_name': row[1], 'description': row[2], 'is_custom': row[3]}
            for row in self.cursor.fetchall()
        ]

    def get_device_type_by_id(self, type_id: int) -> Optional[Dict[str, Any]]:
        """Получение типа устройства по ID"""
        self.cursor.execute('SELECT id, type_name, description, is_custom FROM device_types WHERE id = ?', (type_id,))
        row = self.cursor.fetchone()
        if row:
            return {'id': row[0], 'type_name': row[1], 'description': row[2], 'is_custom': row[3]}
        return None

    def get_or_create_device_type_by_name(self, type_name: str) -> Optional[int]:
        """Получение или создание типа устройства по названию"""
        if not type_name:
            return None
        
        # Пытаемся найти существующий тип
        self.cursor.execute('SELECT id FROM device_types WHERE type_name = ?', (type_name,))
        row = self.cursor.fetchone()
        if row:
            return row[0]
        
        # Создаём новый тип
        try:
            self.cursor.execute('''
                INSERT INTO device_types (type_name, description, is_custom)
                VALUES (?, ?, 0)
            ''', (type_name, f'Автоматически создано при импорте'))
            self.conn.commit()
            return self.cursor.lastrowid
        except sqlite3.IntegrityError:
            return None

    def add_device_type(self, type_name: str, description: str = "") -> Optional[int]:
        """Добавление пользовательского типа устройства"""
        try:
            self.cursor.execute('''
                INSERT INTO device_types (type_name, description, is_custom)
                VALUES (?, ?, 1)
            ''', (type_name, description))
            self.conn.commit()
            return self.cursor.lastrowid
        except sqlite3.IntegrityError:
            return None

    def update_device_type(self, type_id: int, type_name: str, description: str = "") -> bool:
        """Обновление типа устройства"""
        try:
            self.cursor.execute('''
                UPDATE device_types
                SET type_name = ?, description = ?
                WHERE id = ?
            ''', (type_name, description, type_id))
            self.conn.commit()
            return self.cursor.rowcount > 0
        except sqlite3.IntegrityError:
            return False
    
    # ==================== Устройства ====================
    
    def add_device(self, data: Dict[str, Any]) -> Optional[int]:
        """Добавление нового устройства"""
        try:
            fields = [
                'serial_number', 'inventory_number', 'device_type_id', 'model',
                'manufacturer', 'processor', 'ram_gb', 'storage_gb', 'specifications',
                'purchase_date', 'warranty_until', 'price', 'precious_metals_content',
                'status', 'operational_status', 'current_user', 'material_responsible',
                'room_number', 'cabinet_number', 'ip_address', 'mac_address', 'notes'
            ]
            
            values = []
            for field in fields:
                value = data.get(field)
                if field in ['ram_gb', 'storage_gb'] and value is not None:
                    try:
                        value = int(value)
                    except (ValueError, TypeError):
                        value = None
                if field == 'price' and value is not None:
                    try:
                        value = float(value)
                    except (ValueError, TypeError):
                        value = None
                values.append(value)
            
            placeholders = ', '.join(['?'] * len(fields))
            self.cursor.execute(f'''
                INSERT INTO devices ({', '.join(fields)})
                VALUES ({placeholders})
            ''', values)
            
            device_id = self.cursor.lastrowid
            
            cable = data.get('cable')
            if cable:
                self.cursor.execute('''
                    INSERT INTO cables (device_id, cable_type, length_meters, connector_from, connector_to, color)
                    VALUES (?, ?, ?, ?, ?, ?)
                ''', (
                    device_id,
                    cable.get('cable_type'),
                    float(cable.get('length_meters', 0)) if cable.get('length_meters') else None,
                    cable.get('connector_from'),
                    cable.get('connector_to'),
                    cable.get('color')
                ))
            
            self.log_history(device_id, "Добавление", f"Добавлено устройство {data['serial_number']}")
            self.conn.commit()
            return device_id
        except Exception as e:
            logger.error(f"Error adding device: {e}")
            return None
    
    def update_device(self, device_id: int, data: Dict[str, Any]) -> bool:
        """Обновление устройства"""
        try:
            fields_to_update = []
            values = []
            
            for field, value in data.items():
                if field not in ['cable', 'id'] and value is not None:
                    if field == 'price':
                        try:
                            value = float(value)
                        except (ValueError, TypeError):
                            value = None
                    
                    if value is not None:
                        fields_to_update.append(f"{field} = ?")
                        values.append(value)
            
            if fields_to_update:
                values.append(device_id)
                self.cursor.execute(f'''
                    UPDATE devices
                    SET {', '.join(fields_to_update)}, last_updated = CURRENT_TIMESTAMP
                    WHERE id = ?
                ''', values)
            
            cable = data.get('cable')
            if cable:
                cable_data = {k: v for k, v in cable.items() if v is not None}
                if cable_data:
                    self.cursor.execute('SELECT device_id FROM cables WHERE device_id = ?', (device_id,))
                    if self.cursor.fetchone():
                        set_clause = ', '.join([f"{key} = ?" for key in cable_data.keys()])
                        cable_values = list(cable_data.values()) + [device_id]
                        self.cursor.execute(f'''
                            UPDATE cables
                            SET {set_clause}
                            WHERE device_id = ?
                        ''', cable_values)
                    else:
                        cable_values = list(cable_data.values())
                        placeholders = ', '.join(['?'] * len(cable_data))
                        fields = ', '.join(cable_data.keys())
                        self.cursor.execute(f'''
                            INSERT INTO cables (device_id, {fields})
                            VALUES (?, {placeholders})
                        ''', [device_id] + cable_values)
            
            self.log_history(device_id, "Обновление", "Обновлена информация об устройстве")
            self.conn.commit()
            return True
        except Exception as e:
            logger.error(f"Error updating device: {e}")
            return False
    
    def delete_device(self, device_id: int) -> bool:
        """Удаление устройства"""
        try:
            device = self.get_device_by_id(device_id)
            if device:
                self.cursor.execute('DELETE FROM devices WHERE id = ?', (device_id,))
                self.log_history(device_id, "Удаление", f"Удалено устройство {device['serial_number']}")
                self.conn.commit()
                return True
            return False
        except Exception as e:
            logger.error(f"Error deleting device: {e}")
            return False
    
    def get_device_by_id(self, device_id: int) -> Optional[Dict[str, Any]]:
        """Получение устройства по ID"""
        self.cursor.execute('''
            SELECT d.*, dt.type_name AS device_type, c.cable_type, c.length_meters,
                   c.connector_from, c.connector_to, c.color
            FROM devices d
            LEFT JOIN device_types dt ON d.device_type_id = dt.id
            LEFT JOIN cables c ON d.id = c.device_id
            WHERE d.id = ?
        ''', (device_id,))

        row = self.cursor.fetchone()
        if row:
            return self.row_to_dict(row)
        return None

    def get_all_devices(self) -> List[Dict[str, Any]]:
        """Получение всех устройств"""
        self.cursor.execute('''
            SELECT d.*, dt.type_name AS device_type, c.cable_type, c.length_meters,
                   c.connector_from, c.connector_to, c.color
            FROM devices d
            LEFT JOIN device_types dt ON d.device_type_id = dt.id
            LEFT JOIN cables c ON d.id = c.device_id
            ORDER BY d.last_updated DESC
        ''')
        return [self.row_to_dict(row) for row in self.cursor.fetchall()]

    def get_devices_paginated(self, skip: int = 0, limit: int = 20, sort_by: str = 'last_updated', sort_order: str = 'DESC') -> List[Dict[str, Any]]:
        """
        Получение устройств с пагинацией и сортировкой на уровне БД
        
        Оптимизация:
        - Пагинация на уровне SQL (LIMIT/OFFSET)
        - Сортировка на уровне БД с использованием индексов
        - Выборка только нужных данных
        """
        # Разрешенные поля для сортировки (защита от SQL инъекций)
        allowed_sort_fields = {
            'id': 'd.id',
            'serial_number': 'd.serial_number',
            'device_type': 'dt.type_name',
            'model': 'd.model',
            'price': 'd.price',
            'purchase_date': 'd.purchase_date',
            'warranty_until': 'd.warranty_until',
            'status': 'd.status',
            'operational_status': 'd.operational_status',
            'last_updated': 'd.last_updated',
            'inventory_number': 'd.inventory_number',
            'current_user': 'd.current_user',
            'room_number': 'd.room_number',
        }
        
        sort_field = allowed_sort_fields.get(sort_by, 'd.last_updated')
        order = 'ASC' if sort_order.upper() == 'ASC' else 'DESC'
        
        query = f'''
            SELECT d.*, dt.type_name AS device_type, c.cable_type, c.length_meters,
                   c.connector_from, c.connector_to, c.color
            FROM devices d
            LEFT JOIN device_types dt ON d.device_type_id = dt.id
            LEFT JOIN cables c ON d.id = c.device_id
            ORDER BY {sort_field} {order}
            LIMIT ? OFFSET ?
        '''
        
        self.cursor.execute(query, (limit, skip))
        return [self.row_to_dict(row) for row in self.cursor.fetchall()]

    def get_devices_count(self) -> int:
        """Получение общего количества устройств"""
        self.cursor.execute('SELECT COUNT(*) FROM devices')
        return self.cursor.fetchone()[0]

    def get_devices_with_expiring_warranty(self, days: int = 30, skip: int = 0, limit: int = 100) -> List[Dict[str, Any]]:
        """
        Получение устройств с истекающей или истекшей гарантией
        
        Оптимизация:
        - Фильтрация на уровне SQL
        - Использует индекс warranty_until
        """
        from datetime import datetime, timedelta
        
        threshold_date = (datetime.now() + timedelta(days=days)).strftime('%Y-%m-%d')
        
        query = '''
            SELECT d.*, dt.type_name AS device_type, c.cable_type, c.length_meters,
                   c.connector_from, c.connector_to, c.color
            FROM devices d
            LEFT JOIN device_types dt ON d.device_type_id = dt.id
            LEFT JOIN cables c ON d.id = c.device_id
            WHERE d.warranty_until IS NOT NULL
              AND d.warranty_until != ''
              AND d.warranty_until <= ?
            ORDER BY d.warranty_until ASC
            LIMIT ? OFFSET ?
        '''
        
        self.cursor.execute(query, (threshold_date, limit, skip))
        return [self.row_to_dict(row) for row in self.cursor.fetchall()]

    def get_expiring_warranty_count(self, days: int = 30) -> int:
        """Получение количества устройств с истекающей гарантией"""
        from datetime import datetime, timedelta
        
        threshold_date = (datetime.now() + timedelta(days=days)).strftime('%Y-%m-%d')
        
        self.cursor.execute('''
            SELECT COUNT(*)
            FROM devices
            WHERE warranty_until IS NOT NULL
              AND warranty_until != ''
              AND warranty_until <= ?
        ''', (threshold_date,))
        
        return self.cursor.fetchone()[0]

    def search_devices(self, skip: int = 0, limit: int = 100, **filters) -> List[Dict[str, Any]]:
        """
        Поиск устройств по критериям с оптимизированным SQL запросом
        """
        # Базовый запрос с JOIN
        query = '''
            SELECT d.*, dt.type_name AS device_type, c.cable_type, c.length_meters,
                   c.connector_from, c.connector_to, c.color
            FROM devices d
            LEFT JOIN device_types dt ON d.device_type_id = dt.id
            LEFT JOIN cables c ON d.id = c.device_id
            WHERE 1=1
        '''
        params = []

        print(f"=== DB SEARCH DEBUG ===")
        print(f"Filters: {filters}")

        # Статус (точное совпадение)
        if 'status' in filters and filters['status']:
            query += ' AND d.status = ?'
            params.append(filters['status'].strip())
            print(f"Adding status filter: '{filters['status'].strip()}'")

        # Операционный статус (точное совпадение)
        if 'operational_status' in filters and filters['operational_status']:
            query += ' AND d.operational_status = ?'
            params.append(filters['operational_status'].strip())
            print(f"Adding operational_status filter: '{filters['operational_status'].strip()}'")

        # Тип устройства (частичное совпадение) - используем индекс
        if 'device_type' in filters and filters['device_type']:
            query += ' AND LOWER(dt.type_name) LIKE ?'
            params.append(f"%{filters['device_type'].strip().lower()}%")

        # Серийный номер (частичное совпадение) - используем индекс
        if 'serial_number' in filters and filters['serial_number']:
            query += ' AND LOWER(d.serial_number) LIKE ?'
            params.append(f"%{filters['serial_number'].strip().lower()}%")

        # Номер помещения (частичное совпадение) - используем индекс
        if 'room_number' in filters and filters['room_number']:
            query += ' AND LOWER(d.room_number) LIKE ?'
            params.append(f"%{filters['room_number'].strip().lower()}%")

        # Текущий пользователь (частичное совпадение) - используем индекс
        if 'current_user' in filters and filters['current_user']:
            query += ' AND LOWER(d.current_user) LIKE ?'
            params.append(f"%{filters['current_user'].strip().lower()}%")

        # Материально ответственное лицо (частичное совпадение) - используем индекс
        if 'material_responsible' in filters and filters['material_responsible']:
            query += ' AND LOWER(d.material_responsible) LIKE ?'
            params.append(f"%{filters['material_responsible'].strip().lower()}%")

        # Инвентарный номер (частичное совпадение) - используем индекс
        if 'inventory_number' in filters and filters['inventory_number']:
            query += ' AND LOWER(d.inventory_number) LIKE ?'
            params.append(f"%{filters['inventory_number'].strip().lower()}%")

        # Модель (частичное совпадение) - используем индекс
        if 'model' in filters and filters['model']:
            query += ' AND LOWER(d.model) LIKE ?'
            params.append(f"%{filters['model'].strip().lower()}%")

        # Производитель (частичное совпадение) - используем индекс
        if 'manufacturer' in filters and filters['manufacturer']:
            query += ' AND LOWER(d.manufacturer) LIKE ?'
            params.append(f"%{filters['manufacturer'].strip().lower()}%")

        # Добавляем сортировку и пагинацию
        query += ' ORDER BY d.last_updated DESC LIMIT ? OFFSET ?'
        params.extend([limit, skip])

        try:
            self.cursor.execute(query, params)
            return [self.row_to_dict(row) for row in self.cursor.fetchall()]
        except Exception as e:
            logger.error(f"Error in search_devices: {e}")
            # Fallback: возвращаем пустой список при ошибке
            return []
    
    def log_history(self, device_id: int, action: str, details: str, changed_by: str = "API"):
        """Логирование истории устройства"""
        self.cursor.execute('''
            INSERT INTO history (device_id, action, details, changed_by)
            VALUES (?, ?, ?, ?)
        ''', (device_id, action, details, changed_by))
        self.conn.commit()
    
    def get_history(self, device_id: int) -> List[Dict[str, Any]]:
        """Получение истории устройства"""
        self.cursor.execute('''
            SELECT id, device_id, action, details, changed_by, changed_date
            FROM history
            WHERE device_id = ?
            ORDER BY changed_date DESC
        ''', (device_id,))
        
        return [
            {
                'id': row[0], 'device_id': row[1], 'action': row[2],
                'details': row[3], 'changed_by': row[4], 'changed_date': row[5]
            }
            for row in self.cursor.fetchall()
        ]
    
    # ==================== Комплекты ====================
    
    def get_all_kits(self) -> List[Dict[str, Any]]:
        """Получение всех комплектов"""
        self.cursor.execute('''
            SELECT k.id, k.name, k.description, k.kit_template_id, kt.name as template_name,
                   COUNT(kd.id) as device_count, k.created_date, k.last_updated, k.created_by
            FROM kits k
            LEFT JOIN kit_templates kt ON k.kit_template_id = kt.id
            LEFT JOIN kit_devices kd ON k.id = kd.kit_id
            GROUP BY k.id
            ORDER BY k.last_updated DESC
        ''')
        
        return [
            {
                'id': row[0], 'name': row[1], 'description': row[2],
                'kit_template_id': row[3], 'template_name': row[4],
                'device_count': row[5], 'created_date': row[6],
                'last_updated': row[7], 'created_by': row[8]
            }
            for row in self.cursor.fetchall()
        ]
    
    def get_kit_by_id(self, kit_id: int) -> Optional[Dict[str, Any]]:
        """Получение комплекта по ID"""
        self.cursor.execute('''
            SELECT k.id, k.name, k.description, k.kit_template_id, kt.name as template_name,
                   k.created_date, k.last_updated, k.created_by
            FROM kits k
            LEFT JOIN kit_templates kt ON k.kit_template_id = kt.id
            WHERE k.id = ?
        ''', (kit_id,))
        
        row = self.cursor.fetchone()
        if not row:
            return None
        
        kit = {
            'id': row[0], 'name': row[1], 'description': row[2],
            'kit_template_id': row[3], 'template_name': row[4],
            'created_date': row[5], 'last_updated': row[6], 'created_by': row[7]
        }
        
        # Получаем устройства с полной информацией
        self.cursor.execute('''
            SELECT kd.id, kd.device_id, kd.quantity, 
                   d.serial_number, d.model, d.inventory_number,
                   d.device_type_id, dt.type_name as device_type,
                   d.price, d.precious_metals_content,
                   d.status, d.operational_status
            FROM kit_devices kd
            JOIN devices d ON kd.device_id = d.id
            LEFT JOIN device_types dt ON d.device_type_id = dt.id
            WHERE kd.kit_id = ?
        ''', (kit_id,))
        kit['devices'] = [
            {
                'kit_device_id': r[0], 'device_id': r[1], 'quantity': r[2],
                'serial_number': r[3], 'model': r[4], 'inventory_number': r[5],
                'device_type_id': r[6], 'device_type': r[7],
                'price': r[8], 'precious_metals_content': r[9],
                'status': r[10], 'operational_status': r[11]
            }
            for r in self.cursor.fetchall()
        ]
        
        # Получаем документы
        self.cursor.execute('''
            SELECT kd.id, kd.document_id, d.name, d.description
            FROM kits_documents kd
            JOIN kit_documents d ON kd.document_id = d.id
            WHERE kd.kit_id = ?
        ''', (kit_id,))
        kit['documents'] = [
            {'kit_document_id': r[0], 'document_id': r[1], 'name': r[2], 'description': r[3]}
            for r in self.cursor.fetchall()
        ]

        return kit
    
    def add_kit(self, data: Dict[str, Any]) -> Optional[int]:
        """Добавление комплекта"""
        try:
            # Начинаем транзакцию
            self.cursor.execute('BEGIN')

            self.cursor.execute('''
                INSERT INTO kits (name, description, kit_template_id, created_by)
                VALUES (?, ?, ?, ?)
            ''', (data.get('name'), data.get('description'), data.get('kit_template_id'), data.get('created_by', 'System')))
            kit_id = self.cursor.lastrowid

            # Добавляем устройства в комплект если есть
            devices = data.get('devices', [])
            for device_item in devices:
                device_id = device_item.get('device_id')
                quantity = device_item.get('quantity', 1)
                if device_id:
                    self.cursor.execute('''
                        INSERT INTO kit_devices (kit_id, device_id, quantity)
                        VALUES (?, ?, ?)
                    ''', (kit_id, device_id, quantity))

            # Добавляем документы в комплект если есть
            documents = data.get('documents', [])
            for doc_item in documents:
                doc_id = doc_item.get('document_id') or doc_item.get('id')
                if doc_id:
                    self.cursor.execute('''
                        INSERT INTO kits_documents (kit_id, document_id)
                        VALUES (?, ?)
                    ''', (kit_id, doc_id))

            # Фиксируем транзакцию
            self.conn.commit()
            return kit_id
        except Exception as e:
            # Откат транзакции при ошибке
            self.conn.rollback()
            logger.error(f"Error adding kit: {e}")
            return None
    
    def update_kit(self, kit_id: int, data: Dict[str, Any]) -> bool:
        """Обновление комплекта"""
        try:
            fields = []
            values = []
            for k, v in data.items():
                if v is not None and k not in ['id', 'devices', 'documents']:
                    fields.append(f"{k} = ?")
                    values.append(v)

            if fields:
                values.append(kit_id)
                self.cursor.execute(f'''
                    UPDATE kits
                    SET {', '.join(fields)}, last_updated = CURRENT_TIMESTAMP
                    WHERE id = ?
                ''', values)
                self.conn.commit()
            return True
        except Exception as e:
            logger.error(f"Error updating kit: {e}")
            return False

    def add_device_to_kit(self, kit_id: int, device_id: int, quantity: int = 1) -> bool:
        """Добавление устройства в комплект"""
        try:
            self.cursor.execute('''
                INSERT INTO kit_devices (kit_id, device_id, quantity)
                VALUES (?, ?, ?)
                ON CONFLICT(kit_id, device_id) DO UPDATE SET quantity = excluded.quantity
            ''', (kit_id, device_id, quantity))
            self.conn.commit()
            return True
        except Exception as e:
            logger.error(f"Error adding device to kit: {e}")
            return False

    def remove_device_from_kit(self, kit_id: int, device_id: int) -> bool:
        """Удаление устройства из комплекта"""
        try:
            self.cursor.execute('DELETE FROM kit_devices WHERE kit_id = ? AND device_id = ?',
                              (kit_id, device_id))
            self.conn.commit()
            return True
        except Exception as e:
            logger.error(f"Error removing device from kit: {e}")
            return False
    
    def delete_kit(self, kit_id: int) -> bool:
        """Удаление комплекта"""
        try:
            self.cursor.execute('DELETE FROM kits WHERE id = ?', (kit_id,))
            self.conn.commit()
            return True
        except Exception as e:
            logger.error(f"Error deleting kit: {e}")
            return False

    # ==================== Документы комплектов ====================

    def get_kit_documents(self) -> List[Dict[str, Any]]:
        """Получение списка всех документов"""
        self.cursor.execute('''
            SELECT id, name, description, created_date
            FROM kit_documents
            ORDER BY name
        ''')
        return [
            {'id': row[0], 'name': row[1], 'description': row[2], 'created_date': row[3]}
            for row in self.cursor.fetchall()
        ]

    def add_kit_document(self, name: str, description: str = None) -> Optional[int]:
        """Добавление документа"""
        try:
            self.cursor.execute('''
                INSERT INTO kit_documents (name, description)
                VALUES (?, ?)
            ''', (name, description))
            self.conn.commit()
            return self.cursor.lastrowid
        except sqlite3.IntegrityError:
            return None

    def update_kit_document(self, document_id: int, name: str = None, description: str = None) -> bool:
        """Обновление документа"""
        try:
            fields = []
            values = []
            if name is not None:
                fields.append('name = ?')
                values.append(name)
            if description is not None:
                fields.append('description = ?')
                values.append(description)
            
            if not fields:
                return False
            
            values.append(document_id)
            self.cursor.execute(f'''
                UPDATE kit_documents
                SET {', '.join(fields)}
                WHERE id = ?
            ''', values)
            self.conn.commit()
            return self.cursor.rowcount > 0
        except Exception as e:
            logger.error(f"Error updating kit document: {e}")
            return False

    def delete_kit_document(self, document_id: int) -> bool:
        """Удаление документа"""
        try:
            self.cursor.execute('DELETE FROM kit_documents WHERE id = ?', (document_id,))
            self.conn.commit()
            return True
        except Exception as e:
            logger.error(f"Error deleting kit document: {e}")
            return False

    def add_document_to_kit(self, kit_id: int, document_id: int) -> bool:
        """Добавление документа в комплект"""
        try:
            self.cursor.execute('''
                INSERT INTO kits_documents (kit_id, document_id)
                VALUES (?, ?)
                ON CONFLICT(kit_id, document_id) DO NOTHING
            ''', (kit_id, document_id))
            self.conn.commit()
            return True
        except Exception as e:
            logger.error(f"Error adding document to kit: {e}")
            return False

    def remove_document_from_kit(self, kit_id: int, document_id: int) -> bool:
        """Удаление документа из комплекта"""
        try:
            self.cursor.execute('DELETE FROM kits_documents WHERE kit_id = ? AND document_id = ?', 
                              (kit_id, document_id))
            self.conn.commit()
            return True
        except Exception as e:
            logger.error(f"Error removing document from kit: {e}")
            return False
    
    def get_kits_statistics(self) -> Dict[str, Any]:
        """Статистика по комплектам"""
        self.cursor.execute('SELECT COUNT(*) FROM kits')
        total = self.cursor.fetchone()[0]

        # Считаем только устройства в СУЩЕСТВУЮЩИХ комплектах
        self.cursor.execute('''
            SELECT COUNT(*) FROM kit_devices kd
            INNER JOIN kits k ON kd.kit_id = k.id
        ''')
        total_devices = self.cursor.fetchone()[0]

        # Считаем просроченное ТО по дате (а не по флагу is_overdue)
        self.cursor.execute('''
            SELECT COUNT(*) FROM kit_maintenance 
            WHERE next_maintenance_date IS NOT NULL 
            AND next_maintenance_date != '' 
            AND date(next_maintenance_date) < date('now')
        ''')
        overdue = self.cursor.fetchone()[0]

        # Считаем комплекты с устройствами (только существующие комплекты)
        self.cursor.execute('''
            SELECT COUNT(DISTINCT k.id) FROM kits k
            INNER JOIN kit_devices kd ON k.id = kd.kit_id
        ''')
        kits_with_devices = self.cursor.fetchone()[0]

        kits_without_devices = total - kits_with_devices

        # Статистика по типам устройств в комплектах (уникальные устройства)
        self.cursor.execute('''
            SELECT dt.type_name, COUNT(DISTINCT kd.device_id)
            FROM kit_devices kd
            JOIN devices d ON kd.device_id = d.id
            LEFT JOIN device_types dt ON d.device_type_id = dt.id
            GROUP BY dt.type_name
        ''')
        devices_by_type = {row[0]: row[1] for row in self.cursor.fetchall() if row[0]}

        # Статистика по статусам устройств в комплектах (уникальные устройства)
        self.cursor.execute('''
            SELECT d.status, COUNT(DISTINCT kd.device_id)
            FROM kit_devices kd
            JOIN devices d ON kd.device_id = d.id
            WHERE d.status IS NOT NULL AND d.status != ''
            GROUP BY d.status
        ''')
        devices_by_status = {row[0]: row[1] for row in self.cursor.fetchall()}

        # Статистика по операционным статусам в комплектах (уникальные устройства)
        self.cursor.execute('''
            SELECT d.operational_status, COUNT(DISTINCT kd.device_id)
            FROM kit_devices kd
            JOIN devices d ON kd.device_id = d.id
            WHERE d.operational_status IS NOT NULL AND d.operational_status != ''
            GROUP BY d.operational_status
        ''')
        devices_by_operational = {row[0]: row[1] for row in self.cursor.fetchall()}

        # Среднее количество устройств на комплект (с устройствами)
        avg_devices = round(total_devices / kits_with_devices, 2) if kits_with_devices > 0 else 0

        # Комплект с наибольшим количеством устройств (считаем уникальные device_id)
        self.cursor.execute('''
            SELECT k.name, COUNT(kd.device_id) as device_count
            FROM kits k
            JOIN kit_devices kd ON k.id = kd.kit_id
            GROUP BY k.id, k.name
            ORDER BY device_count DESC
            LIMIT 1
        ''')
        largest_kit_row = self.cursor.fetchone()
        largest_kit = {'name': largest_kit_row[0], 'device_count': largest_kit_row[1]} if largest_kit_row else None

        return {
            'total_kits': total,
            'total_devices_in_kits': total_devices,
            'overdue_maintenance': overdue,
            'kits_with_devices': kits_with_devices,
            'kits_without_devices': kits_without_devices,
            'average_devices_per_kit': avg_devices,
            'largest_kit': largest_kit,
            'devices_by_type': devices_by_type,
            'devices_by_status': devices_by_status,
            'devices_by_operational_status': devices_by_operational
        }
    
    def get_overdue_maintenance(self) -> List[Dict[str, Any]]:
        """Получение комплектов с просроченным ТО"""
        self.cursor.execute('''
            SELECT k.id, k.name, km.next_maintenance_date, km.maintenance_interval
            FROM kits k
            JOIN kit_maintenance km ON k.id = km.kit_id
            WHERE km.next_maintenance_date IS NOT NULL 
            AND km.next_maintenance_date != '' 
            AND date(km.next_maintenance_date) < date('now')
        ''')
        return [
            {'id': r[0], 'name': r[1], 'next_maintenance_date': r[2], 'maintenance_interval': r[3]}
            for r in self.cursor.fetchall()
        ]

    # ==================== ТО комплектов ====================

    def get_kit_maintenance(self, kit_id: int) -> Optional[Dict[str, Any]]:
        """Получение информации о ТО комплекта"""
        self.cursor.execute('''
            SELECT id, kit_id, maintenance_interval, last_maintenance_date, 
                   next_maintenance_date, is_overdue, notes
            FROM kit_maintenance
            WHERE kit_id = ?
        ''', (kit_id,))
        row = self.cursor.fetchone()
        if row:
            return {
                'id': row[0], 'kit_id': row[1], 'maintenance_interval': row[2],
                'last_maintenance_date': row[3], 'next_maintenance_date': row[4],
                'is_overdue': row[5], 'notes': row[6]
            }
        return None

    def create_kit_maintenance(self, kit_id: int, maintenance_interval: str = 'Ежеквартально',
                                next_maintenance_date: str = None, notes: str = None) -> Optional[int]:
        """Создание записи о ТО для комплекта"""
        try:
            self.cursor.execute('''
                INSERT INTO kit_maintenance (kit_id, maintenance_interval, next_maintenance_date, notes)
                VALUES (?, ?, ?, ?)
            ''', (kit_id, maintenance_interval, next_maintenance_date, notes))
            self.conn.commit()
            return self.cursor.lastrowid
        except sqlite3.IntegrityError:
            return None

    def update_kit_maintenance(self, kit_id: int, **kwargs) -> bool:
        """Обновление записи о ТО для комплекта"""
        try:
            fields = []
            values = []
            for key, value in kwargs.items():
                if key in ['maintenance_interval', 'last_maintenance_date', 
                          'next_maintenance_date', 'is_overdue', 'notes']:
                    fields.append(f'{key} = ?')
                    values.append(value)
            
            if not fields:
                return False
            
            values.append(kit_id)
            query = f"UPDATE kit_maintenance SET {', '.join(fields)}, last_updated = CURRENT_TIMESTAMP WHERE kit_id = ?"
            self.cursor.execute(query, values)
            self.conn.commit()
            return self.cursor.rowcount > 0
        except Exception as e:
            logger.error(f"Error updating kit maintenance: {e}")
            return False

    def complete_kit_maintenance(self, kit_id: int, performed_by: str = None, 
                                  notes: str = None) -> bool:
        """Завершение ТО комплекта"""
        try:
            # Получаем текущую дату ТО
            self.cursor.execute('SELECT next_maintenance_date FROM kit_maintenance WHERE kit_id = ?', (kit_id,))
            row = self.cursor.fetchone()
            if not row:
                return False
            
            next_date = row[0]
            
            # Обновляем даты
            today = datetime.now().strftime('%Y-%m-%d')
            self.cursor.execute('''
                UPDATE kit_maintenance 
                SET last_maintenance_date = ?, next_maintenance_date = ?, is_overdue = 0,
                    last_updated = CURRENT_TIMESTAMP
                WHERE kit_id = ?
            ''', (today, next_date, kit_id))
            
            # Добавляем запись в лог
            self.cursor.execute('''
                INSERT INTO kit_maintenance_logs (kit_id, maintenance_date, performed_by, notes)
                VALUES (?, ?, ?, ?)
            ''', (kit_id, today, performed_by, notes))
            
            self.conn.commit()
            return True
        except Exception as e:
            logger.error(f"Error completing kit maintenance: {e}")
            return False

    def get_maintenance_logs(self, kit_id: int) -> List[Dict[str, Any]]:
        """Получение логов ТО комплекта"""
        self.cursor.execute('''
            SELECT id, kit_id, maintenance_date, performed_by, notes, created_date
            FROM kit_maintenance_logs
            WHERE kit_id = ?
            ORDER BY maintenance_date DESC
        ''', (kit_id,))
        return [
            {
                'id': r[0], 'kit_id': r[1], 'maintenance_date': r[2],
                'performed_by': r[3], 'notes': r[4], 'created_date': r[5]
            }
            for r in self.cursor.fetchall()
        ]

    # ==================== Пользователи ====================
    
    def get_user_by_username(self, username: str) -> Optional[Dict[str, Any]]:
        """Получение пользователя по имени"""
        self.cursor.execute(
            'SELECT id, username, password, email, role, is_active, created_date FROM users WHERE username = ?',
            (username,)
        )
        row = self.cursor.fetchone()
        if row:
            return {
                'id': row[0], 'username': row[1], 'password': row[2],
                'email': row[3], 'role': row[4], 'is_active': row[5],
                'created_date': row[6]
            }
        return None
    
    def get_user_by_id(self, user_id: int) -> Optional[Dict[str, Any]]:
        """Получение пользователя по ID"""
        self.cursor.execute(
            'SELECT id, username, email, role, is_active, created_date FROM users WHERE id = ?',
            (user_id,)
        )
        row = self.cursor.fetchone()
        if row:
            return {
                'id': row[0], 'username': row[1], 'email': row[2],
                'role': row[3], 'is_active': row[4], 'created_date': row[5]
            }
        return None
    
    def create_user(self, username: str, password: str, email: Optional[str] = None, role: str = 'user') -> bool:
        """Создание пользователя"""
        try:
            self.cursor.execute(
                'INSERT INTO users (username, password, email, role) VALUES (?, ?, ?, ?)',
                (username, password, email, role)
            )
            self.conn.commit()
            return True
        except sqlite3.IntegrityError:
            return False
    
    def update_user_login(self, user_id: int) -> bool:
        """Обновление времени последнего входа"""
        try:
            self.cursor.execute('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?', (user_id,))
            self.conn.commit()
            return True
        except Exception:
            return False
    
    # ==================== Аудит ====================
    
    def log_audit(self, action_type: str, entity_type: str, entity_id: Optional[int],
                  user_id: Optional[int], username: Optional[str],
                  old_values: Optional[dict], new_values: Optional[dict],
                  ip_address: Optional[str] = None):
        """Логирование аудита"""
        try:
            self.cursor.execute('''
                INSERT INTO audit_logs 
                (action_type, entity_type, entity_id, user_id, username, old_values, new_values, ip_address)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ''', (
                action_type, entity_type, entity_id, user_id, username,
                json.dumps(old_values) if old_values else None,
                json.dumps(new_values) if new_values else None,
                ip_address
            ))
            self.conn.commit()
        except Exception as e:
            logger.error(f"Audit log error: {e}")
    
    def close(self):
        """Закрытие соединения с БД"""
        if self.conn:
            self.conn.commit()
            self.conn.close()
            self.conn = None
            self.cursor = None

    def get_connection(self):
        """Получение соединения - создаёт новое если закрыто"""
        if self.conn is None:
            self.conn = sqlite3.connect(self.db_path, check_same_thread=False)
            self.conn.row_factory = sqlite3.Row
            self.cursor = self.conn.cursor()
        return self.conn
