# Equipment Inventory Frontend

React приложение (Vite) для управления инвентарем оборудования компании.

## 🚀 Быстрый старт

### 1. Установка зависимостей

```bash
npm install
```

### 2. Запуск development сервера

```bash
npm run dev
```

Приложение будет доступно на `http://localhost:3000`

### 3. Build для production

```bash
npm run build
```

Статичные файлы будут в папке `dist/`

### 4. Preview production build

```bash
npm run preview
```

## 📁 Структура проекта

```
src/
├── components/                      # React компоненты
│   ├── Navbar.jsx                  # Навигация
│   ├── DevicesList.jsx             # Список устройств с пагинацией
│   ├── DeviceDetail.jsx            # Просмотр деталей устройства
│   ├── DeviceCreate.jsx            # Форма создания устройства
│   ├── DeviceEdit.jsx              # Форма редактирования устройства
│   ├── SearchDevices.jsx           # Страница поиска/фильтрации
│   ├── Statistics.jsx              # Статистика и аналитика
│   └── NotFound.jsx                # Страница 404
├── api/
│   └── client.js                   # Axios клиент для API
├── App.jsx                          # Главный компонент приложения
├── main.jsx                         # Точка входа React приложения
└── index.css                        # Глобальные стили (Tailwind CSS)

index.html                           # HTML шаблон
vite.config.js                      # Конфигурация Vite
tailwind.config.js                  # Конфигурация Tailwind CSS
postcss.config.js                   # Конфигурация PostCSS
package.json                        # Зависимости проекта
```

## 🎨 Особенности интерфейса

### Страницы

1. **Главная страница** (`/devices`)
   - Список всех устройств
   - Пагинация
   - Быстрые действия (просмотр, редактирование, удаление)

2. **Создание устройства** (`/devices/create`)
   - Форма с полями для всех параметров
   - Валидация данных
   - Выбор типа устройства

3. **Просмотр деталей** (`/devices/:id`)
   - Полная информация об устройстве
   - История изменений
   - Кнопки редактирования и удаления

4. **Редактирование** (`/devices/:id/edit`)
   - Форма с предзаполненными данными
   - Частичное обновление

5. **Поиск** (`/search`)
   - Поиск по семи критериям
   - Таблица результатов
   - Быстрый переход к деталям

6. **Статистика** (`/statistics`)
   - Общее количество устройств
   - Графики по статусам
   - Графики по типам
   - Визуального представления
   - Экспорт в CSV/JSON

## 🔧 Технологический стек

| Пакет | Версия | Назначение |
|-------|--------|-----------|
| react | 18.2.0 | Библиотека для UI |
| react-dom | 18.2.0 | Рендеринг React в DOM |
| react-router-dom | 6.20.0 | Маршрутизация |
| axios | 1.6.0 | HTTP клиент |
| vite | 5.0.0 | Быстрый сборщик |
| tailwindcss | 3.3.0 | CSS фреймворк |

## 🔌 API интеграция

### Клиент конфигурация

В `src/api/client.js` установлен базовый URL API:
```javascript
const API_BASE_URL = 'http://localhost:8000/api'
```

Если ваш API находится на другом адресе, измените эту переменную.

### Available API Methods

```javascript
// Device Types
deviceTypesAPI.list()
deviceTypesAPI.create(data)

// Devices
devicesAPI.list(skip, limit)
devicesAPI.create(data)
devicesAPI.getById(id)
devicesAPI.update(id, data)
devicesAPI.delete(id)
devicesAPI.search(filters, skip, limit)
devicesAPI.getHistory(id)

// Statistics
statisticsAPI.get()

// Export
exportAPI.csv()
exportAPI.json()

// Health
healthAPI.check()
```

## 🎯 Статус управления

Frontend жестко интегрирован с OpenAPI спецификацией бэкэнда.

Поддерживаемые статусы:
- На складе
- Выдано
- В кабинете
- Списан
- Неисправен на складе
- Неисправен в кабинете
- В ремонте
- Резерв
- Временное хранение

Статусы исправности:
- Исправно
- Неисправно
- На проверке
- Неизвестно

## 🌐 Proxy конфигурация

Vite автоматически проксирует запросы к `/api` на `http://localhost:8000` (настроено в `vite.config.js`).

## 📦 Сборка для production

```bash
npm run build
```

Будет создана папка `dist/` с оптимизированными файлами для production.

### Развертывание статичных файлов

Вы можете раздавать файлы из папки `dist/` через:
- Nginx
- Apache
- GitHub Pages
- AWS S3
- Vercel
- Cloudflare Pages

## 🎨 Стилизация

Проект использует **Tailwind CSS** для стилизации. Основные цвета:
- Синий: `bg-blue-500`, `text-blue-600`
- Зеленый: `bg-green-500`, `text-green-600`
- Красный: `bg-red-500`, `text-red-600`
- Серый: `bg-gray-500`, `text-gray-600`

## 🔄 Загрузка состояния

При загрузке страницы приложение:
1. Проверяет связь с API
2. Показывает спиннер загрузки
3. Если API недоступен, показывает сообщение об ошибке
4. Позволяет пользователю повторить попытку

## 📱 Responsive Design

Интерфейс полностью адаптирован для мобильных устройств благодаря Tailwind CSS и встроенной сетке.

## 🚀 Environment Variables

Если нужны переменные окружения, создайте файл `.env`:

```env
VITE_API_URL=http://localhost:8000/api
```

И используйте в коде:
```javascript
const API_URL = import.meta.env.VITE_API_URL
```

## 🐛 Отладка

Для отладки используйте React Developer Tools браузера:
- [Chrome DevTools](https://developer.chrome.com/docs/devtools/)
- [Firefox Developer Tools](https://developer.mozilla.org/en-US/docs/Tools)

## 📄 Дополнительные ресурсы

- [React документация](https://react.dev/)
- [Vite документация](https://vitejs.dev/)
- [Tailwind CSS документация](https://tailwindcss.com/)
- [Axios документация](https://axios-http.com/)
- [React Router документация](https://reactrouter.com/)
