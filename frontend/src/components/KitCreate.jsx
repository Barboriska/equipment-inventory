import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { kitsAPI, devicesAPI } from '../api/client'
import { MAINTENANCE_INTERVALS } from '../utils/maintenanceHelper'
import ScrollToTop from './ScrollToTop'

function KitCreate({ onKitChange }) {
  const navigate = useNavigate()
  const [availableDevices, setAvailableDevices] = useState([])
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [availableDocuments, setAvailableDocuments] = useState([])

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    devices: []
  })

  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false)
  const [maintenanceData, setMaintenanceData] = useState({
    maintenance_interval: 'Ежеквартально',
    notes: ''
  })
  
  const [selectedDevices, setSelectedDevices] = useState({})
  const [selectedDocuments, setSelectedDocuments] = useState([])
  const [showNewDocForm, setShowNewDocForm] = useState(false)
  const [newDocForm, setNewDocForm] = useState({ name: '', description: '' })
  const [addingDoc, setAddingDoc] = useState(false)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const devicesResponse = await devicesAPI.list(0, 1000)
        setAvailableDevices(Array.isArray(devicesResponse) ? devicesResponse : [])

        // Загружаем доступные документы
        const documentsResponse = await kitsAPI.listDocuments()
        console.log('[KitCreate] documentsResponse:', documentsResponse)
        setAvailableDocuments(Array.isArray(documentsResponse) ? documentsResponse : [])
      } catch (err) {
        setError('Ошибка при загрузке данных')
        console.error('Ошибка при загрузке:', err)
        setAvailableDevices([])
        setAvailableDocuments([])
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const toggleDevice = (deviceId) => {
    setSelectedDevices(prev => {
      const newSelected = { ...prev }
      if (newSelected[deviceId]) {
        delete newSelected[deviceId]
      } else {
        newSelected[deviceId] = { device_id: deviceId, quantity: 1 }
      }
      return newSelected
    })
  }

  const updateDeviceQuantity = (deviceId, quantity) => {
    setSelectedDevices(prev => ({
      ...prev,
      [deviceId]: { device_id: deviceId, quantity: parseInt(quantity) || 1 }
    }))
  }

  const toggleDocument = (docId) => {
    setSelectedDocuments(prev => {
      if (prev.includes(docId)) {
        return prev.filter(id => id !== docId)
      } else {
        return [...prev, docId]
      }
    })
  }

  const toggleSelectAllDocuments = () => {
    if (selectedDocuments.length === availableDocuments.length) {
      setSelectedDocuments([])
    } else {
      setSelectedDocuments(availableDocuments.map(doc => doc.id))
    }
  }

  const handleAddNewDocument = async (e) => {
    e.preventDefault()
    if (!newDocForm.name.trim()) {
      setError('Название документа обязательно')
      return
    }

    setAddingDoc(true)
    try {
      const newDoc = await kitsAPI.createDocument({
        name: newDocForm.name,
        description: newDocForm.description
      })

      // Добавляем новый документ в список доступных
      setAvailableDocuments([...availableDocuments, newDoc])

      // Автоматически выбираем новый документ
      setSelectedDocuments(prev => [...prev, newDoc.id])

      // Очищаем форму
      setNewDocForm({ name: '', description: '' })
      setShowNewDocForm(false)
      setError(null)
    } catch (err) {
      setError('Ошибка при добавлении документа')
      console.error(err)
    } finally {
      setAddingDoc(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError(null)

    try {
      const devices = Object.values(selectedDevices)

      const submitData = {
        name: formData.name,
        description: formData.description,
        devices: devices
      }

      const response = await kitsAPI.create(submitData)

      // Добавляем документы если выбраны
      if (selectedDocuments.length > 0) {
        for (const docId of selectedDocuments) {
          await kitsAPI.addDocumentToKit(response.id, docId)
        }
      }

      // Если включено ТО, создаём его
      if (maintenanceEnabled) {
        // Вычисляем дату следующего ТО на основе интервала
        const now = new Date()
        let nextDate = new Date(now)

        const interval = maintenanceData.maintenance_interval || 'Ежеквартально'
        if (interval === 'Ежемесячно') {
          nextDate.setMonth(nextDate.getMonth() + 1)
        } else if (interval === 'Ежеквартально') {
          nextDate.setMonth(nextDate.getMonth() + 3)
        } else if (interval === 'Полугодие') {
          nextDate.setMonth(nextDate.getMonth() + 6)
        } else if (interval === 'Ежегодно') {
          nextDate.setFullYear(nextDate.getFullYear() + 1)
        }

        // Форматируем дату в YYYY-MM-DD
        const year = nextDate.getFullYear()
        const month = String(nextDate.getMonth() + 1).padStart(2, '0')
        const day = String(nextDate.getDate()).padStart(2, '0')
        const formattedDate = `${year}-${month}-${day}`

        const nextMaintenanceData = {
          maintenance_interval: interval,
          notes: maintenanceData.notes || '',
          next_maintenance_date: formattedDate
        }

        console.log('[KitCreate] Creating maintenance with data:', nextMaintenanceData)
        await kitsAPI.createMaintenance(response.id, nextMaintenanceData)
      }

      // Триггерим обновление статистики
      if (onKitChange) {
        onKitChange()
      }

      navigate(`/kits/${response.id}`)
    } catch (err) {
      setError('Ошибка при создании комплекта')
      console.error(err)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="text-center py-8"><div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div></div>
  }

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold text-white mb-6">Создать новый комплект</h1>

      {error && <div className="alert-danger mb-6">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Основная информация */}
        <div className="dashboard-card p-6">
          <h2 className="text-xl font-bold text-white mb-4">Основная информация</h2>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-slate-300 font-bold mb-2">Название комплекта *</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                className="input"
                placeholder="Например: Рабочее место разработчика"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-2">Описание</label>
              <input
                type="text"
                name="description"
                value={formData.description}
                onChange={handleChange}
                className="input"
                placeholder="Описание комплекта"
              />
            </div>
          </div>
        </div>

        {/* Настройка ТО */}
        <div className="dashboard-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-white">🔧 Периодическое обслуживание (ТО)</h2>
            <label className="flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={maintenanceEnabled}
                onChange={(e) => setMaintenanceEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="relative w-11 h-6 bg-slate-600 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-800 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              <span className="ms-3 text-sm font-medium text-slate-300">Включить ТО</span>
            </label>
          </div>

          {maintenanceEnabled && (
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-slate-300 font-bold mb-2">Периодичность</label>
                <select
                  value={maintenanceData.maintenance_interval}
                  onChange={(e) => setMaintenanceData(prev => ({ ...prev, maintenance_interval: e.target.value }))}
                  className="input"
                >
                  {MAINTENANCE_INTERVALS.map(interval => (
                    <option key={interval.value} value={interval.value}>
                      {interval.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-2">Примечание</label>
                <input
                  type="text"
                  value={maintenanceData.notes}
                  onChange={(e) => setMaintenanceData(prev => ({ ...prev, notes: e.target.value }))}
                  className="input"
                  placeholder="Например: Проверка кабелей, чистка"
                />
              </div>
            </div>
          )}

          {maintenanceEnabled && (
            <div className="mt-4 bg-blue-900/20 border border-blue-700/30 rounded-xl p-4">
              <p className="text-slate-300 text-sm">
                💡 <strong>Информация:</strong> После создания комплекта можно будет отметить выполнение ТО,
                и следующая дата автоматически перенесётся на выбранный период.
              </p>
            </div>
          )}
        </div>

        {/* Выбор устройств */}
        <div className="dashboard-card p-6">
          <h2 className="text-xl font-bold text-white mb-4">Добавить устройства в комплект</h2>

          {availableDevices.length === 0 ? (
            <p className="text-slate-400">Нет доступных устройств</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-700/50">
                  <tr>
                    <th className="px-4 py-3 text-left text-slate-300">Выбрать</th>
                    <th className="px-4 py-3 text-left text-slate-300">Серийный номер</th>
                    <th className="px-4 py-3 text-left text-slate-300">Тип</th>
                    <th className="px-4 py-3 text-left text-slate-300">Модель</th>
                    <th className="px-4 py-3 text-left text-slate-300">Статус</th>
                    <th className="px-4 py-3 text-left text-slate-300">Количество</th>
                  </tr>
                </thead>
                <tbody>
                  {availableDevices.map(device => (
                    <tr key={device.id} className="border-t border-slate-700/30 hover:bg-slate-700/30">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={!!selectedDevices[device.id]}
                          onChange={() => toggleDevice(device.id)}
                          className="h-4 w-4"
                        />
                      </td>
                      <td className="px-4 py-3 text-sm text-white">{device.serial_number}</td>
                      <td className="px-4 py-3 text-sm text-white">{device.device_type}</td>
                      <td className="px-4 py-3 text-sm text-slate-300">{device.model || '-'}</td>
                      <td className="px-4 py-3 text-sm text-slate-300">{device.status || '-'}</td>
                      <td className="px-4 py-3">
                        {selectedDevices[device.id] ? (
                          <input
                            type="number"
                            min="1"
                            value={selectedDevices[device.id].quantity}
                            onChange={(e) => updateDeviceQuantity(device.id, e.target.value)}
                            className="input w-16 py-1"
                          />
                        ) : (
                          <span className="text-slate-500">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {Object.keys(selectedDevices).length > 0 && (
            <div className="mt-4 bg-blue-900/20 border border-blue-700/30 rounded-xl p-4">
              <p className="text-blue-400 font-semibold">
                Выбрано устройств: <span className="text-lg">{Object.keys(selectedDevices).length}</span>
              </p>
            </div>
          )}
        </div>

        {/* Выбор документов */}
        <div className="dashboard-card p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-white">📄 Документы и ведомости в составе</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowNewDocForm(!showNewDocForm)}
                className="btn-primary text-sm"
              >
                {showNewDocForm ? 'Отмена' : '+ Добавить документ'}
              </button>
              {availableDocuments.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAllDocuments}
                  className="btn-primary text-sm"
                >
                  {selectedDocuments.length === availableDocuments.length ? 'Снять выделение' : 'Выбрать все'}
                </button>
              )}
            </div>
          </div>

          {/* Форма добавления нового документа */}
          {showNewDocForm && (
            <div className="mb-6 p-4 border-2 border-blue-700/30 rounded-xl bg-blue-900/20">
              <h3 className="font-bold text-white mb-3">Добавить новый вид документа</h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-2">Название документа *</label>
                  <input
                    type="text"
                    value={newDocForm.name}
                    onChange={(e) => setNewDocForm({ ...newDocForm, name: e.target.value })}
                    placeholder="Например: Инструкция по установке"
                    className="input"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-2">Описание документа</label>
                  <input
                    type="text"
                    value={newDocForm.description}
                    onChange={(e) => setNewDocForm({ ...newDocForm, description: e.target.value })}
                    placeholder="Например: Инструкция по правильной установке и настройке"
                    className="input"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddNewDocument}
                  disabled={addingDoc || !newDocForm.name.trim()}
                  className="btn-success disabled:opacity-50"
                >
                  {addingDoc ? 'Добавление...' : 'Добавить'}
                </button>
              </div>
            </div>
          )}

          {availableDocuments.length === 0 ? (
            <p className="text-slate-400">Нет доступных документов</p>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {availableDocuments.map(doc => (
                <label key={doc.id} className="flex items-center space-x-3 p-4 border border-slate-700/50 rounded-xl hover:bg-slate-700/30 cursor-pointer transition">
                  <input
                    type="checkbox"
                    checked={selectedDocuments.includes(doc.id)}
                    onChange={() => toggleDocument(doc.id)}
                    className="h-5 w-5 text-blue-500 rounded focus:ring-blue-500"
                  />
                  <div>
                    <span className="font-semibold text-white">📄 {doc.name}</span>
                    {doc.description && (
                      <p className="text-slate-400 text-sm">{doc.description}</p>
                    )}
                  </div>
                </label>
              ))}
            </div>
          )}

          {selectedDocuments.length > 0 && (
            <div className="mt-4 bg-green-900/20 border border-green-700/30 rounded-xl p-4">
              <p className="text-green-400 font-semibold">
                Выбрано документов: <span className="text-lg">{selectedDocuments.length}</span>
              </p>
            </div>
          )}
        </div>

        {/* Кнопки */}
        <div className="flex space-x-4">
          <button
            type="submit"
            disabled={saving || !formData.name}
            className="flex-1 btn-success"
          >
            {saving ? 'Создание...' : 'Создать комплект'}
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex-1 btn-secondary"
          >
            Отмена
          </button>
        </div>
      </form>
      <ScrollToTop />
    </div>
  )
}

export default KitCreate
