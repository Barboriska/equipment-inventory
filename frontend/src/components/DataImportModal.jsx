import { useState, useEffect, useRef } from 'react'
import { importDevicesFromCSV, getCSVTemplate, downloadCSV } from '../utils/csvExport'

function DataImportModal({ isOpen, onClose, token, onImportSuccess }) {
  const [file, setFile] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [showDetails, setShowDetails] = useState(false)
  const [preview, setPreview] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [expandAll, setExpandAll] = useState(false)
  const resultRef = useRef(null)

  // Эффект для вызова callback при успешном импорте
  useEffect(() => {
    if (result && onImportSuccess) {
      onImportSuccess()
    }
  }, [result, onImportSuccess])

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0]
    if (selectedFile && selectedFile.name.endsWith('.csv')) {
      setFile(selectedFile)
      setError('')
      setPreview(null)
      setShowPreview(false)
      // Автоматически показываем превью при выборе файла
      generatePreview(selectedFile)
    } else {
      setError('Пожалуйста, выберите CSV файл')
      setFile(null)
      setPreview(null)
    }
  }

  const generatePreview = async (csvFile) => {
    try {
      setIsLoading(true)
      const text = await csvFile.text()
      
      // Функция для правильного парсирования CSV с поддержкой кавычек
      const parseCSVLine = (line) => {
        const result = []
        let current = ''
        let insideQuotes = false
        
        for (let i = 0; i < line.length; i++) {
          const char = line[i]
          const nextChar = line[i + 1]
          
          if (char === '"') {
            if (insideQuotes && nextChar === '"') {
              // Экранированная кавычка
              current += '"'
              i++
            } else {
              // Открытие/закрытие кавычек
              insideQuotes = !insideQuotes
            }
          } else if (char === ',' && !insideQuotes) {
            // Разделитель
            result.push(current.trim())
            current = ''
          } else {
            current += char
          }
        }
        
        result.push(current.trim())
        return result
      }

      // Функция для нормализации серийного номера
      const normalizeSerialNumber = (serial) => {
        return serial ? serial.trim().toUpperCase().replace(/\s+/g, ' ') : ''
      }
      
      // Парсируем CSV
      const lines = text.split('\n').filter(line => line.trim())
      if (lines.length < 2) {
        setError('CSV файл пуст или содержит только заголовок')
        setIsLoading(false)
        return
      }

      const headerLine = parseCSVLine(lines[0])
      const headers = headerLine.map(h => h.toLowerCase().trim())
      
      const requiredFields = ['serial_number', 'device_type']
      const missingFields = requiredFields.filter(field => !headers.includes(field))
      
      if (missingFields.length > 0) {
        setError(`Отсутствуют обязательные поля: ${missingFields.join(', ')}`)
        setIsLoading(false)
        return
      }

      // Получаем список существующих устройств (используем новый API с limit=1000)
      // Для получения всех устройств делаем несколько запросов если нужно
      const allDevices = []
      const batchSize = 1000
      let skip = 0
      
      while (true) {
        const devicesResponse = await fetch(`/api/devices?skip=${skip}&limit=${batchSize}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        })
        const batch = await devicesResponse.json()
        allDevices.push(...batch)
        
        if (batch.length < batchSize) break
        skip += batchSize
      }
      
      const existingDevices = Array.isArray(allDevices) ? allDevices : (allDevices.devices || [])
      
      console.log('[DataImportModal] Fetched', existingDevices.length, 'existing devices')
      console.log('[DataImportModal] Type of devices array:', Array.isArray(existingDevices))
      
      // ОТЛАДКА: показываем первое устройство полностью
      if (existingDevices.length > 0) {
        const firstDevice = existingDevices[0]
        console.log('[DEBUG FULL] First device all keys:', Object.keys(firstDevice))
        console.log('[DEBUG FULL] First device all values:', JSON.stringify(firstDevice, null, 2))
      }
      
      // Создаем Map для отзыва нормализованный -> сырой
      const normalizedToRaw = {}
      
      // Нормализуем серийные номера существующих устройств
      const existingSerialNumbers = new Set(existingDevices.map(d => {
        const normalized = normalizeSerialNumber(d.serial_number)
        normalizedToRaw[normalized] = d.serial_number
        return normalized
      }))
      
      console.log('[DataImportModal] Total unique existing serials:', existingSerialNumbers.size)
      console.log('[DataImportModal] ALL existing normalized serials:')
      Array.from(existingSerialNumbers).forEach((s, idx) => {
        console.log(`  ${idx + 1}. "${s}" (raw: "${normalizedToRaw[s]}")`)
      })

      // Парсируем данные CSV
      const toAdd = []
      const toUpdate = []
      const errors = []

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim()
        if (!line) continue

        const values = parseCSVLine(line)
        const row = {}
        headers.forEach((header, idx) => {
          row[header] = values[idx] || ''
        })

        const serialNumber = row['serial_number']
        const deviceType = row['device_type']

        if (!serialNumber) {
          errors.push(`Строка ${i + 1}: отсутствует серийный номер`)
          continue
        }

        if (!deviceType) {
          errors.push(`Строка ${i + 1}: отсутствует тип устройства`)
          continue
        }

        // ОТЛАДКА: для первой строки CSV показываем детально
        if (i === 1) {
          console.log('[DEBUG CSV] First CSV row:')
          console.log('[DEBUG CSV] Raw serialNumber:', JSON.stringify(serialNumber))
          console.log('[DEBUG CSV] Type:', typeof serialNumber)
          console.log('[DEBUG CSV] Length:', serialNumber.length)
          console.log('[DEBUG CSV] Char codes:', Array.from(serialNumber).map(c => c.charCodeAt(0)).join(','))
        }

        // Нормализуем серийный номер для сравнения
        const normalizedSerial = normalizeSerialNumber(serialNumber)
        const exists = existingSerialNumbers.has(normalizedSerial)
        
        console.log(`[CSV Row ${i + 1}] raw="${serialNumber}" -> normalized="${normalizedSerial}", found=${exists}`)
        if (exists) {
          console.log(`  ✓ MATCHED with existing: "${normalizedToRaw[normalizedSerial]}"`)
        } else {
          console.log(`  ✗ NOT FOUND in database`)
        }

        const deviceInfo = {
          serial_number: serialNumber,
          model: row['model'] || 'N/A',
          device_type: deviceType,
          row_num: i + 1
        }

        if (exists) {
          toUpdate.push(deviceInfo)
        } else {
          toAdd.push(deviceInfo)
        }
      }

      setPreview({
        totalRows: lines.length - 1,
        toAdd,
        toUpdate,
        errors,
        fileName: csvFile.name
      })
      setShowPreview(true)
      setIsLoading(false)
    } catch (err) {
      setError(`Ошибка при анализе файла: ${err.message}`)
      setIsLoading(false)
    }
  }

  const handleImport = async () => {
    if (!file) {
      setError('Выберите файл для импорта')
      return
    }

    setIsLoading(true)
    setResult(null)
    setError('')

    const importResult = await importDevicesFromCSV(file, token)
    setIsLoading(false)
    
    console.log('[DataImportModal] Full import result:', importResult)
    console.log('[DataImportModal] Result success:', importResult?.success)
    console.log('[DataImportModal] Result added:', importResult?.added)

    if (importResult && importResult.success) {
      console.log('[DataImportModal] SUCCESS - setting result to state')
      console.log('[DataImportModal] Result object:', JSON.stringify(importResult))
      setResult(importResult)
      setFile(null)
      // Очищаем input
      const inputElem = document.getElementById('csv-file-input')
      if (inputElem) inputElem.value = ''
    } else {
      console.log('[DataImportModal] Error - setting error message')
      setError(importResult?.message || 'Неизвестная ошибка при импорте')
    }
  }

  const handleDownloadTemplate = () => {
    const template = getCSVTemplate()
    downloadCSV('equipment_template.csv', template)
  }

  const handleImportAnother = () => {
    setResult(null)
    setFile(null)
    setError('')
    setPreview(null)
    setShowPreview(false)
    const inputElement = document.getElementById('csv-file-input')
    if (inputElement) {
      inputElement.value = ''
    }
  }

  const handleCloseModal = () => {
    // При закрытии - сбрасываем всё состояние
    setFile(null)
    setResult(null)
    setError('')
    setIsLoading(false)
    setShowDetails(false)
    setPreview(null)
    setShowPreview(false)
    const inputElement = document.getElementById('csv-file-input')
    if (inputElement) {
      inputElement.value = ''
    }
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800/90 backdrop-blur-xl rounded-3xl shadow-2xl border border-slate-700/50 max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6">
        {/* Заголовок */}
        <div className="flex justify-between items-center mb-6 sticky top-0 bg-slate-800/90 z-10 pb-2 border-b border-slate-700/50">
          <h2 className="text-2xl font-bold text-white">📥 Импорт устройств из CSV</h2>
          <button
            onClick={handleCloseModal}
            className="text-slate-400 hover:text-white text-2xl"
          >
            ✕
          </button>
        </div>

        {/* Содержимое */}
        <div className="space-y-4">
          {/* Инструкции */}
          <div className="bg-blue-900/20 border border-blue-700/30 rounded-xl p-4">
            <h3 className="font-semibold text-blue-400 mb-2">📋 Инструкции:</h3>
            <ul className="text-sm text-slate-300 space-y-1">
              <li>✓ CSV файл должен содержать заголовок с названиями полей</li>
              <li>✓ Обязательные поля: <code className="bg-blue-900/30 px-1 rounded text-blue-300">serial_number</code>, <code className="bg-blue-900/30 px-1 rounded text-blue-300">device_type</code></li>
              <li>✓ Типы устройств: Компьютер, Сервер, Монитор, Принтер, Сетевое оборудование, Кабель, ИБП, Клавиатура/мышь, Другое</li>
              <li>✓ Число. поля: <code className="bg-blue-900/30 px-1 rounded text-blue-300">ram_gb</code>, <code className="bg-blue-900/30 px-1 rounded text-blue-300">storage_gb</code>, <code className="bg-blue-900/30 px-1 rounded text-blue-300">price</code></li>
              <li>✓ Существующие устройства (по серийному номеру) будут обновлены</li>
            </ul>
          </div>

          {/* Скачивание шаблона */}
          <div className="flex gap-2">
            <button
              onClick={handleDownloadTemplate}
              className="btn-success"
            >
              📄 Скачать пример CSV
            </button>
          </div>

          {/* Загрузка файла */}
          <div className="border-2 border-dashed border-slate-600 rounded-xl p-6 text-center">
            <input
              id="csv-file-input"
              type="file"
              accept=".csv"
              onChange={handleFileSelect}
              disabled={isLoading}
              className="hidden"
            />
            <label htmlFor="csv-file-input" className="cursor-pointer">
              <div className="mb-2 text-3xl">📤</div>
              <div className="text-slate-300 font-medium">
                {file ? `✓ ${file.name}` : 'Кликните для выбора CSV файла'}
              </div>
              <div className="text-sm text-slate-500 mt-1">или перетащите файл сюда</div>
            </label>
          </div>

          {/* Ошибки */}
          {error && (
            <div className="alert-danger">
              {error}
            </div>
          )}

          {/* ПРЕВЬЮ ИЗМЕНЕНИЙ ПЕРЕД ИМПОРТОМ */}
          {showPreview && preview && !result && (
            <div className="bg-gradient-to-b from-slate-800/50 to-slate-900/50 border-2 border-blue-700/30 rounded-xl p-6 shadow-lg mb-6">
              {/* Заголовок */}
              <div className="text-center mb-6">
                <div className="text-4xl mb-3">👁️ Превью изменений</div>
                <h3 className="text-xl font-bold text-white">Проверьте что будет изменено:</h3>
                <p className="text-slate-400 mt-2 text-sm">Файл: <code className="bg-slate-700/50 px-2 py-1 rounded text-slate-300">{preview.fileName}</code></p>
              </div>

              {/* Основная статистика */}
              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-slate-800/60 p-4 rounded-xl border-2 border-green-700/30 shadow-md text-center">
                  <div className="text-3xl font-bold text-green-400 mb-2">➕ {preview.toAdd.length}</div>
                  <div className="text-sm font-semibold text-slate-300">Будет добавлено</div>
                  <div className="text-xs text-green-400 mt-1">Новые устройства</div>
                </div>
                <div className="bg-slate-800/60 p-4 rounded-xl border-2 border-blue-700/30 shadow-md text-center">
                  <div className="text-3xl font-bold text-blue-400 mb-2">🔄 {preview.toUpdate.length}</div>
                  <div className="text-sm font-semibold text-slate-300">Будет обновлено</div>
                  <div className="text-xs text-blue-400 mt-1">Существующие</div>
                </div>
                <div className="bg-slate-800/60 p-4 rounded-xl border-2 border-red-700/30 shadow-md text-center">
                  <div className="text-3xl font-bold text-red-400 mb-2">⚠️ {preview.errors.length}</div>
                  <div className="text-sm font-semibold text-slate-300">Ошибок</div>
                  <div className="text-xs text-red-400 mt-1">Не обработаны</div>
                </div>
              </div>

              {/* Кнопка для показа всех элементов */}
              {(preview.toAdd.length > 10 || preview.toUpdate.length > 10 || preview.errors.length > 10) && (
                <div className="flex gap-2 justify-center mb-4">
                  <button
                    onClick={() => setExpandAll(!expandAll)}
                    className={`px-4 py-2 rounded-xl font-semibold transition ${
                      expandAll
                        ? 'btn-secondary'
                        : 'bg-blue-900/30 hover:bg-blue-900/40 text-blue-400 border border-blue-700/30'
                    }`}
                  >
                    {expandAll ? '🔽 Свернуть всё' : '🔼 Показать всё'}
                  </button>
                </div>
              )}

              {/* Таблица добавляемых устройств */}
              {preview.toAdd.length > 0 && (
                <div className="mb-6">
                  <h4 className="font-bold text-green-400 mb-3 flex items-center gap-2">
                    <span>➕ Новые устройства ({preview.toAdd.length})</span>
                  </h4>
                  <div className={`bg-green-900/20 p-3 rounded-xl border-l-4 border-green-500 ${expandAll ? '' : 'max-h-32 overflow-y-auto'}`}>
                    <table className="w-full text-sm">
                      <thead className="border-b border-green-700/30 sticky top-0 bg-green-900/20">
                        <tr>
                          <th className="text-left px-2 py-1 font-semibold text-green-400">Серийный номер</th>
                          <th className="text-left px-2 py-1 font-semibold text-green-400">Модель</th>
                          <th className="text-left px-2 py-1 font-semibold text-green-400">Тип</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(expandAll ? preview.toAdd : preview.toAdd.slice(0, 10)).map((device, idx) => (
                          <tr key={idx} className="border-b border-green-700/30 hover:bg-green-900/30">
                            <td className="px-2 py-2 font-mono text-xs text-green-300">{device.serial_number}</td>
                            <td className="px-2 py-2 text-xs text-slate-300">{device.model}</td>
                            <td className="px-2 py-2 text-xs"><span className="bg-green-900/30 text-green-400 px-2 py-0.5 rounded">{device.device_type}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!expandAll && preview.toAdd.length > 10 && (
                      <div className="text-center text-xs text-slate-500 mt-2 pt-2 border-t border-green-700/30">
                        ... и ещё {preview.toAdd.length - 10} устройств (нажмите "Показать всё")
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Таблица обновляемых устройств */}
              {preview.toUpdate.length > 0 && (
                <div className="mb-6">
                  <h4 className="font-bold text-blue-400 mb-3 flex items-center gap-2">
                    <span>🔄 Обновления существующих ({preview.toUpdate.length})</span>
                  </h4>
                  <div className={`bg-blue-900/20 p-3 rounded-xl border-l-4 border-blue-500 ${expandAll ? '' : 'max-h-32 overflow-y-auto'}`}>
                    <table className="w-full text-sm">
                      <thead className="border-b border-blue-700/30 sticky top-0 bg-blue-900/20">
                        <tr>
                          <th className="text-left px-2 py-1 font-semibold text-blue-400">Серийный номер</th>
                          <th className="text-left px-2 py-1 font-semibold text-blue-400">Модель</th>
                          <th className="text-left px-2 py-1 font-semibold text-blue-400">Тип</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(expandAll ? preview.toUpdate : preview.toUpdate.slice(0, 10)).map((device, idx) => (
                          <tr key={idx} className="border-b border-blue-700/30 hover:bg-blue-900/30">
                            <td className="px-2 py-2 font-mono text-xs text-blue-300">{device.serial_number}</td>
                            <td className="px-2 py-2 text-xs text-slate-300">{device.model}</td>
                            <td className="px-2 py-2 text-xs"><span className="bg-blue-900/30 text-blue-400 px-2 py-0.5 rounded">{device.device_type}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!expandAll && preview.toUpdate.length > 10 && (
                      <div className="text-center text-xs text-slate-500 mt-2 pt-2 border-t border-blue-700/30">
                        ... и ещё {preview.toUpdate.length - 10} устройств (нажмите "Показать всё")
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Ошибки парсирования */}
              {preview.errors.length > 0 && (
                <div className="mb-6">
                  <h4 className="font-bold text-red-400 mb-3 flex items-center gap-2">
                    <span>⚠️ Ошибки ({preview.errors.length})</span>
                  </h4>
                  <div className={`bg-red-900/20 p-3 rounded-xl border-l-4 border-red-500 ${expandAll ? '' : 'max-h-32 overflow-y-auto'}`}>
                    <div className="space-y-1">
                      {(expandAll ? preview.errors : preview.errors.slice(0, 10)).map((error, idx) => (
                        <div key={idx} className="text-xs text-red-300 px-2 py-1 bg-red-900/30 rounded border-l-2 border-red-500">
                          {error}
                        </div>
                      ))}
                    </div>
                    {!expandAll && preview.errors.length > 10 && (
                      <div className="text-center text-xs text-slate-500 mt-2 pt-2 border-t border-red-700/30">
                        ... и ещё {preview.errors.length - 10} ошибок (нажмите "Показать всё")
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Сообщение о готовности */}
              <div className="bg-blue-900/20 border-l-4 border-blue-500 p-4 rounded-xl">
                <p className="text-blue-400 font-semibold text-center">
                  ✓ Всё готово! Нажмите "Импортировать" для подтверждения операции.
                </p>
              </div>
            </div>
          )}

          {/* DEBUG: Результаты импорта */}
          {result && (
            <div className="bg-yellow-900/20 border border-yellow-700/30 p-3 rounded-xl text-xs mb-4">
              ✓ result состояние установлено:<br/>
              added={result.added}, updated={result.updated}, errors={result.errors}
            </div>
          )}
          {!result && !isLoading && !error && file && !showPreview && (
            <div className="bg-blue-900/20 border border-blue-700/30 p-3 rounded-xl text-xs mb-4">
              ℹ️ Файл выбран, загружается превью...
            </div>
          )}

          {/* Результаты импорта */}
          {result && (
            <div
              ref={resultRef}
              className="bg-gradient-to-b from-green-900/20 to-slate-800/50 border-2 border-green-700/30 rounded-xl p-6 shadow-lg"
              style={{ animation: 'fadeIn 0.5s ease-in' }}
            >
              <style>{`
                @keyframes fadeIn {
                  from {
                    opacity: 0;
                    transform: translateY(-10px);
                  }
                  to {
                    opacity: 1;
                    transform: translateY(0);
                  }
                }
              `}</style>

              {/* Заголовок успеха */}
              <div className="text-center mb-6">
                <div className="text-5xl mb-3">✅</div>
                <h3 className="text-2xl font-bold text-green-400">Импорт успешно завершён!</h3>
                <p className="text-slate-400 mt-2">Результаты обработки файла</p>
              </div>

              {/* Основная статистика в 3 колонки */}
              <div className="grid grid-cols-3 gap-4 mb-8">
                <div className="bg-slate-800/60 p-6 rounded-xl border-2 border-green-700/30 shadow-md text-center hover:shadow-lg transition">
                  <div className="text-4xl font-bold text-green-400 mb-2">{result.added}</div>
                  <div className="text-sm font-semibold text-slate-300">Добавлено устройств</div>
                  <div className="text-xs text-green-400 mt-2">✓ Новые записи</div>
                </div>
                <div className="bg-slate-800/60 p-6 rounded-xl border-2 border-blue-700/30 shadow-md text-center hover:shadow-lg transition">
                  <div className="text-4xl font-bold text-blue-400 mb-2">{result.updated}</div>
                  <div className="text-sm font-semibold text-slate-300">Обновлено устройств</div>
                  <div className="text-xs text-blue-400 mt-2">🔄 Изменённые</div>
                </div>
                <div className="bg-slate-800/60 p-6 rounded-xl border-2 border-red-700/30 shadow-md text-center hover:shadow-lg transition">
                  <div className="text-4xl font-bold text-red-400 mb-2">{result.errors}</div>
                  <div className="text-sm font-semibold text-slate-300">Ошибок обработки</div>
                  <div className="text-xs text-red-400 mt-2">⚠️ Проблемы</div>
                </div>
              </div>

              {/* Итоговая статистика */}
              <div className="bg-gradient-to-r from-blue-900/20 to-purple-900/20 p-5 rounded-xl border-2 border-blue-700/30 mb-6">
                <h4 className="font-bold text-white mb-4 flex items-center gap-2">
                  <span>📊 Итоговая статистика</span>
                </h4>
                <div className="grid grid-cols-3 gap-4 text-center mb-4">
                  <div>
                    <div className="text-slate-400 text-sm mb-1 font-semibold">Всего обработано</div>
                    <div className="text-2xl font-bold text-white">{result.added + result.updated + result.errors}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-sm mb-1 font-semibold">Успешно</div>
                    <div className="text-2xl font-bold text-green-400">{result.added + result.updated}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-sm mb-1 font-semibold">Процент успеха</div>
                    <div className="text-2xl font-bold text-purple-400">{Math.round(((result.added + result.updated) / (result.added + result.updated + result.errors || 1)) * 100)}%</div>
                  </div>
                </div>

                {/* Прогресс-бар */}
                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-2">Прогресс обработки:</div>
                  <div className="w-full bg-slate-700 rounded-full h-6 overflow-hidden shadow-inner">
                    <div
                      className="bg-gradient-to-r from-green-500 via-blue-500 to-purple-600 h-full transition-all duration-1000 flex items-center justify-center text-white text-xs font-bold"
                      style={{ width: `${Math.round(((result.added + result.updated) / (result.added + result.updated + result.errors || 1)) * 100)}%` }}
                    >
                      {Math.round(((result.added + result.updated) / (result.added + result.updated + result.errors || 1)) * 100)}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Список добавленных устройств */}
              {result.added_devices && result.added_devices.length > 0 && (
                <div className="mb-6">
                  <h4 className="font-bold text-green-400 mb-3 text-lg flex items-center gap-2">
                    <span>➕ Добавленные устройства ({result.added})</span>
                  </h4>
                  <div className="max-h-40 overflow-y-auto bg-slate-800/40 p-3 rounded-xl border-l-4 border-green-500 space-y-2">
                    {result.added_devices.slice(0, 10).map((device, idx) => (
                      <div key={idx} className="bg-green-900/20 p-3 rounded border-l-2 border-green-500">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="font-semibold text-green-300">#{device.id} {device.serial_number}</div>
                            <div className="text-sm text-slate-400">{device.model}</div>
                          </div>
                          <span className="text-xs bg-green-900/30 text-green-400 px-2 py-1 rounded font-semibold">{device.device_type}</span>
                        </div>
                      </div>
                    ))}
                    {result.added_devices.length > 10 && (
                      <div className="text-center text-sm text-slate-500 pt-2">
                        ... и ещё {result.added_devices.length - 10} устройств
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Список обновленных устройств */}
              {result.updated_devices && result.updated_devices.length > 0 && (
                <div className="mb-6">
                  <h4 className="font-bold text-blue-400 mb-3 text-lg flex items-center gap-2">
                    <span>🔄 Обновленные устройства ({result.updated})</span>
                  </h4>
                  <div className="max-h-40 overflow-y-auto bg-slate-800/40 p-3 rounded-xl border-l-4 border-blue-500 space-y-2">
                    {result.updated_devices.slice(0, 10).map((device, idx) => (
                      <div key={idx} className="bg-blue-900/20 p-3 rounded border-l-2 border-blue-500">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="font-semibold text-blue-300">#{device.id} {device.serial_number}</div>
                            <div className="text-sm text-slate-400">{device.model}</div>
                          </div>
                          <span className="text-xs bg-blue-900/30 text-blue-400 px-2 py-1 rounded font-semibold">{device.device_type}</span>
                        </div>
                      </div>
                    ))}
                    {result.updated_devices.length > 10 && (
                      <div className="text-center text-sm text-slate-500 pt-2">
                        ... и ещё {result.updated_devices.length - 10} устройств
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Кнопка для полного лога */}
              {result.messages && result.messages.length > 0 && (
                <div className="mt-6 border-t pt-4">
                  <button
                    onClick={() => setShowDetails(true)}
                    className="w-full bg-blue-500 hover:bg-blue-600 text-white px-4 py-3 rounded-lg font-semibold flex items-center justify-center gap-2 transition shadow-lg text-lg"
                  >
                    📋 Показать полный лог обработки ({result.messages.length} записей)
                  </button>
                </div>
              )}

              {/* Резюме */}
              {result.summary && (
                <div className="mt-4 p-4 bg-blue-100 border-l-4 border-blue-500 rounded">
                  <p className="text-blue-900 font-semibold text-center">
                    ✓ {result.summary}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Кнопки действия */}
        <div className="flex justify-end gap-3 mt-6 sticky bottom-0 bg-slate-800/90 pt-4 border-t-2 border-slate-700/50">
          {!result && (
            <>
              <button
                onClick={handleCloseModal}
                className="btn-secondary"
              >
                Отмена
              </button>
              <button
                onClick={handleImport}
                disabled={!file || isLoading || (file && !showPreview)}
                className="btn-primary"
              >
                {isLoading ? (
                  <>
                    <span className="animate-spin">⏳</span>
                    {file && !showPreview ? 'Загрузка превью...' : 'Импортирование...'}
                  </>
                ) : (
                  <>
                    📥 Импортировать
                  </>
                )}
              </button>
            </>
          )}
          {result && (
            <>
              <button
                onClick={handleCloseModal}
                className="btn-success"
              >
                ✓ Закрыть и вернуться к списку
              </button>
              <button
                onClick={handleImportAnother}
                className="btn-purple"
              >
                🔄 Импортировать ещё файл
              </button>
            </>
          )}
        </div>
      </div>

      {/* МОДАЛЬНОЕ ОКНО С ПОЛНЫМ ЛОГОМ ИМПОРТА */}
      {showDetails && result && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-y-auto p-6">
            {/* Заголовок */}
            <div className="flex justify-between items-center mb-6 sticky top-0 bg-white z-10 pb-4 border-b">
              <div>
                <h2 className="text-2xl font-bold text-gray-800">📋 Полный лог обработки импорта</h2>
                <p className="text-sm text-gray-500 mt-1">
                  Добавлено: <span className="text-green-600 font-semibold">{result.added}</span> | 
                  Обновлено: <span className="text-blue-600 font-semibold">{result.updated}</span> | 
                  Ошибок: <span className="text-red-600 font-semibold">{result.errors}</span>
                </p>
              </div>
              <button
                onClick={() => setShowDetails(false)}
                className="text-gray-500 hover:text-gray-700 text-3xl font-bold"
              >
                ✕
              </button>
            </div>

            {/* Таблица логов */}
            <div className="space-y-2">
              <div className="mb-4">
                <input
                  type="text"
                  placeholder="🔍 Поиск в логе..."
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  onChange={(e) => {
                    const term = e.target.value.toLowerCase()
                    const items = document.querySelectorAll('[data-log-item]')
                    items.forEach(item => {
                      item.style.display = item.textContent.toLowerCase().includes(term) ? 'block' : 'none'
                    })
                  }}
                />
              </div>

              <div className="space-y-1 bg-gray-50 p-4 rounded-lg border border-gray-200 max-h-[65vh] overflow-y-auto">
                {result.messages.map((msg, idx) => {
                  // Определяем цвет и иконку по типу сообщения
                  let bgColor = 'bg-gray-50'
                  let textColor = 'text-gray-700'
                  let borderColor = 'border-l-4 border-gray-400'
                  let icon = '•'

                  if (msg.includes('ошибка') || msg.includes('Ошибка')) {
                    bgColor = 'bg-red-50 hover:bg-red-100'
                    textColor = 'text-red-700'
                    borderColor = 'border-l-4 border-red-500'
                    icon = '❌'
                  } else if (msg.includes('добавлено') || msg.includes('Добавлено')) {
                    bgColor = 'bg-green-50 hover:bg-green-100'
                    textColor = 'text-green-700'
                    borderColor = 'border-l-4 border-green-500'
                    icon = '✅'
                  } else if (msg.includes('обновлено') || msg.includes('Обновлено')) {
                    bgColor = 'bg-blue-50 hover:bg-blue-100'
                    textColor = 'text-blue-700'
                    borderColor = 'border-l-4 border-blue-500'
                    icon = '🔄'
                  }

                  return (
                    <div
                      key={idx}
                      data-log-item={true}
                      className={`py-2 px-3 rounded transition ${bgColor} ${textColor} ${borderColor} font-mono text-sm flex items-start gap-3`}
                    >
                      <span className="font-bold flex-shrink-0 mt-0.5">{icon}</span>
                      <div className="flex-1 break-words">
                        <span className="text-xs text-gray-500">Строка {idx + 2}: </span>
                        {msg}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Статистика */}
              <div className="mt-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border border-blue-300">
                <h3 className="font-bold text-gray-800 mb-3">📊 Статистика лога</h3>
                <div className="grid grid-cols-4 gap-4 text-center">
                  <div>
                    <div className="text-2xl font-bold text-green-600">{result.added}</div>
                    <div className="text-xs text-gray-600">Добавлено</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-blue-600">{result.updated}</div>
                    <div className="text-xs text-gray-600">Обновлено</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-red-600">{result.errors}</div>
                    <div className="text-xs text-gray-600">Ошибок</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-purple-600">{result.messages.length}</div>
                    <div className="text-xs text-gray-600">Всего записей</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Кнопки */}
            <div className="flex justify-end gap-3 mt-6 sticky bottom-0 bg-white pt-4 border-t">
              <button
                onClick={() => setShowDetails(false)}
                className="px-8 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition shadow-lg"
              >
                ✓ Закрыть детали
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default DataImportModal

