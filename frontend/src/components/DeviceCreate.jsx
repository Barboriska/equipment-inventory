import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { devicesAPI, deviceTypesAPI } from '../api/client'
import ScrollToTop from './ScrollToTop'

function DeviceCreate({ onDeviceChange }) {
  const navigate = useNavigate()
  const [deviceTypes, setDeviceTypes] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [customDeviceType, setCustomDeviceType] = useState('')
  const [showEditTypeModal, setShowEditTypeModal] = useState(false)
  const [selectedTypeForEdit, setSelectedTypeForEdit] = useState(null)
  const [editingTypeName, setEditingTypeName] = useState('')
  const [formData, setFormData] = useState({
    serial_number: '',
    inventory_number: '',
    device_type_id: '',
    model: '',
    manufacturer: '',
    processor: '',
    ram_gb: '',
    storage_gb: '',
    specifications: '',
    purchase_date: '',
    warranty_until: '',
    price: '',
    precious_metals_content: '',
    status: 'На складе',
    operational_status: 'Неизвестно',
    current_user: '',
    material_responsible: '',
    room_number: '',
    ip_address: '',
    mac_address: '',
    notes: '',
  })

  useEffect(() => {
    const fetchDeviceTypes = async () => {
      try {
        const response = await deviceTypesAPI.list()
        // API interceptor уже возвращает данные
        setDeviceTypes(Array.isArray(response) ? response : [])
      } catch (err) {
        console.error('Ошибка при загрузке типов устройств:', err)
        setDeviceTypes([])
      }
    }
    fetchDeviceTypes()
  }, [])

  const handleEditTypeClick = (type) => {
    setSelectedTypeForEdit(type)
    setEditingTypeName(type.type_name)
    setShowEditTypeModal(true)
  }

  const handleUpdateTypeName = async () => {
    if (!editingTypeName.trim()) {
      setError('Название типа не может быть пустым')
      return
    }

    try {
      await deviceTypesAPI.update(selectedTypeForEdit.id, {
        type_name: editingTypeName.trim(),
        description: selectedTypeForEdit.description || ''
      })

      // Обновляем список типов
      const updatedTypes = deviceTypes.map(t => 
        t.id === selectedTypeForEdit.id 
          ? { ...t, type_name: editingTypeName.trim() }
          : t
      )
      setDeviceTypes(updatedTypes)
      setShowEditTypeModal(false)
      setEditingTypeName('')
      setSelectedTypeForEdit(null)
    } catch (err) {
      setError('Ошибка при обновлении типа устройства')
      console.error(err)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      let deviceTypeId = parseInt(formData.device_type_id)

      // Если пользователь ввел пользовательский тип, создаем его
      if (customDeviceType.trim()) {
        try {
          const newType = await deviceTypesAPI.create({
            type_name: customDeviceType.trim(),
            description: ''
          })
          deviceTypeId = newType.id
        } catch (err) {
          // Если тип уже существует, пытаемся найти его ID
          console.error('Ошибка при создании типа:', err)
          // Пытаемся найти совпадение в списке
          const match = deviceTypes.find(t => t.type_name.toLowerCase() === customDeviceType.trim().toLowerCase())
          if (match) {
            deviceTypeId = match.id
          } else {
            setError('Ошибка при создании типа устройства')
            setLoading(false)
            return
          }
        }
      }

      if (!deviceTypeId) {
        setError('Пожалуйста, выберите или введите тип устройства')
        setLoading(false)
        return
      }

      // Преобразуем пустые значения в null
      const cleanData = Object.keys(formData).reduce((acc, key) => {
        acc[key] = formData[key] === '' ? null : formData[key]
        if (key.includes('gb') && formData[key]) {
          acc[key] = parseInt(formData[key])
        }
        if (key === 'price' && formData[key]) {
          acc[key] = parseFloat(formData[key])
        }
        return acc
      }, {})

      cleanData.device_type_id = deviceTypeId

      const response = await devicesAPI.create(cleanData)
      // Триггерим обновление статистики
      if (onDeviceChange) {
        onDeviceChange()
      }
      navigate(`/devices/${response.id}`)
    } catch (err) {
      setError('Ошибка при создании устройства. Проверьте данные.')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold text-white mb-6">Добавить новое устройство</h1>

      {error && <div className="alert-danger mb-6">{error}</div>}

      <form onSubmit={handleSubmit} className="dashboard-card p-8 space-y-6">
        {/* Обязательные поля */}
        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <label className="block text-slate-300 font-bold mb-2">Серийный номер *</label>
            <input
              type="text"
              name="serial_number"
              value={formData.serial_number}
              onChange={handleChange}
              required
              className="input"
              placeholder="SN12345"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Тип устройства *</label>
            <div className="space-y-2">
              <select
                name="device_type_id"
                value={formData.device_type_id}
                onChange={handleChange}
                disabled={customDeviceType.trim() !== ''}
                className="input disabled:opacity-50"
              >
                <option value="">Выберите тип</option>
                {deviceTypes.map(type => (
                  <option key={type.id} value={type.id}>{type.type_name}</option>
                ))}
              </select>
              {formData.device_type_id && !customDeviceType.trim() && (
                <button
                  type="button"
                  onClick={() => handleEditTypeClick(deviceTypes.find(t => t.id == formData.device_type_id))}
                  className="text-xs text-blue-400 hover:underline"
                >
                  ✍️ Отредактировать название
                </button>
              )}
              <div className="relative">
                <input
                  type="text"
                  placeholder="Или введите новый тип"
                  value={customDeviceType}
                  onChange={(e) => setCustomDeviceType(e.target.value)}
                  className="input"
                />
                {customDeviceType.trim() && (
                  <button
                    type="button"
                    onClick={() => setCustomDeviceType('')}
                    className="absolute right-2 top-2 text-slate-500 hover:text-slate-300"
                  >
                    ✕
                  </button>
                )}
              </div>
              {customDeviceType.trim() && (
                <p className="text-sm text-blue-400">✓ Новый тип будет создан: "{customDeviceType.trim()}"</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Инвентарный номер</label>
            <input
              type="text"
              name="inventory_number"
              value={formData.inventory_number}
              onChange={handleChange}
              className="input"
              placeholder="INV12345"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Модель</label>
            <input
              type="text"
              name="model"
              value={formData.model}
              onChange={handleChange}
              className="input"
              placeholder="Dell Inspiron 15"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Производитель</label>
            <input
              type="text"
              name="manufacturer"
              value={formData.manufacturer}
              onChange={handleChange}
              className="input"
              placeholder="Dell"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Процессор</label>
            <input
              type="text"
              name="processor"
              value={formData.processor}
              onChange={handleChange}
              className="input"
              placeholder="Intel i5"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">ОЗУ (ГБ)</label>
            <input
              type="number"
              name="ram_gb"
              value={formData.ram_gb}
              onChange={handleChange}
              className="input"
              placeholder="8"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Хранилище (ГБ)</label>
            <input
              type="number"
              name="storage_gb"
              value={formData.storage_gb}
              onChange={handleChange}
              className="input"
              placeholder="256"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Статус</label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="input"
            >
              <option value="На складе">На складе</option>
              <option value="Выдано">Выдано</option>
              <option value="В кабинете">В кабинете</option>
              <option value="Списан">Списан</option>
              <option value="В ремонте">В ремонте</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Исправность</label>
            <select
              name="operational_status"
              value={formData.operational_status}
              onChange={handleChange}
              className="input"
            >
              <option value="Исправно">Исправно</option>
              <option value="Неисправно">Неисправно</option>
              <option value="На проверке">На проверке</option>
              <option value="Неизвестно">Неизвестно</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Текущий пользователь</label>
            <input
              type="text"
              name="current_user"
              value={formData.current_user}
              onChange={handleChange}
              className="input"
              placeholder="Иван Иванов"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Матответственный</label>
            <input
              type="text"
              name="material_responsible"
              value={formData.material_responsible}
              onChange={handleChange}
              className="input"
              placeholder="Петр Петров"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Номер кабинета</label>
            <input
              type="text"
              name="room_number"
              value={formData.room_number}
              onChange={handleChange}
              className="input"
              placeholder="12"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">IP адрес</label>
            <input
              type="text"
              name="ip_address"
              value={formData.ip_address}
              onChange={handleChange}
              className="input"
              placeholder="192.168.1.10"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">MAC адрес</label>
            <input
              type="text"
              name="mac_address"
              value={formData.mac_address}
              onChange={handleChange}
              className="input"
              placeholder="00:1A:2B:3C:4D:5E"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Дата приобретения</label>
            <input
              type="date"
              name="purchase_date"
              value={formData.purchase_date}
              onChange={handleChange}
              className="input"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Срок службы до</label>
            <input
              type="date"
              name="warranty_until"
              value={formData.warranty_until}
              onChange={handleChange}
              className="input"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Цена (руб.)</label>
            <input
              type="number"
              name="price"
              value={formData.price}
              onChange={handleChange}
              className="input"
              placeholder="0.00"
              step="0.01"
              min="0"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-2">Содержание драгоценных металлов</label>
            <input
              type="text"
              name="precious_metals_content"
              value={formData.precious_metals_content}
              onChange={handleChange}
              className="input"
              placeholder="например: золото 5%, серебро 10%"
            />
          </div>
        </div>

        <div>
          <label className="block text-slate-300 font-bold mb-2">Спецификации</label>
          <textarea
            name="specifications"
            value={formData.specifications}
            onChange={handleChange}
            className="input"
            rows="3"
            placeholder="Дополнительные технические характеристики"
          />
        </div>

        <div>
          <label className="block text-slate-300 font-bold mb-2">Примечания</label>
          <textarea
            name="notes"
            value={formData.notes}
            onChange={handleChange}
            className="input"
            rows="3"
            placeholder="Дополнительная информация"
          />
        </div>

        <div className="flex space-x-4 pt-6">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 btn-primary"
          >
            {loading ? 'Сохранение...' : 'Сохранить'}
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

      {/* Модальное окно редактирования типа */}
      {showEditTypeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-80 backdrop-blur-sm">
          <div className="bg-slate-800/90 backdrop-blur-xl rounded-3xl shadow-2xl border border-slate-700/50 p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-bold text-white mb-4">Отредактировать тип устройства</h3>
            <input
              type="text"
              value={editingTypeName}
              onChange={(e) => setEditingTypeName(e.target.value)}
              className="input mb-4"
              placeholder="Название типа"
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowEditTypeModal(false)}
                className="px-4 py-2 text-slate-300 border-2 border-slate-600 rounded-xl hover:bg-slate-700/50 transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0"
              >
                Отмена
              </button>
              <button
                onClick={handleUpdateTypeName}
                className="px-4 py-2 btn-primary"
              >
                Сохранить
              </button>
            </div>
          </div>
        </div>
      )}
      <ScrollToTop />
    </div>
  )
}

export default DeviceCreate
