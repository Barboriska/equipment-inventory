import { useState } from 'react'

function HelpModal({ onClose }) {
  const [activeTab, setActiveTab] = useState('devices')

  const tabs = [
    { id: 'devices', label: '📱 Устройства', icon: '📱' },
    { id: 'kits', label: '📦 Комплекты', icon: '📦' },
    { id: 'documents', label: '📄 Документы', icon: '📄' },
    { id: 'maintenance', label: '🔧 ТО', icon: '🔧' },
    { id: 'search', label: '🔍 Поиск', icon: '🔍' },
    { id: 'export', label: '📤 Экспорт', icon: '📤' },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="dashboard-card z-10 max-w-5xl w-full p-6 animate-scale-in relative max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-start mb-6 flex-shrink-0">
          <div>
            <h3 className="text-2xl font-bold text-white">
              📖 Инструкция по использованию
            </h3>
            <p className="text-slate-400 text-sm mt-1">Руководство для начинающих пользователей</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-700 transition-colors text-slate-400"
          >
            ✕
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-4 overflow-x-auto flex-shrink-0 pb-2">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl font-medium whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? 'bg-blue-500 text-white shadow-lg'
                  : 'bg-slate-700/50 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="overflow-y-auto flex-1 pr-2">
          {activeTab === 'devices' && (
            <div className="space-y-4">
              <div className="p-4 bg-blue-900/20 border border-blue-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">➕ Как добавить устройство</h4>
                <ol className="text-slate-300 text-sm space-y-2 list-decimal list-inside">
                  <li>Перейдите в раздел <strong>"Устройства"</strong> в боковом меню</li>
                  <li>Нажмите кнопку <strong>"➕ Добавить устройство"</strong> в верхней части страницы</li>
                  <li>Заполните обязательные поля:
                    <ul className="ml-6 mt-1 text-slate-400 text-xs">
                      <li>• <strong>Серийный номер</strong> — уникальный идентификатор устройства</li>
                      <li>• <strong>Тип устройства</strong> — выберите из списка (Компьютер, Монитор, Принтер и т.д.)</li>
                    </ul>
                  </li>
                  <li>При желании заполните дополнительные поля:
                    <ul className="ml-6 mt-1 text-slate-400 text-xs">
                      <li>• Инвентарный номер</li>
                      <li>• Модель, производитель</li>
                      <li>• Характеристики (процессор, ОЗУ, ПЗУ)</li>
                      <li>• Дата покупки и срок службы</li>
                      <li>• Местоположение (кабинет, комната)</li>
                      <li>• Материально ответственное лицо</li>
                    </ul>
                  </li>
                  <li>Нажмите <strong>"Создать"</strong> для сохранения</li>
                </ol>
              </div>

              <div className="p-4 bg-green-900/20 border border-green-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">✏️ Как редактировать устройство</h4>
                <ol className="text-slate-300 text-sm space-y-2 list-decimal list-inside">
                  <li>В списке устройств нажмите на нужное устройство</li>
                  <li>Откроется страница с подробной информацией</li>
                  <li>Нажмите кнопку <strong>"✏️ Редактировать"</strong></li>
                  <li>Измените необходимые поля</li>
                  <li>Нажмите <strong>"Сохранить"</strong></li>
                </ol>
              </div>

              <div className="p-4 bg-purple-900/20 border border-purple-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">🗑️ Как удалить устройство</h4>
                <ol className="text-slate-300 text-sm space-y-2 list-decimal list-inside">
                  <li>Откройте устройство из списка</li>
                  <li>Нажмите кнопку <strong>"🗑️ Удалить"</strong> внизу страницы</li>
                  <li>Подтвердите удаление в диалоговом окне</li>
                </ol>
                <p className="text-yellow-400 text-xs mt-2">⚠️ Внимание: Удаление необратимо!</p>
              </div>

              <div className="p-4 bg-yellow-900/20 border border-yellow-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">📷 QR-код и бирка</h4>
                <p className="text-slate-300 text-sm">
                  На странице устройства можно сгенерировать:
                </p>
                <ul className="text-slate-300 text-sm mt-2 space-y-1">
                  <li>• <strong>QR-код</strong> — содержит ссылку на устройство, можно распечатать и наклеить</li>
                  <li>• <strong>Бирку</strong> — документ с информацией об устройстве для печати</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'kits' && (
            <div className="space-y-4">
              <div className="p-4 bg-blue-900/20 border border-blue-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">➕ Как создать комплект</h4>
                <ol className="text-slate-300 text-sm space-y-2 list-decimal list-inside">
                  <li>Перейдите в раздел <strong>"Комплекты"</strong> в боковом меню</li>
                  <li>Нажмите кнопку <strong>"➕ Создать комплект"</strong></li>
                  <li>Заполните основную информацию:
                    <ul className="ml-6 mt-1 text-slate-400 text-xs">
                      <li>• <strong>Название</strong> — например, "Рабочее место разработчика"</li>
                      <li>• <strong>Описание</strong> — краткое описание комплекта</li>
                    </ul>
                  </li>
                  <li>При необходимости настройте ТО (обслуживание):
                    <ul className="ml-6 mt-1 text-slate-400 text-xs">
                      <li>• Включите переключатель "Включить ТО"</li>
                      <li>• Выберите периодичность (ежемесячно, ежеквартально и т.д.)</li>
                    </ul>
                  </li>
                  <li>Добавьте устройства:
                    <ul className="ml-6 mt-1 text-slate-400 text-xs">
                      <li>• Отметьте нужные устройства галочками</li>
                      <li>• Укажите количество каждого устройства</li>
                    </ul>
                  </li>
                  <li>Добавьте документы (см. вкладку "Документы")</li>
                  <li>Нажмите <strong>"Создать комплект"</strong></li>
                </ol>
              </div>

              <div className="p-4 bg-green-900/20 border border-green-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">✏️ Как редактировать комплект</h4>
                <ol className="text-slate-300 text-sm space-y-2 list-decimal list-inside">
                  <li>Откройте комплект из списка</li>
                  <li>Нажмите кнопку <strong>"✏️ Редактировать"</strong></li>
                  <li>Измените название или описание</li>
                  <li>Добавьте или удалите устройства</li>
                  <li>Добавьте или удалите документы</li>
                  <li>Нажмите <strong>"Сохранить изменения"</strong></li>
                </ol>
              </div>

              <div className="p-4 bg-purple-900/20 border border-purple-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">📊 Статистика комплектов</h4>
                <p className="text-slate-300 text-sm">
                  В разделе <strong>"Статистика комплектов"</strong> отображается:
                </p>
                <ul className="text-slate-300 text-sm mt-2 space-y-1">
                  <li>• Общее количество комплектов</li>
                  <li>• Количество устройств в комплектах</li>
                  <li>• Просроченное ТО</li>
                  <li>• Распределение по типам устройств</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'documents' && (
            <div className="space-y-4">
              <div className="p-4 bg-blue-900/20 border border-blue-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">📄 Стандартные документы</h4>
                <p className="text-slate-300 text-sm mb-2">
                  В системе уже созданы стандартные документы:
                </p>
                <ul className="text-slate-300 text-sm space-y-1">
                  <li>• 📋 Ведомость комплектации</li>
                  <li>• 📑 Технический паспорт</li>
                  <li>• 📖 Руководство по эксплуатации</li>
                  <li>• ✅ Гарантийный талон</li>
                  <li>• 📝 Акт приёма-передачи</li>
                </ul>
              </div>

              <div className="p-4 bg-green-900/20 border border-green-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">➕ Как добавить новый документ при создании комплекта</h4>
                <ol className="text-slate-300 text-sm space-y-2 list-decimal list-inside">
                  <li>При создании комплекта найдите раздел "📄 Документы и ведомости в составе"</li>
                  <li>Нажмите кнопку <strong>"+ Добавить документ"</strong></li>
                  <li>Введите название документа (обязательно)</li>
                  <li>При желании добавьте описание</li>
                  <li>Нажмите <strong>"Добавить"</strong></li>
                  <li>Новый документ автоматически добавится в список и будет выбран</li>
                </ol>
              </div>

              <div className="p-4 bg-purple-900/20 border border-purple-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">✏️ Как редактировать документ</h4>
                <ol className="text-slate-300 text-sm space-y-2 list-decimal list-inside">
                  <li>При редактировании комплекта найдите нужный документ в списке</li>
                  <li>Нажмите кнопку <strong>"✎"</strong> (карандаш) рядом с документом</li>
                  <li>Измените название или описание</li>
                  <li>Нажмите <strong>"✓ Сохранить"</strong></li>
                </ol>
                <p className="text-yellow-400 text-xs mt-2">⚠️ Изменения применятся ко всем комплектам, где используется этот документ!</p>
              </div>

              <div className="p-4 bg-yellow-900/20 border border-yellow-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">🗑️ Как удалить документ</h4>
                <ol className="text-slate-300 text-sm space-y-2 list-decimal list-inside">
                  <li>При редактировании комплекта найдите нужный документ</li>
                  <li>Нажмите кнопку <strong>"🗑"</strong> (корзина)</li>
                  <li>Подтвердите удаление</li>
                </ol>
                <p className="text-red-400 text-xs mt-2">⚠️ Документ удаляется из системы полностью для всех комплектов!</p>
              </div>

              <div className="p-4 bg-indigo-900/20 border border-indigo-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">📋 Как выбрать документы в комплект</h4>
                <ol className="text-slate-300 text-sm space-y-2 list-decimal list-inside">
                  <li>При создании или редактировании комплекта найдите раздел "Документы"</li>
                  <li>Отметьте галочками нужные документы</li>
                  <li>Используйте кнопку <strong>"Выбрать все"</strong> для быстрого выбора</li>
                  <li>Нажмите <strong>"Создать"</strong> или <strong>"Сохранить"</strong></li>
                </ol>
              </div>
            </div>
          )}

          {activeTab === 'maintenance' && (
            <div className="space-y-4">
              <div className="p-4 bg-blue-900/20 border border-blue-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">🔧 Как настроить ТО для комплекта</h4>
                <ol className="text-slate-300 text-sm space-y-2 list-decimal list-inside">
                  <li>Откройте комплект или создайте новый</li>
                  <li>Включите переключатель <strong>"Включить ТО"</strong></li>
                  <li>Выберите периодичность:
                    <ul className="ml-6 mt-1 text-slate-400 text-xs">
                      <li>• Ежемесячно</li>
                      <li>• Раз в 2 месяца</li>
                      <li>• Ежеквартально (каждые 3 месяца)</li>
                      <li>• Раз в 6 месяцев</li>
                      <li>• Ежегодно</li>
                    </ul>
                  </li>
                  <li>Добавьте примечание (например, "Проверка кабелей, чистка")</li>
                  <li>Сохраните комплект</li>
                </ol>
              </div>

              <div className="p-4 bg-green-900/20 border border-green-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">✅ Как отметить выполнение ТО</h4>
                <ol className="text-slate-300 text-sm space-y-2 list-decimal list-inside">
                  <li>Откройте комплект</li>
                  <li>В разделе "Периодическое обслуживание (ТО)" нажмите кнопку <strong>"✅ Отметить выполнение ТО"</strong></li>
                  <li>Дата следующего ТО автоматически перенесётся на выбранный период</li>
                  <li>Запись о выполнении сохранится в журнале</li>
                </ol>
              </div>

              <div className="p-4 bg-yellow-900/20 border border-yellow-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">⚠️ Просроченное ТО</h4>
                <p className="text-slate-300 text-sm">
                  Если ТО просрочено:
                </p>
                <ul className="text-slate-300 text-sm mt-2 space-y-1">
                  <li>• Комплект отображается красным цветом в списке</li>
                  <li>• На колокольчике появляется красный бейдж</li>
                  <li>• При нажатии на колокольчик показывается в уведомлениях</li>
                </ul>
              </div>

              <div className="p-4 bg-purple-900/20 border border-purple-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">📜 Журнал ТО</h4>
                <p className="text-slate-300 text-sm">
                  Внизу страницы комплекта отображается журнал выполненных ТО:
                </p>
                <ul className="text-slate-300 text-sm mt-2 space-y-1">
                  <li>• Дата выполнения</li>
                  <li>• Кто выполнил</li>
                  <li>• Примечания</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'search' && (
            <div className="space-y-4">
              <div className="p-4 bg-blue-900/20 border border-blue-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">🔍 Поиск устройств</h4>
                <ol className="text-slate-300 text-sm space-y-2 list-decimal list-inside">
                  <li>Перейдите в раздел <strong>"Поиск"</strong></li>
                  <li>Введите критерии поиска:
                    <ul className="ml-6 mt-1 text-slate-400 text-xs">
                      <li>• Серийный номер (полный или часть)</li>
                      <li>• Инвентарный номер</li>
                      <li>• Тип устройства</li>
                      <li>• Статус</li>
                      <li>• Материально ответственное лицо</li>
                      <li>• Кабинет/комната</li>
                    </ul>
                  </li>
                  <li>Нажмите <strong>"Найти"</strong></li>
                  <li>Результаты отобразятся в таблице</li>
                </ol>
              </div>

              <div className="p-4 bg-green-900/20 border border-green-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">🔍 Поиск комплектов</h4>
                <p className="text-slate-300 text-sm">
                  В разделе "Комплекты" используйте:
                </p>
                <ul className="text-slate-300 text-sm mt-2 space-y-1">
                  <li>• <strong>Поиск по названию</strong> — фильтрация по названию комплекта</li>
                  <li>• <strong>Поиск по описанию</strong> — фильтрация по описанию</li>
                  <li>• <strong>Фильтр "Просроченное ТО"</strong> — показать только комплекты с просроченным ТО</li>
                </ul>
              </div>

              <div className="p-4 bg-purple-900/20 border border-purple-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">📊 Фильтры в списке устройств</h4>
                <p className="text-slate-300 text-sm">
                  В разделе "Устройства" доступны быстрые фильтры:
                </p>
                <ul className="text-slate-300 text-sm mt-2 space-y-1">
                  <li>• ⚠️ <strong>Истекающий срок службы</strong> — устройства с истекающим или истёкшим сроком службы</li>
                  <li>• 📋 <strong>По типу</strong> — фильтрация по типу устройства</li>
                  <li>• 📍 <strong>По статусу</strong> — по статусу устройства</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'export' && (
            <div className="space-y-4">
              <div className="p-4 bg-blue-900/20 border border-blue-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">📤 Экспорт данных</h4>
                <p className="text-slate-300 text-sm mb-2">
                  В разделе "Статистика" доступны кнопки экспорта:
                </p>
                <ul className="text-slate-300 text-sm space-y-2">
                  <li>
                    <strong>📊 CSV</strong> — выгрузка в формате CSV (открывается в Excel)
                    <br/><span className="text-xs text-slate-400">Универсальный формат для импорта в другие системы</span>
                  </li>
                  <li>
                    <strong>📄 JSON</strong> — выгрузка в формате JSON
                    <br/><span className="text-xs text-slate-400">Для программного использования</span>
                  </li>
                  <li>
                    <strong>📑 Excel</strong> — выгрузка в формате XLSX
                    <br/><span className="text-xs text-slate-400">Удобный формат для печати и отчётов</span>
                  </li>
                </ul>
              </div>

              <div className="p-4 bg-green-900/20 border border-green-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">📥 Импорт данных</h4>
                <ol className="text-slate-300 text-sm space-y-2 list-decimal list-inside">
                  <li>В разделе "Устройства" нажмите кнопку <strong>"📥 Импорт"</strong></li>
                  <li>Выберите формат файла (CSV, JSON, XLSX)</li>
                  <li>Загрузите файл с данными</li>
                  <li>Проверьте данные в предпросмотре</li>
                  <li>Нажмите <strong>"Импортировать"</strong></li>
                </ol>
              </div>

              <div className="p-4 bg-purple-900/20 border border-purple-700/30 rounded-xl">
                <h4 className="font-bold text-white mb-2">📋 Формат файла для импорта</h4>
                <p className="text-slate-300 text-sm mb-2">
                  Файл должен содержать следующие колонки:
                </p>
                <ul className="text-slate-300 text-sm space-y-1">
                  <li>• serial_number — серийный номер (обязательно)</li>
                  <li>• inventory_number — инвентарный номер</li>
                  <li>• device_type — тип устройства</li>
                  <li>• model — модель</li>
                  <li>• manufacturer — производитель</li>
                  <li>• и другие поля (опционально)</li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-4 pt-4 border-t border-slate-700 flex justify-between items-center flex-shrink-0">
          <p className="text-slate-400 text-sm">
            Версия системы: 2.0.0 | {new Date().getFullYear()}
          </p>
          <button
            onClick={onClose}
            className="btn-primary"
          >
            ✓ Закрыть инструкцию
          </button>
        </div>
      </div>
    </div>
  )
}

export default HelpModal
