# 🖥️ Equipment Inventory System

**Профессиональная система управления инвентарем оборудования**

[![Python](https://img.shields.io/badge/Python-3.11-3776AB.svg?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.104-009688.svg?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18-61DAFB.svg?style=for-the-badge&logo=react&logoColor=black)](https://reactjs.org)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED.svg?style=for-the-badge&logo=docker&logoColor=white)](https://docker.com)
[![SQLite](https://img.shields.io/badge/SQLite-Optimized-003B57.svg?style=for-the-badge&logo=sqlite&logoColor=white)](https://sqlite.org)

---

## 📖 О проекте

**Equipment Inventory System** — это современное веб-приложение для полного учёта и управления оборудованием организации. Система позволяет отслеживать местоположение, статус, исправность и историю перемещений каждого устройства.

### 🎯 Решаемые задачи:

- ✅ **Учёт оборудования** — компьютеры, мониторы, принтеры, серверы, сетевое оборудование
- ✅ **Контроль местоположения** — точное указание кабинета и ответственного лица
- ✅ **Мониторинг исправности** — отслеживание рабочего состояния устройств
- ✅ **Управление гарантиями** — автоматические уведомления об истекающем сроке службы
- ✅ **Аудит операций** — полная история всех изменений
- ✅ **Комплекты оборудования** — создание наборов устройств с планированием ТО
- ✅ **Отчётность** — экспорт в CSV, JSON, Excel, печать бирок

---

## 🚀 Быстрый старт

### ⚡ Вариант 1: Docker (рекомендуется)

```bash
# Клонирование репозитория
git clone https://github.com/YOUR_USERNAME/equipment-inventory.git
cd equipment-inventory

# Запуск одной командой
docker-compose up -d

# Открыть в браузере
# http://localhost:8089
```

**Вход:** `admin` / `21099`

---

### 💻 Вариант 2: Локальная разработка

**Backend (порт 8000):**
```bash
cd backend
python -m venv venv
venv\Scripts\activate  # Windows
# или
source venv/bin/activate  # Linux/Mac

pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

**Frontend (порт 8089, в другом терминале):**
```bash
cd frontend
npm install
npm run dev
```

---

## 📸 Возможности системы

### 📊 Управление устройствами

| Функция | Описание |
|---------|----------|
| **CRUD операции** | Создание, чтение, обновление, удаление устройств |
| **Типы устройств** | 9 стандартных типов + пользовательские |
| **Статусы** | На складе, Выдано, В кабинете, В ремонте, Списан |
| **Исправность** | Исправно, Неисправно, На проверке, Неизвестно |
| **Гарантия** | Отслеживание срока службы с уведомлениями |
| **Характеристики** | Процессор, RAM, накопитель, цена, драгметаллы |

### 🔍 Поиск и фильтрация

- Поиск по серийному номеру
- Фильтрация по типу устройства
- Поиск по кабинету
- Фильтр по материально ответственному лицу
- **Фильтр по гарантии** — устройства с истекающим сроком службы

### 📈 Статистика и аналитика

```
Всего устройств: 42

По типам:
├─ Компьютер: 11
├─ Монитор: 6
├─ Принтер: 3
└─ ...

По статусам:
├─ На складе: 37
├─ Выдано: 2
└─ ...

Истекает гарантия (30 дней): 0
```

### 📦 Комплекты оборудования

- Создание наборов устройств
- Привязка документов (руководства, схемы)
- Планирование технического обслуживания
- Отслеживание просроченного ТО
- Статистика по комплектам

### 🏷️ Печать и экспорт

- **QR-коды** — генерация для каждого устройства
- **Бирки** — печать в формате DOCX
- **Экспорт** — CSV, JSON, Excel
- **Отчёты** — устройства с истекающей гарантией

---

## 🏗️ Архитектура

```
┌─────────────────────────────────────────┐
│      React Frontend (Port 8089)         │
│  • Управление инвентарем                │
│  • Поиск и фильтрация                   │
│  • Статистика и комплекты               │
│  • QR-коды и бирки                      │
└──────────────┬──────────────────────────┘
               │ HTTP/REST API
┌──────────────▼──────────────────────────┐
│      FastAPI Backend (Port 8000)        │
│  • REST API endpoints                   │
│  • JWT аутентификация                   │
│  • Аудит операций                       │
│  • Кэширование статистики               │
│  • Rate limiting                        │
└──────────────┬──────────────────────────┘
               │ SQLite
┌──────────────▼──────────────────────────┐
│         Database                        │
│  • devices, device_types                │
│  • kits, kit_devices                    │
│  • users, audit_logs                    │
│  • history, maintenance                 │
│  • 22 индекса для производительности    │
└─────────────────────────────────────────┘
```

---

## 📁 Структура проекта

```
equipment-inventory/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI приложение
│   │   ├── config.py            # Конфигурация
│   │   ├── database.py          # Работа с БД (оптимизировано)
│   │   ├── auth.py              # JWT аутентификация
│   │   ├── dependencies.py      # Dependency injection
│   │   ├── models.py            # Pydantic модели
│   │   ├── routes/
│   │   │   ├── auth.py          # /api/auth/*
│   │   │   ├── devices.py       # /api/devices/*
│   │   │   ├── kits.py          # /api/kits/*
│   │   │   └── export.py        # /api/export/*
│   │   └── services/
│   │       ├── statistics_service.py    # Кэширование
│   │       └── kits_statistics_service.py
│   ├── tests/
│   │   └── test_api.py          # Unit тесты
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── client.js        # API клиент (Axios)
│   │   ├── components/
│   │   │   ├── DevicesList.jsx  # Список устройств
│   │   │   ├── DeviceDetail.jsx # Детали устройства
│   │   │   ├── Statistics.jsx   # Статистика
│   │   │   ├── KitsList.jsx     # Комплекты
│   │   │   └── SearchDevices.jsx # Поиск
│   │   ├── context/
│   │   │   ├── RefreshContext.jsx
│   │   │   └── QueryContext.jsx # React Query
│   │   ├── utils/
│   │   │   ├── csvExport.js
│   │   │   └── warrantyHelper.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── docker-compose.yml
├── Dockerfile
├── .env.example
├── .gitignore
├── README.md
└── LICENSE
```

---

## 🔧 Технологический стек

### Backend
| Технология | Версия | Назначение |
|------------|--------|------------|
| **Python** | 3.11 | Язык программирования |
| **FastAPI** | 0.104 | Web фреймворк |
| **SQLite** | 3.x | База данных (с индексами) |
| **Pydantic** | 2.x | Валидация данных |
| **python-jose** | 3.x | JWT токены |
| **passlib** | 1.x | Хеширование паролей |
| **slowapi** | 0.1.x | Rate limiting |

### Frontend
| Технология | Версия | Назначение |
|------------|--------|------------|
| **React** | 18.x | UI библиотека |
| **React Router** | 6.x | Роутинг |
| **Axios** | 1.6.x | HTTP клиент |
| **React Query** | 5.x | Кэширование API |
| **Tailwind CSS** | 3.x | Стилизация |
| **Vite** | 5.x | Сборщик |

---

## 📊 API Документация

После запуска API документация доступна:

- **Swagger UI:** http://localhost:8000/docs
- **ReDoc:** http://localhost:8000/redoc

### Основные endpoints

#### Аутентификация
| Метод | Endpoint | Описание |
|-------|----------|----------|
| POST | `/api/auth/login` | Вход (username, password) → токен |
| GET | `/api/auth/me` | Текущий пользователь |

#### Устройства
| Метод | Endpoint | Описание |
|-------|----------|----------|
| GET | `/api/devices` | Список (пагинация, сортировка) |
| POST | `/api/devices` | Создать устройство |
| GET | `/api/devices/{id}` | Устройство по ID |
| PUT | `/api/devices/{id}` | Обновить |
| DELETE | `/api/devices/{id}` | Удалить |
| POST | `/api/devices/search` | Поиск по критериям |
| GET | `/api/devices/{id}/history` | История изменений |

#### Комплекты
| Метод | Endpoint | Описание |
|-------|----------|----------|
| GET | `/api/kits` | Список комплектов |
| POST | `/api/kits` | Создать комплект |
| GET | `/api/kits/{id}` | Комплект по ID |
| PUT | `/api/kits/{id}` | Обновить |
| DELETE | `/api/kits/{id}` | Удалить |
| GET | `/api/kits/statistics` | Статистика комплектов |
| GET | `/api/kits/maintenance/overdue` | Просроченное ТО |

#### Экспорт
| Метод | Endpoint | Описание |
|-------|----------|----------|
| GET | `/api/export/csv` | Экспорт в CSV |
| GET | `/api/export/json` | Экспорт в JSON |
| GET | `/api/export/excel` | Экспорт в Excel |

#### Система
| Метод | Endpoint | Описание |
|-------|----------|----------|
| GET | `/api/health` | Проверка здоровья API |
| GET | `/api/statistics` | Общая статистика |

---

## 🔒 Безопасность

| Функция | Описание |
|---------|----------|
| **JWT токены** | Истекающий срок действия (30 минут) |
| **Хеширование** | bcrypt (12 раундов) для паролей |
| **Rate limiting** | 10 запросов в секунду |
| **Аудит** | Логирование всех CRUD операций |
| **Role-based** | Разделение прав (admin/user) |
| **CORS** | Настройка разрешённых доменов |

**⚠️ Важно для production:**
```bash
# Измените в .env:
SECRET_KEY=<сгенерируйте случайную строку>
ADMIN_PASSWORD=<уникальный пароль>
IS_PRODUCTION=True
```

---

## 📈 Оптимизация производительности

### Версия 2.4.0

| Метрика | Улучшение |
|---------|-----------|
| Загрузка страницы | **64% быстрее** |
| Поиск устройств | **88% быстрее** |
| Пагинация | **81% быстрее** |
| Потребление памяти | **40% меньше** |
| Трафик (10 мин) | **~18 MB экономии** |

### Применённые оптимизации

**Backend:**
- ✅ 22 индекса SQLite для ускорения поиска
- ✅ SQL фильтрация вместо загрузки всех данных
- ✅ WAL режим для лучшей производительности
- ✅ Кэширование статистики (5 минут)

**Frontend:**
- ✅ React Query для кэширования API
- ✅ Code Splitting для роутов
- ✅ Мемоизация компонентов (useMemo/useCallback)
- ✅ Прямое подключение к API (без прокси)
- ✅ Оптимизированная Vite сборка

---

## 🧪 Тесты

```bash
cd backend
pip install pytest
pytest tests/ -v
```

**Покрытие тестами:**
- ✅ База данных (создание таблиц, индексы)
- ✅ Аутентификация (JWT, хеширование)
- ✅ CRUD операции с устройствами
- ✅ Поиск и фильтрация
- ✅ Статистика устройств и комплектов

---

## 🐳 Docker

### Сборка и запуск

```bash
# Сборка образа
docker-compose build

# Запуск
docker-compose up -d

# Просмотр логов
docker-compose logs -f

# Остановка
docker-compose down
```

### Переменные окружения

Скопируйте `.env.example` в `.env`:

```bash
# Server
PORT=8089
HOST=0.0.0.0

# Database
DATABASE_URL=sqlite:///equipment_inventory.db

# JWT
SECRET_KEY=your-secret-key-here
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# Admin
ADMIN_PASSWORD=21099

# CORS
CORS_ORIGINS=*

# Production
IS_PRODUCTION=False
```

---

## 📝 Обслуживание базы данных

### Оптимизация существующей БД

```bash
python optimize_db.py
```

**Что делает:**
- Создаёт 22 индекса для ускорения поиска
- Включает WAL режим
- Выполняет ANALYZE для оптимизации планов запросов

### Регулярное обслуживание

```bash
# Раз в месяц
sqlite3 equipment_inventory.db "VACUUM;"
sqlite3 equipment_inventory.db "ANALYZE;"
```

---

## 🤝 Вклад в проект

1. Fork репозиторий
2. Создайте ветку (`git checkout -b feature/AmazingFeature`)
3. Commit изменения (`git commit -m 'Add AmazingFeature'`)
4. Push в ветку (`git push origin feature/AmazingFeature`)
5. Откройте Pull Request

---

## 📄 Лицензия

MIT License — см. файл [LICENSE](LICENSE)

---

## 👥 Авторы

- **Щербаков Е.Е.**
- **Кузьмин Н.С.**
- **Перцуков М.И.**

2 отдел сл. "Р" г. Ставрополь, кабинет 729

---

## 📞 Контакты

По вопросам обращайтесь: [your-email@example.com](mailto:your-email@example.com)

---

## 🎯 Roadmap

- [ ] Мобильное приложение (React Native)
- [ ] Уведомления (Email, Telegram)
- [ ] Сканирование QR-кодов с телефона
- [ ] Расширенная аналитика (графики, диаграммы)
- [ ] Интеграция с 1С
- [ ] Мультиязычность

---

**⭐ Если проект полезен — поставьте звезду!**

---

<p align="center">
  <strong>Equipment Inventory System v2.4.0</strong><br>
  <em>Профессиональное управление инвентарем</em>
</p>
