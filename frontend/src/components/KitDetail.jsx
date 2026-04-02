import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { kitsAPI, devicesAPI } from '../api/client'
import { checkMaintenanceStatus, getMaintenanceTooltip, MAINTENANCE_INTERVALS } from '../utils/maintenanceHelper'
import ScrollToTop from './ScrollToTop'

function KitDetail({ isAuthenticated = false, onKitChange }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [kit, setKit] = useState(null)
  const [availableDevices, setAvailableDevices] = useState([])
  const [availableDocuments, setAvailableDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [quantities, setQuantities] = useState({})
  const [showAddDevice, setShowAddDevice] = useState(false)
  const [newDeviceId, setNewDeviceId] = useState('')
  const [newDeviceQuantity, setNewDeviceQuantity] = useState(1)
  const [addingDevice, setAddingDevice] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [showAddDocument, setShowAddDocument] = useState(false)
  const [newDocumentId, setNewDocumentId] = useState('')
  const [addingDocument, setAddingDocument] = useState(false)
  const [activeTab, setActiveTab] = useState('documents')
  const [maintenance, setMaintenance] = useState(null)
  const [showMaintenanceForm, setShowMaintenanceForm] = useState(false)
  const [maintenanceLogs, setMaintenanceLogs] = useState([])
  const [completingMaintenance, setCompletingMaintenance] = useState(false)
  const [maintenanceInterval, setMaintenanceInterval] = useState('Ежеквартально')

  useEffect(() => {
    // Проверяем авторизацию
    const userData = localStorage.getItem('user')
    if (userData) {
      try {
        const user = JSON.parse(userData)
        setIsAdmin(user.role === 'admin')
      } catch (e) {
        setIsAdmin(false)
      }
    }
    
    // Загружаем все данные параллельно и ждем их завершения
    loadAllData()
  }, [id])

  const fetchAvailableDevices = async () => {
    try {
      const response = await devicesAPI.list(0, 1000)
      setAvailableDevices(Array.isArray(response) ? response : [])
      return true
    } catch (err) {
      console.error('Ошибка при загрузке устройств:', err)
      return false
    }
  }

  const fetchAvailableDocuments = async () => {
    try {
      const response = await kitsAPI.listDocuments()
      console.log('[KitDetail] Available documents response:', response)
      setAvailableDocuments(Array.isArray(response) ? response : [])
      return true
    } catch (err) {
      console.error('Ошибка при загрузке документов:', err)
      return false
    }
  }

  const fetchKit = async () => {
    try {
      const response = await kitsAPI.getById(id)
      console.log('[KitDetail] fetchKit response:', response)
      console.log('[KitDetail] Devices in response:', response?.devices)
      console.log('[KitDetail] Documents in response:', response?.documents)
      
      // Гарантируем, что documents всегда массив
      if (!response.documents) {
        response.documents = []
      }
      
      setKit(response)

      // Инициализируем количества по kit_device_id
      const initialQuantities = {}
      if (response.devices && Array.isArray(response.devices)) {
        response.devices.forEach(device => {
          console.log('[KitDetail] Device:', device)
          initialQuantities[device.kit_device_id] = device.quantity
        })
      }
      setQuantities(initialQuantities)

      // Загружаем ТО если есть
      if (response.maintenance) {
        setMaintenance(response.maintenance)
        setMaintenanceInterval(response.maintenance.maintenance_interval)
      }

      return true
    } catch (err) {
      setError('Ошибка при загрузке комплекта')
      console.error('[KitDetail] fetchKit error:', err)
      return false
    }
  }

  const fetchMaintenance = async () => {
    try {
      const response = await kitsAPI.getMaintenance(id)
      setMaintenance(response)
      if (response) {
        setMaintenanceInterval(response.maintenance_interval)
      }
      return true
    } catch (err) {
      return false
    }
  }

  const fetchMaintenanceLogs = async () => {
    try {
      const response = await kitsAPI.getMaintenanceLogs(id)
      setMaintenanceLogs(Array.isArray(response) ? response : [])
      return true
    } catch (err) {
      return false
    }
  }

  const loadAllData = async () => {
    try {
      setLoading(true)
      setError(null)

      console.log('[KitDetail] Starting to load data...')

      // Загружаем все данные параллельно
      const [kitResult, devicesResult, docsResult, maintResult, logsResult] = await Promise.all([
        fetchKit(),
        fetchAvailableDevices(),
        fetchAvailableDocuments(),
        fetchMaintenance(),
        fetchMaintenanceLogs()
      ])

      console.log('[KitDetail] Data loaded:', {
        kit: kitResult,
        devices: devicesResult,
        docs: docsResult,
        maintenance: maintResult,
        logs: logsResult
      })

      // Все данные загружены
      setLoading(false)
    } catch (err) {
      setError('Ошибка при загрузке данных')
      console.error('[KitDetail] Load error:', err)
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!window.confirm('Вы уверены, что хотите удалить этот комплект?')) {
      return
    }

    try {
      setDeleting(true)
      await kitsAPI.delete(id)
      // Триггерим обновление статистики
      if (onKitChange) {
        onKitChange()
      }
      navigate('/kits')
    } catch (err) {
      setError('Ошибка при удалении комплекта')
      console.error(err)
    } finally {
      setDeleting(false)
    }
  }

  const handleRemoveDevice = async (deviceId) => {
    if (!window.confirm('Удалить устройство из комплекта?')) {
      return
    }

    try {
      await kitsAPI.removeDevice(id, deviceId)
      await fetchKit()
    } catch (err) {
      setError('Ошибка при удалении устройства')
      console.error(err)
    }
  }

  const handleUpdateQuantity = async (kitDeviceId) => {
    try {
      const newQuantity = quantities[kitDeviceId]
      // Получаем device_id из текущего показа
      const device = kit.devices.find(d => d.kit_device_id === kitDeviceId)
      if (device) {
        await kitsAPI.updateDeviceQuantity(id, device.device_id, { quantity: newQuantity })
        await fetchKit()
      }
    } catch (err) {
      setError('Ошибка при обновлении количества')
      console.error(err)
    }
  }

  const handleQuantityChange = (kitDeviceId, value) => {
    setQuantities(prev => ({
      ...prev,
      [kitDeviceId]: parseInt(value) || 1
    }))
  }

  const handleAddDevice = async () => {
    if (!newDeviceId) {
      setError('Выберите устройство')
      return
    }

    setAddingDevice(true)
    setError(null)

    try {
      const deviceIdNum = parseInt(newDeviceId)
      const quantityNum = parseInt(newDeviceQuantity) || 1
      
      if (isNaN(deviceIdNum) || deviceIdNum < 1) {
        throw new Error('Некорректный ID устройства')
      }
      
      if (isNaN(quantityNum) || quantityNum < 1) {
        throw new Error('Количество должно быть больше 0')
      }
      
      const payload = {
        device_id: deviceIdNum,
        quantity: quantityNum
      }
      
      const response = await kitsAPI.addDevice(id, payload)
      
      if (!response) {
        throw new Error('Пустой ответ от сервера')
      }
      
      // Обновляем комплект
      await fetchKit()
      
      // Очищаем форму
      setNewDeviceId('')
      setNewDeviceQuantity(1)
      
    } catch (err) {
      const errorMsg = err.response?.data?.detail || err.message || 'Неизвестная ошибка'
      setError('Ошибка при добавлении устройства: ' + errorMsg)
      console.error('[KitDetail] Полная ошибка:', {
        status: err.response?.status,
        data: err.response?.data,
        message: err.message,
        stack: err.stack
      })
    } finally {
      setAddingDevice(false)
    }
  }

  const handleAddDocument = async () => {
    if (!newDocumentId) {
      setError('Выберите документ')
      return
    }

    setAddingDocument(true)
    setError(null)

    try {
      const documentIdNum = parseInt(newDocumentId)
      
      if (isNaN(documentIdNum) || documentIdNum < 1) {
        throw new Error('Некорректный ID документа')
      }
      
      await kitsAPI.addDocumentToKit(id, documentIdNum)
      
      // Обновляем комплект и доступные документы
      await fetchKit()
      await fetchAvailableDocuments()
      
      // Переключаемся на таб документов для показа результата
      setActiveTab('documents')
      
      // Очищаем форму
      setNewDocumentId('')
      setShowAddDocument(false)
      
    } catch (err) {
      const errorMsg = err.response?.data?.detail || err.message || 'Неизвестная ошибка'
      setError('Ошибка при добавлении документа: ' + errorMsg)
      console.error(err)
    } finally {
      setAddingDocument(false)
    }
  }

  const handleRemoveDocument = async (documentId) => {
    if (!window.confirm('Удалить документ из комплекта?')) {
      return
    }

    try {
      await kitsAPI.removeDocumentFromKit(id, documentId)
      await fetchKit()
      await fetchAvailableDocuments()
      // Остаемся на табе документов
      setActiveTab('documents')
    } catch (err) {
      setError('Ошибка при удалении документа')
      console.error(err)
    }
  }

  const handleCompleteMaintenance = async () => {
    if (!window.confirm('Отметить ТО как выполненное? Дата следующего ТО будет перенесена.')) {
      return
    }

    try {
      setCompletingMaintenance(true)
      await kitsAPI.completeMaintenance(id)
      await fetchMaintenance()
      await fetchMaintenanceLogs()
      await fetchKit() // Обновляем данные комплекта
      // Триггерим обновление статистики
      if (onKitChange) {
        onKitChange()
      }
      alert('ТО выполнено! Дата следующего ТО перенесена.')
    } catch (err) {
      setError('Ошибка при отметке ТО')
      console.error(err)
    } finally {
      setCompletingMaintenance(false)
    }
  }

  const handleSaveMaintenanceSettings = async () => {
    try {
      if (maintenance) {
        await kitsAPI.updateMaintenance(id, { maintenance_interval: maintenanceInterval })
      } else {
        await kitsAPI.createMaintenance(id, { maintenance_interval: maintenanceInterval })
      }
      await fetchMaintenance()
      setShowMaintenanceForm(false)
      alert('Настройки ТО сохранены')
    } catch (err) {
      setError('Ошибка при сохранении настроек ТО')
      console.error(err)
    }
  }

  if (loading) {
    return <div className="text-center py-8"><div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div></div>
  }

  if (!kit) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Комплект не найден</p>
        <button onClick={() => navigate('/kits')} className="mt-4 bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0">
          Вернуться к комплектам
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto">
      {error && (
        <div className="alert-danger mb-6">
          {error}
        </div>
      )}

      {/* Заголовок и основная информация */}
      <div className="dashboard-card mb-6">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">{kit.name}</h1>
            {kit.description && (
              <p className="text-slate-400 text-lg mb-2">{kit.description}</p>
            )}
            {kit.template_name && (
              <p className="text-slate-500 text-sm">
                <span className="font-semibold">Шаблон:</span> {kit.template_name}
              </p>
            )}
          </div>

          <div className="flex space-x-2">
            {isAdmin && (
              <>
                <button
                  onClick={() => navigate(`/kits/${id}/edit`)}
                  className="btn-primary"
                >
                  Редактировать
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="btn-danger"
                >
                  {deleting ? 'Удаление...' : 'Удалить'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Статистика */}
        <div className="grid md:grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-700/50">
          <div className="bg-blue-900/20 border border-blue-700/30 rounded-xl p-4">
            <p className="text-slate-400 text-sm">Устройств в комплекте</p>
            <p className="text-3xl font-bold text-blue-400">{kit.devices ? kit.devices.length : 0}</p>
          </div>
          <div className="bg-green-900/20 border border-green-700/30 rounded-xl p-4">
            <p className="text-slate-400 text-sm">Общее количество</p>
            <p className="text-3xl font-bold text-green-400">
              {kit.devices ? kit.devices.reduce((sum, d) => sum + d.quantity, 0) : 0}
            </p>
          </div>
          <div className="bg-purple-900/20 border border-purple-700/30 rounded-xl p-4">
            <p className="text-slate-400 text-sm">ID комплекта</p>
            <p className="text-2xl font-mono text-purple-400">{kit.id}</p>
          </div>
        </div>

        {/* Виджет ТО */}
        {maintenance ? (
          <div className="mt-6 pt-6 border-t border-slate-700/50">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                🔧 Техническое обслуживание
                {(() => {
                  const status = checkMaintenanceStatus(maintenance.next_maintenance_date)
                  return (
                    <span className={`px-2 py-1 rounded-xl text-xs font-semibold ${
                      status.isOverdue ? 'bg-red-900/30 text-red-400 animate-pulse border border-red-700/30' :
                      status.isDueSoon ? 'bg-yellow-900/30 text-yellow-400 border border-yellow-700/30' :
                      status.status === 'due-medium' ? 'bg-orange-900/30 text-orange-400 border border-orange-700/30' :
                      'bg-green-900/30 text-green-400 border border-green-700/30'
                    }`}>
                      {status.label}
                    </span>
                  )
                })()}
              </h2>
              {isAdmin && (
                <button
                  onClick={() => setShowMaintenanceForm(!showMaintenanceForm)}
                  className="text-blue-400 hover:text-blue-300 text-sm"
                >
                  {showMaintenanceForm ? 'Закрыть' : 'Настроить'}
                </button>
              )}
            </div>

            {showMaintenanceForm && isAdmin && (
              <div className="bg-blue-900/20 border border-blue-700/30 rounded-xl p-4 mb-4">
                <h3 className="font-bold text-white mb-3">Настройки ТО</h3>
                <div className="flex gap-4 items-end">
                  <div className="flex-1">
                    <label className="block text-sm font-bold text-slate-300 mb-2">Периодичность</label>
                    <select
                      value={maintenanceInterval}
                      onChange={(e) => setMaintenanceInterval(e.target.value)}
                      className="input"
                    >
                      {MAINTENANCE_INTERVALS.map(interval => (
                        <option key={interval.value} value={interval.value}>
                          {interval.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    onClick={handleSaveMaintenanceSettings}
                    className="btn-success"
                  >
                    Сохранить
                  </button>
                </div>
              </div>
            )}

            <div className="grid md:grid-cols-3 gap-4">
              <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
                <p className="text-slate-400 text-sm">Периодичность</p>
                <p className="text-lg font-semibold text-white">{maintenance.maintenance_interval}</p>
              </div>
              <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
                <p className="text-slate-400 text-sm">Последнее ТО</p>
                <p className="text-lg font-semibold text-white">
                  {maintenance.last_maintenance_date && maintenance.last_maintenance_date !== '' && maintenance.last_maintenance_date !== '0000-00-00'
                    ? new Date(maintenance.last_maintenance_date).toLocaleDateString('ru-RU')
                    : 'Не проводилось'}
                </p>
              </div>
              <div className={`bg-slate-800/40 border rounded-xl p-4 ${
                checkMaintenanceStatus(maintenance.next_maintenance_date).isOverdue ? 'bg-red-900/20 border-red-700/30' : 'border-slate-700/50'
              }`}>
                <p className="text-slate-400 text-sm">Следующее ТО</p>
                <p className={`text-lg font-semibold ${
                  checkMaintenanceStatus(maintenance.next_maintenance_date).isOverdue ? 'text-red-400' : 'text-white'
                }`}>
                  {new Date(maintenance.next_maintenance_date).toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                  })}
                </p>
                {(() => {
                  const status = checkMaintenanceStatus(maintenance.next_maintenance_date)
                  return status.isOverdue && (
                    <p className="text-sm text-red-400 font-semibold mt-1">
                      Просрочено на {status.daysUntilDue} дн.
                    </p>
                  )
                })()}
              </div>
            </div>

            {isAdmin && (
              <div className="mt-4 flex gap-3">
                <button
                  onClick={handleCompleteMaintenance}
                  disabled={completingMaintenance}
                  className="btn-success"
                >
                  {completingMaintenance ? 'Выполняется...' : '✅ Отметить выполнение ТО'}
                </button>
              </div>
            )}

            {/* Логи ТО */}
            {maintenanceLogs.length > 0 && (
              <div className="mt-6">
                <h3 className="font-bold text-white mb-3">История ТО</h3>
                <div className="space-y-2">
                  {maintenanceLogs.map(log => (
                    <div key={log.id} className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-3">
                      <p className="font-semibold text-white">
                        {new Date(log.maintenance_date).toLocaleDateString('ru-RU', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric'
                        })}
                      </p>
                      {log.notes && <p className="text-sm text-slate-400 mt-1">{log.notes}</p>}
                      {log.performed_by && <p className="text-xs text-slate-500 mt-1">Выполнил: {log.performed_by}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null}
        {!maintenance && isAdmin && (
          <div className="mt-6 pt-6 border-t border-slate-700/50">
            <div className="bg-blue-900/20 border border-blue-700/30 rounded-xl p-4 text-center">
              <p className="text-blue-400 font-semibold mb-2">🔧 ТО не настроено</p>
              <p className="text-sm text-slate-400 mb-3">
                Настройте периодическое обслуживание для этого комплекта
              </p>
              <button
                onClick={async () => {
                  await handleSaveMaintenanceSettings()
                }}
                className="btn-primary text-sm"
              >
                Включить ТО
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Табы: Устройства и Документы */}
      <div className="dashboard-card p-6 mb-6">
        <div className="flex border-b border-slate-700/50 mb-6">
          <button
            onClick={() => setActiveTab('devices')}
            className={`px-6 py-3 font-bold text-lg border-b-2 transition ${
              activeTab === 'devices'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            🔧 Устройства ({kit?.devices?.length || 0})
          </button>
          <button
            onClick={() => setActiveTab('documents')}
            className={`px-6 py-3 font-bold text-lg border-b-2 transition ${
              activeTab === 'documents'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            📄 Документы ({kit?.documents?.length || 0})
          </button>
        </div>

        {/* Таб с документами */}
        {activeTab === 'documents' && (
          <div>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold text-white">📄 Документы и ведомости в составе</h2>
              {isAdmin && (
                <button
                  onClick={() => setShowAddDocument(!showAddDocument)}
                  className="btn-primary text-sm"
                >
                  {showAddDocument ? 'Отмена' : '+ Добавить документ'}
                </button>
              )}
            </div>

            {isAdmin && showAddDocument && (
              <div className="bg-blue-900/20 border border-blue-700/30 rounded-xl p-4 mb-4">
                <h3 className="font-bold text-white text-lg mb-4">Добавить документ в комплект</h3>
                <div className="flex gap-4">
                  <select
                    value={newDocumentId}
                    onChange={(e) => setNewDocumentId(e.target.value)}
                    className="flex-1 input"
                  >
                    <option value="">-- Выберите документ --</option>
                    {availableDocuments && availableDocuments.length > 0 ? (
                      availableDocuments
                        .filter(doc => {
                          const isAlreadyInKit = kit.documents && kit.documents.some(d => d.document_id === doc.id)
                          return !isAlreadyInKit
                        })
                        .map(doc => (
                          <option key={doc.id} value={doc.id}>
                            {doc.name}
                          </option>
                        ))
                    ) : (
                      <option disabled>Нет доступных документов</option>
                    )}
                  </select>
                  <button
                    onClick={handleAddDocument}
                    disabled={addingDocument || !newDocumentId}
                    className="btn-success"
                  >
                    {addingDocument ? 'Добавление...' : 'Добавить'}
                  </button>
                </div>
              </div>
            )}

            {(() => {
              const hasDocuments = kit && kit.documents && Array.isArray(kit.documents) && kit.documents.length > 0

              // DEBUG
              console.log('[KitDetail documents] kit:', kit)
              console.log('[KitDetail documents] kit.documents:', kit?.documents)
              console.log('[KitDetail documents] hasDocuments:', hasDocuments)
              console.log('[KitDetail documents] availableDocuments:', availableDocuments)

              return hasDocuments ? (
                <div className="grid md:grid-cols-2 gap-4">
                  {kit.documents.map(doc => (
                    <div key={doc.kit_document_id} className="border border-slate-700/50 rounded-xl p-4 hover:shadow-lg transition dashboard-card">
                      <div className="flex-1">
                        <h3 className="font-bold text-lg text-blue-400 mb-1">📄 {doc.name}</h3>
                        {doc.description && (
                          <p className="text-slate-400 text-sm">{doc.description}</p>
                        )}
                      </div>
                      {isAdmin && (
                        <button
                          onClick={() => handleRemoveDocument(doc.document_id)}
                          className="btn-danger text-xs px-3 py-1 ml-2 whitespace-nowrap"
                        >
                          Удалить
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 bg-slate-800/40 rounded-xl border border-slate-700/50">
                  <p className="text-slate-400 text-lg">📋 Документы не добавлены</p>
                  {isAdmin && (
                    <p className="text-slate-500 text-sm mt-2">Нажмите кнопку выше чтобы добавить документы</p>
                  )}
                </div>
              )
            })()}
          </div>
        )}

        {/* Таб с устройствами */}
        {activeTab === 'devices' && (
          <div>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold text-white">Устройства в комплекте</h2>
              {isAdmin && (
                <button
                  onClick={() => setShowAddDevice(!showAddDevice)}
                  className="btn-primary text-sm"
                >
                  {showAddDevice ? 'Отмена' : '+ Добавить устройство'}
                </button>
              )}
            </div>

            {isAdmin && showAddDevice && (
              <div className="bg-blue-900/20 border border-blue-700/30 rounded-xl p-4 mb-4">
                <h3 className="font-bold text-lg text-white mb-4">Добавить устройство в комплект</h3>
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-slate-300 mb-2">Выберите устройство</label>
                    <select
                      value={newDeviceId}
                      onChange={(e) => setNewDeviceId(e.target.value)}
                      className="input"
                    >
                      <option value="">-- Выберите --</option>
                      {availableDevices.map(device => (
                        <option key={device.id} value={device.id}>
                          {device.serial_number} - {device.device_type}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-300 mb-2">Количество</label>
                    <input
                      type="number"
                      min="1"
                      value={newDeviceQuantity}
                      onChange={(e) => setNewDeviceQuantity(e.target.value)}
                      className="input"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      onClick={handleAddDevice}
                      disabled={addingDevice || !newDeviceId}
                      className="w-full btn-success"
                    >
                      {addingDevice ? 'Добавление...' : 'Добавить'}
                    </button>
                  </div>
                </div>
              </div>
            )}
            {kit.devices.length === 0 ? (
              <p className="text-slate-400 text-center py-8">В этом комплекте нет устройств</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-700/50">
                    <tr>
                      <th className="px-4 py-3 text-left text-slate-300">Инв. номер</th>
                      <th className="px-4 py-3 text-left text-slate-300">Серийный номер</th>
                      <th className="px-4 py-3 text-left text-slate-300">Тип</th>
                      <th className="px-4 py-3 text-left text-slate-300">Модель</th>
                      <th className="px-4 py-3 text-left text-slate-300">Статус</th>
                      <th className="px-4 py-3 text-left text-slate-300">Исправность</th>
                      <th className="px-4 py-3 text-left text-slate-300">Цена (руб.)</th>
                      <th className="px-4 py-3 text-left text-slate-300">Драг. металлы</th>
                      <th className="px-4 py-3 text-left text-slate-300">Количество</th>
                      <th className="px-4 py-3 text-center text-slate-300">Действия</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kit.devices.map(device => (
                      <tr key={device.kit_device_id} className="border-t border-slate-700/30 hover:bg-slate-700/30">
                        <td className="px-4 py-3 text-sm">
                          <a
                            href={`/devices/${device.device_id}`}
                            onClick={(e) => {
                              e.preventDefault()
                              navigate(`/devices/${device.device_id}`)
                            }}
                            className="text-blue-400 hover:text-blue-300 hover:underline font-mono"
                          >
                            {device.inventory_number || '-'}
                          </a>
                        </td>
                        <td className="px-4 py-3 text-sm font-mono text-white">{device.serial_number || '-'}</td>
                        <td className="px-4 py-3 text-sm text-white">{device.device_type || '-'}</td>
                        <td className="px-4 py-3 text-sm text-slate-300">{device.model || '-'}</td>
                        <td className="px-4 py-3 text-sm">
                          <span className={`px-2 py-1 rounded-xl text-xs font-semibold ${
                            device.status === 'На складе' ? 'badge-success' :
                            device.status === 'В кабинете' ? 'badge-info' :
                            device.status === 'В ремонте' ? 'badge-warning' :
                            device.status === 'Выдано' ? 'badge-purple' :
                            'badge-info'
                          }`}>
                            {device.status || '-'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <span className={`px-2 py-1 rounded-xl text-xs font-semibold ${
                            device.operational_status === 'Исправно' ? 'badge-success' :
                            device.operational_status === 'Неисправно' ? 'badge-danger' :
                            device.operational_status === 'На проверке' ? 'badge-warning' :
                            'badge-info'
                          }`}>
                            {device.operational_status || '-'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-white">{device.price ? `${device.price.toLocaleString('ru-RU')} ₽` : '-'}</td>
                        <td className="px-4 py-3 text-sm text-slate-300">{device.precious_metals_content || '-'}</td>
                        <td className="px-4 py-3">
                          {isAdmin ? (
                            <div className="flex items-center space-x-2">
                              <input
                                type="number"
                                min="1"
                                value={quantities[device.kit_device_id] || device.quantity}
                                onChange={(e) => handleQuantityChange(device.kit_device_id, e.target.value)}
                                className="input w-16 py-1"
                              />
                              {quantities[device.kit_device_id] !== device.quantity && (
                                <button
                                  onClick={() => handleUpdateQuantity(device.kit_device_id)}
                                  className="btn-success text-xs px-2 py-1"
                                >
                                  ✓
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-sm font-semibold text-white">{device.quantity}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {isAdmin && (
                            <button
                              onClick={() => handleRemoveDevice(device.device_id)}
                              className="btn-danger text-xs px-3 py-1"
                            >
                              Удалить
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Кнопка вернуться */}
      <div className="mt-6">
        <button
          onClick={() => navigate('/kits')}
          className="btn-secondary"
        >
          ← Вернуться к комплектам
        </button>
      </div>
      <ScrollToTop />
    </div>
  )
}

export default KitDetail
