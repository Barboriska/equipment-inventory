import { useState } from 'react'
import { importKitsFromCSV, exportKitsToCSV, getKitsCSVTemplate, downloadCSV } from '../utils/csvExport'

function KitsImportModal({ isOpen, onClose, token, onImportSuccess }) {
  const [file, setFile] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const [showPreview, setShowPreview] = useState(false)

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
      
      // Парсируем CSV
      const lines = text.split('\n').filter(line => line.trim())
      if (lines.length < 2) {
        setError('CSV файл пуст или содержит только заголовок')
        setIsLoading(false)
        return
      }

      const headers = lines[0].split(',').map(h => h.trim())
      const requiredFields = ['kit_name', 'quantity']
      const missingFields = requiredFields.filter(field => !headers.includes(field))
      
      if (missingFields.length > 0) {
        setError(`Отсутствуют обязательные поля: ${missingFields.join(', ')}`)
        setIsLoading(false)
        return
      }

      // Получаем список существующих комплектов
      const kitsResponse = await fetch('/api/kits', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
      const existingKitsData = await kitsResponse.json()
      const existingKits = existingKitsData.kits || []
      const existingKitNames = new Set(existingKits.map(k => k.kit_name))

      // Парсируем данные CSV
      const toAdd = []
      const toUpdate = []
      const errors = []

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim()
        if (!line) continue

        const values = line.split(',').map(v => v.trim())
        const row = {}
        headers.forEach((header, idx) => {
          row[header] = values[idx] || ''
        })

        const kitName = row['kit_name']
        const quantity = row['quantity']

        if (!kitName) {
          errors.push(`Строка ${i + 1}: отсутствует наименование комплекта`)
          continue
        }

        if (!quantity || isNaN(quantity)) {
          errors.push(`Строка ${i + 1}: неверное количество для "${kitName}"`)
          continue
        }

        const kitInfo = {
          kit_name: kitName,
          quantity: quantity,
          row_num: i + 1
        }

        if (existingKitNames.has(kitName)) {
          toUpdate.push(kitInfo)
        } else {
          toAdd.push(kitInfo)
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

    const importResult = await importKitsFromCSV(file, token)
    setIsLoading(false)

    if (importResult.success) {
      setResult(importResult)
      setFile(null)
      // Очищаем input
      document.getElementById('kits-csv-file-input').value = ''
      // Вызываем callback для обновления списка комплектов
      if (onImportSuccess) {
        onImportSuccess()
      }
    } else {
      setError(importResult.message)
    }
  }

  const handleDownloadTemplate = () => {
    const template = getKitsCSVTemplate()
    downloadCSV('kits_template.csv', template)
  }

  const handleDownloadExport = async () => {
    const result = await exportKitsToCSV()
    if (!result.success) {
      setError(result.message)
    }
  }

  const handleImportAnother = () => {
    // Сбрасываем результат импорта и позволяем выбрать новый файл
    setResult(null)
    setFile(null)
    setError('')
    setPreview(null)
    setShowPreview(false)
    // Очищаем input
    const inputElement = document.getElementById('kits-csv-file-input')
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
    setPreview(null)
    setShowPreview(false)
    const inputElement = document.getElementById('kits-csv-file-input')
    if (inputElement) {
      inputElement.value = ''
    }
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-2xl max-w-2xl w-full p-6">
        {/* Заголовок */}
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">📥 Импорт/Экспорт комплектов</h2>
          <button
            onClick={handleCloseModal}
            className="text-gray-500 hover:text-gray-700 text-2xl"
          >
            ✕
          </button>
        </div>

        {/* Содержимое */}
        <div className="space-y-4">
          {/* Инструкции */}
          <div className="bg-blue-50 border border-blue-200 rounded p-4">
            <h3 className="font-semibold text-blue-900 mb-2">📋 Инструкции:</h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>✓ CSV файл должен содержать заголовок с названиями полей</li>
              <li>✓ Обязательное поле: <code className="bg-blue-100 px-1">name</code></li>
              <li>✓ Опциональные поля: <code className="bg-blue-100 px-1">description</code>, <code className="bg-blue-100 px-1">template_name</code></li>
              <li>✓ Существующие комплекты (по названию) будут обновлены</li>
            </ul>
          </div>

          {/* Кнопки скачивания */}
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={handleDownloadTemplate}
              className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded flex items-center gap-2 text-sm"
            >
              📄 Скачать пример CSV
            </button>
            <button
              onClick={handleDownloadExport}
              className="bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded flex items-center gap-2 text-sm"
            >
              📥 Экспортировать существующие
            </button>
          </div>

          {/* Загрузка файла */}
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
            <input
              id="kits-csv-file-input"
              type="file"
              accept=".csv"
              onChange={handleFileSelect}
              disabled={isLoading}
              className="hidden"
            />
            <label htmlFor="kits-csv-file-input" className="cursor-pointer">
              <div className="mb-2 text-3xl">📤</div>
              <div className="text-gray-700 font-medium">
                {file ? `✓ ${file.name}` : 'Кликните для выбора CSV файла'}
              </div>
              <div className="text-sm text-gray-500 mt-1">или перетащите файл сюда</div>
            </label>
          </div>

          {/* Ошибки */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded">
              {error}
            </div>
          )}

          {/* ПРЕВЬЮ ИЗМЕНЕНИЙ ПЕРЕД ИМПОРТОМ */}
          {showPreview && preview && !result && (
            <div className="bg-gradient-to-b from-blue-50 to-white border-2 border-blue-400 rounded-lg p-6 shadow-lg mb-6">
              {/* Заголовок */}
              <div className="text-center mb-6">
                <div className="text-4xl mb-3">👁️ Превью изменений</div>
                <h3 className="text-xl font-bold text-blue-700">Проверьте что будет изменено:</h3>
                <p className="text-gray-600 mt-2 text-sm">Файл: <code className="bg-blue-100 px-2 py-1 rounded">{preview.fileName}</code></p>
              </div>

              {/* Основная статистика */}
              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-white p-4 rounded-lg border-2 border-green-300 shadow-md text-center">
                  <div className="text-3xl font-bold text-green-600 mb-2">➕ {preview.toAdd.length}</div>
                  <div className="text-sm font-semibold text-gray-700">Будет добавлено</div>
                  <div className="text-xs text-green-600 mt-1">Новые комплекты</div>
                </div>
                <div className="bg-white p-4 rounded-lg border-2 border-blue-300 shadow-md text-center">
                  <div className="text-3xl font-bold text-blue-600 mb-2">🔄 {preview.toUpdate.length}</div>
                  <div className="text-sm font-semibold text-gray-700">Будет обновлено</div>
                  <div className="text-xs text-blue-600 mt-1">Существующие</div>
                </div>
                <div className="bg-white p-4 rounded-lg border-2 border-red-300 shadow-md text-center">
                  <div className="text-3xl font-bold text-red-600 mb-2">⚠️ {preview.errors.length}</div>
                  <div className="text-sm font-semibold text-gray-700">Ошибок</div>
                  <div className="text-xs text-red-600 mt-1">Не обработаны</div>
                </div>
              </div>

              {/* Таблица добавляемых комплектов */}
              {preview.toAdd.length > 0 && (
                <div className="mb-6">
                  <h4 className="font-bold text-green-900 mb-3 flex items-center gap-2">
                    <span>➕ Новые комплекты ({preview.toAdd.length})</span>
                  </h4>
                  <div className="max-h-32 overflow-y-auto bg-green-50 p-3 rounded-lg border-l-4 border-green-500">
                    <table className="w-full text-sm">
                      <thead className="border-b border-green-300 sticky top-0 bg-green-50">
                        <tr>
                          <th className="text-left px-2 py-1 font-semibold text-green-900">Наименование</th>
                          <th className="text-left px-2 py-1 font-semibold text-green-900">Кол-во</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.toAdd.slice(0, 10).map((kit, idx) => (
                          <tr key={idx} className="border-b border-green-200 hover:bg-green-100">
                            <td className="px-2 py-2 text-xs text-gray-700">{kit.kit_name}</td>
                            <td className="px-2 py-2 text-xs font-semibold text-gray-900">{kit.quantity}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {preview.toAdd.length > 10 && (
                      <div className="text-center text-xs text-gray-500 mt-2 pt-2 border-t border-green-300">
                        ... и ещё {preview.toAdd.length - 10} комплектов
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Таблица обновляемых комплектов */}
              {preview.toUpdate.length > 0 && (
                <div className="mb-6">
                  <h4 className="font-bold text-blue-900 mb-3 flex items-center gap-2">
                    <span>🔄 Обновления существующих ({preview.toUpdate.length})</span>
                  </h4>
                  <div className="max-h-32 overflow-y-auto bg-blue-50 p-3 rounded-lg border-l-4 border-blue-500">
                    <table className="w-full text-sm">
                      <thead className="border-b border-blue-300 sticky top-0 bg-blue-50">
                        <tr>
                          <th className="text-left px-2 py-1 font-semibold text-blue-900">Наименование</th>
                          <th className="text-left px-2 py-1 font-semibold text-blue-900">Кол-во</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.toUpdate.slice(0, 10).map((kit, idx) => (
                          <tr key={idx} className="border-b border-blue-200 hover:bg-blue-100">
                            <td className="px-2 py-2 text-xs text-gray-700">{kit.kit_name}</td>
                            <td className="px-2 py-2 text-xs font-semibold text-gray-900">{kit.quantity}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {preview.toUpdate.length > 10 && (
                      <div className="text-center text-xs text-gray-500 mt-2 pt-2 border-t border-blue-300">
                        ... и ещё {preview.toUpdate.length - 10} комплектов
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Ошибки парсирования */}
              {preview.errors.length > 0 && (
                <div className="mb-6">
                  <h4 className="font-bold text-red-900 mb-3 flex items-center gap-2">
                    <span>⚠️ Ошибки ({preview.errors.length})</span>
                  </h4>
                  <div className="max-h-32 overflow-y-auto bg-red-50 p-3 rounded-lg border-l-4 border-red-500">
                    <div className="space-y-1">
                      {preview.errors.slice(0, 10).map((error, idx) => (
                        <div key={idx} className="text-xs text-red-700 px-2 py-1 bg-red-100 rounded border-l-2 border-red-400">
                          {error}
                        </div>
                      ))}
                    </div>
                    {preview.errors.length > 10 && (
                      <div className="text-center text-xs text-gray-500 mt-2 pt-2 border-t border-red-300">
                        ... и ещё {preview.errors.length - 10} ошибок
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Сообщение о готовности */}
              <div className="bg-blue-100 border-l-4 border-blue-500 p-4 rounded">
                <p className="text-blue-900 font-semibold text-center">
                  ✓ Всё готово! Нажмите "Импортировать" для подтверждения операции.
                </p>
              </div>
            </div>
          )}

          {/* Результаты импорта */}
          {result && (
            <div className="bg-green-50 border border-green-200 rounded p-4">
              <h3 className="font-semibold text-green-900 mb-2">✅ Результаты импорта:</h3>
              <div className="grid grid-cols-3 gap-4 mb-4">
                <div className="text-center p-3 bg-white rounded border border-green-200">
                  <div className="text-2xl font-bold text-green-600">{result.added}</div>
                  <div className="text-sm text-gray-600">Добавлено</div>
                </div>
                <div className="text-center p-3 bg-white rounded border border-blue-200">
                  <div className="text-2xl font-bold text-blue-600">{result.updated}</div>
                  <div className="text-sm text-gray-600">Обновлено</div>
                </div>
                <div className="text-center p-3 bg-white rounded border border-red-200">
                  <div className="text-2xl font-bold text-red-600">{result.errors}</div>
                  <div className="text-sm text-gray-600">Ошибок</div>
                </div>
              </div>

              {/* Сообщения */}
              {result.messages && result.messages.length > 0 && (
                <div className="max-h-40 overflow-y-auto bg-white p-3 rounded border border-green-200 text-sm">
                  {result.messages.map((msg, idx) => (
                    <div key={idx} className="text-gray-700 py-1 border-b border-gray-200 last:border-b-0">
                      {msg}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Кнопки действия */}
        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={handleCloseModal}
            className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded transition"
          >
            {result ? 'Закрыть' : 'Отмена'}
          </button>
          {!result && (
            <button
              onClick={handleImport}
              disabled={!file || isLoading || (file && !showPreview)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded transition flex items-center gap-2"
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
          )}
          {result && (
            <button
              onClick={handleImportAnother}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded transition flex items-center gap-2"
            >
              🔄 Импортировать ещё
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default KitsImportModal
