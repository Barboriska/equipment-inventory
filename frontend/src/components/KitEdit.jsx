import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { kitsAPI, devicesAPI } from '../api/client'
import ScrollToTop from './ScrollToTop'

function KitEdit({ onKitChange }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [kit, setKit] = useState(null)
  const [availableDevices, setAvailableDevices] = useState([])
  const [availableDocuments, setAvailableDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  
  const [formData, setFormData] = useState({
    name: '',
    description: ''
  })
  
  const [selectedDevices, setSelectedDevices] = useState({})
  const [selectedDocuments, setSelectedDocuments] = useState({})
  const [showNewDocForm, setShowNewDocForm] = useState(false)
  const [newDocForm, setNewDocForm] = useState({ name: '', description: '' })
  const [addingDoc, setAddingDoc] = useState(false)
  const [editingDocId, setEditingDocId] = useState(null)
  const [editingDocForm, setEditingDocForm] = useState({ name: '', description: '' })
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        
        // Загружаем комплект
        const kitResponse = await kitsAPI.getById(id)
        setKit(kitResponse)
        setFormData({
          name: kitResponse.name,
          description: kitResponse.description || ''
        })
        
        // Инициализируем выбранные устройства
        const selected = {}
        kitResponse.devices.forEach(device => {
          selected[device.device_id] = {
            device_id: device.device_id,
            quantity: device.quantity
          }
        })
        setSelectedDevices(selected)
        
        // Инициализируем выбранные документы
        const selectedDocs = {}
        kitResponse.documents.forEach(doc => {
          selectedDocs[doc.document_id] = {
            document_id: doc.document_id,
            name: doc.name,
            present: true
          }
        })
        setSelectedDocuments(selectedDocs)
        
        // Загружаем доступные устройства
        const devicesResponse = await devicesAPI.list(0, 1000)
        setAvailableDevices(Array.isArray(devicesResponse) ? devicesResponse : [])
        
        // Загружаем доступные документы
        const docsResponse = await kitsAPI.listDocuments()
        setAvailableDocuments(Array.isArray(docsResponse) ? docsResponse : [])
      } catch (err) {
        setError('Ошибка при загрузке данных')
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [id])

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

  const toggleDocument = (documentId, documentName) => {
    setSelectedDocuments(prev => {
      const newSelected = { ...prev }
      if (newSelected[documentId]) {
        delete newSelected[documentId]
      } else {
        newSelected[documentId] = { document_id: documentId, name: documentName, present: true }
      }
      return newSelected
    })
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
      setSelectedDocuments(prev => ({
        ...prev,
        [newDoc.id]: { document_id: newDoc.id, name: newDoc.name, present: true }
      }))
      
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

  const handleDeleteDocument = async (documentId, documentName) => {
    if (!window.confirm(`Вы уверены, что хотите удалить документ "${documentName}"? Это удалит тип документа из системы для всех комплектов.`)) {
      return
    }

    try {
      await kitsAPI.deleteDocument(documentId)
      
      // Удаляем документ из списка доступных
      setAvailableDocuments(availableDocuments.filter(doc => doc.id !== documentId))
      
      // Если документ был выбран, удаляем его из выбранных
      if (selectedDocuments[documentId]) {
        setSelectedDocuments(prev => {
          const newSelected = { ...prev }
          delete newSelected[documentId]
          return newSelected
        })
      }
      
      setError(null)
    } catch (err) {
      setError('Ошибка при удалении документа')
      console.error(err)
    }
  }

  const selectAllDocuments = () => {
    const allSelected = {}
    availableDocuments.forEach(doc => {
      allSelected[doc.id] = { document_id: doc.id, name: doc.name, present: true }
    })
    setSelectedDocuments(allSelected)
  }

  const unselectAllDocuments = () => {
    setSelectedDocuments({})
  }

  const removeDocumentFromKit = (documentId) => {
    setSelectedDocuments(prev => {
      const newSelected = { ...prev }
      delete newSelected[documentId]
      return newSelected
    })
  }

  const handleEditDocumentStart = (doc) => {
    setEditingDocId(doc.id)
    setEditingDocForm({ name: doc.name, description: doc.description || '' })
  }

  const handleEditDocumentSave = async (documentId) => {
    if (!editingDocForm.name.trim()) {
      setError('Название документа обязательно')
      return
    }

    try {
      const updatedDoc = await kitsAPI.updateDocument(documentId, {
        name: editingDocForm.name,
        description: editingDocForm.description
      })

      // Обновляем документ в списке доступных
      setAvailableDocuments(availableDocuments.map(doc =>
        doc.id === documentId ? updatedDoc : doc
      ))

      // Обновляем в выбранных если он там есть
      if (selectedDocuments[documentId]) {
        setSelectedDocuments(prev => ({
          ...prev,
          [documentId]: {
            ...prev[documentId],
            name: updatedDoc.name
          }
        }))
      }

      setEditingDocId(null)
      setError(null)
    } catch (err) {
      setError('Ошибка при обновлении документа')
      console.error(err)
    }
  }

  const handleEditDocumentCancel = () => {
    setEditingDocId(null)
    setEditingDocForm({ name: '', description: '' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError(null)

    try {
      const devices = Object.values(selectedDevices)
      const documents = Object.values(selectedDocuments)

      console.log('[KitEdit] Submitting:', { devices, documents })

      const updateData = {
        name: formData.name,
        description: formData.description,
        devices: devices,
        documents: documents
      }

      await kitsAPI.update(id, updateData)
      // Триггерим обновление статистики
      if (onKitChange) {
        onKitChange()
      }
      navigate(`/kits/${id}`)
    } catch (err) {
      setError('Ошибка при обновлении комплекта')
      console.error('[KitEdit] Update error:', err)
    } finally {
      setSaving(false)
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
    <div className="max-w-4xl mx-auto px-2 md:px-0">
      <h1 className="text-2xl md:text-3xl font-bold text-white mb-6">Редактировать комплект: {kit.name}</h1>

      {error && <div className="alert-danger mb-6 text-sm">{error}</div>}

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
              />
            </div>
          </div>
        </div>

        {/* Выбор устройств */}
        <div className="dashboard-card p-6">
          <h2 className="text-xl font-bold text-white mb-4">Устройства в комплекте</h2>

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

        {/* Выбор документов и ведомостей */}
        <div className="dashboard-card p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-white">Документы и ведомости в составе</h2>
            <button
              type="button"
              onClick={() => setShowNewDocForm(!showNewDocForm)}
              className="btn-primary text-sm"
            >
              {showNewDocForm ? 'Отмена' : '+ Добавить документ'}
            </button>
          </div>

          {/* Кнопки для выбора всех/отмены всех */}
          {availableDocuments.length > 0 && (
            <div className="flex gap-2 mb-4">
              <button
                type="button"
                onClick={selectAllDocuments}
                className="btn-success text-sm"
              >
                ✓ Выбрать все
              </button>
              <button
                type="button"
                onClick={unselectAllDocuments}
                className="btn-secondary text-sm"
              >
                ✕ Отменить все
              </button>
            </div>
          )}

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
            <div className="space-y-3">
              {availableDocuments.map(doc => (
                <div key={doc.id} className={`p-3 border rounded-xl ${editingDocId === doc.id ? 'border-blue-500 bg-blue-900/20' : 'border-slate-700/50 hover:bg-slate-700/30'}`}>
                  {editingDocId === doc.id ? (
                    // Режим редактирования
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-medium text-slate-300 mb-1">Название</label>
                        <input
                          type="text"
                          value={editingDocForm.name}
                          onChange={(e) => setEditingDocForm({ ...editingDocForm, name: e.target.value })}
                          className="input"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-300 mb-1">Описание</label>
                        <input
                          type="text"
                          value={editingDocForm.description}
                          onChange={(e) => setEditingDocForm({ ...editingDocForm, description: e.target.value })}
                          className="input"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleEditDocumentSave(doc.id)}
                          className="btn-success text-sm"
                        >
                          ✓ Сохранить
                        </button>
                        <button
                          type="button"
                          onClick={handleEditDocumentCancel}
                          className="btn-secondary text-sm"
                        >
                          ✕ Отмена
                        </button>
                      </div>
                    </div>
                  ) : (
                    // Режим просмотра
                    <div className="flex items-center justify-between">
                      <div className="flex items-center flex-1">
                        <input
                          type="checkbox"
                          id={`doc-${doc.id}`}
                          checked={!!selectedDocuments[doc.id]}
                          onChange={() => toggleDocument(doc.id, doc.name)}
                          className="h-4 w-4"
                        />
                        <label htmlFor={`doc-${doc.id}`} className="ml-3 flex-1 cursor-pointer">
                          <p className="font-medium text-white">{doc.name}</p>
                          {doc.description && <p className="text-sm text-slate-400">{doc.description}</p>}
                        </label>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-3 py-1 rounded-xl text-sm font-medium ${selectedDocuments[doc.id] ? 'badge-success' : 'badge-info'}`}>
                          {selectedDocuments[doc.id] ? 'Включен' : 'Исключен'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleEditDocumentStart(doc)}
                          className="btn-primary text-sm"
                          title="Редактировать документ"
                        >
                          ✎
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteDocument(doc.id, doc.name)}
                          className="btn-danger text-sm"
                          title="Удалить тип документа из системы"
                        >
                          🗑
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {Object.keys(selectedDocuments).length > 0 && (
            <div className="mt-4 bg-green-900/20 border border-green-700/30 rounded-xl p-4">
              <p className="text-green-400 font-semibold">
                Выбрано документов: <span className="text-lg">{Object.keys(selectedDocuments).length}</span>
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
            {saving ? 'Сохранение...' : 'Сохранить изменения'}
          </button>
          <button
            type="button"
            onClick={() => navigate(`/kits/${id}`)}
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

export default KitEdit
