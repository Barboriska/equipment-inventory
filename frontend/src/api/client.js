import axios from 'axios'

// Конфигурируем API базовый URL
// Для Docker используем относительный путь - запросы идут на тот же хост
const API_BASE_URL = '/api'

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // 10 секунд таймаут
})

// Request interceptor
apiClient.interceptors.request.use(
  config => {
    // Добавляем токен авторизации если он есть
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  error => {
    return Promise.reject(error)
  }
)

// Response interceptor
apiClient.interceptors.response.use(
  response => {
    return response.data
  },
  error => {
    // Пытаемся получить JSON из ошибки, если он есть
    let errorData = error.response?.data
    try {
      if (typeof errorData === 'string') {
        errorData = JSON.parse(errorData)
      }
    } catch (e) {
      // Если не удается распарсить, используем сообщение об ошибке
      errorData = { detail: errorData || error.message }
    }

    // Создаем ошибку с правильным сообщением
    const apiError = new Error(errorData?.detail || error.message)
    apiError.status = error.response?.status
    apiError.data = errorData

    return Promise.reject(apiError)
  }
)

// Device Types
export const deviceTypesAPI = {
  list: () => apiClient.get('/device-types'),
  create: (data) => apiClient.post('/device-types', data),
  update: (id, data) => apiClient.put(`/device-types/${id}`, data),
}

// Devices
export const devicesAPI = {
  list: (skip = 0, limit = 20, sort_by = 'warranty_until', sort_order = 'desc', signal = null) => 
    apiClient.get('/devices', { params: { skip, limit, sort_by, sort_order }, signal }),
  getAll: (signal = null) => apiClient.get('/devices', { params: { skip: 0, limit: 1000, sort_by: 'id', sort_order: 'asc' }, signal }),
  create: (data) => apiClient.post('/devices', data),
  getById: (id) => apiClient.get(`/devices/${id}`),
  update: (id, data) => apiClient.put(`/devices/${id}`, data),
  delete: (id) => apiClient.delete(`/devices/${id}`),
  deleteAll: () => apiClient.delete('/devices/all'),
  search: (filters, skip = 0, limit = 100) =>
    apiClient.post('/devices/search', filters, { params: { skip, limit } }),
  getHistory: (id) => apiClient.get(`/devices/${id}/history`),
  getCount: (signal = null) => apiClient.get('/devices/count', { signal }),
  getExpiringWarranty: (days = 30, skip = 0, limit = 100, signal = null) =>
    apiClient.get('/devices/expiring-warranty', { params: { days, skip, limit }, signal }),
  getExpiringWarrantyCount: (days = 30, signal = null) =>
    apiClient.get('/devices/expiring-warranty/count', { params: { days }, signal }),
  generateQRCode: async (id) => {
    try {
      const response = await fetch(`/api/devices/${id}/qrcode`)
      if (!response.ok) throw new Error('Ошибка при генерации QR-кода')
      const blob = await response.blob()
      return blob
    } catch (err) {
      console.error('Ошибка при загрузке QR-кода:', err)
      throw err
    }
  },
  generateTag: async (id) => {
    try {
      const response = await fetch(`/api/devices/${id}/tag`)
      if (!response.ok) throw new Error('Ошибка при генерации бирки')
      const blob = await response.blob()
      return blob
    } catch (err) {
      console.error('Ошибка при загрузке бирки:', err)
      throw err
    }
  }
}

// Statistics
export const statisticsAPI = {
  get: () => apiClient.get('/statistics'),
}

// Export
export const exportAPI = {
  csv: () => apiClient.get('/export/csv'),
  json: () => apiClient.get('/export/json'),
  excel: () => apiClient.get('/export/excel'),
}

// Health
export const healthAPI = {
  check: (signal = null) => apiClient.get('/health', { signal }),
}

// Kits (Комплекты)
export const kitsAPI = {
  list: (skip = 0, limit = 100, signal = null) => apiClient.get('/kits', { params: { skip, limit }, signal }),
  create: (data) => apiClient.post('/kits', data),
  getById: (id) => apiClient.get(`/kits/${id}`),
  update: (id, data) => apiClient.put(`/kits/${id}`, data),
  delete: (id) => apiClient.delete(`/kits/${id}`),
  search: (filters, skip = 0, limit = 100) =>
    apiClient.post('/kits/search', filters, { params: { skip, limit } }),
  addDevice: (kitId, deviceData) => apiClient.post(`/kits/${kitId}/devices`, deviceData),
  removeDevice: (kitId, deviceId) => apiClient.delete(`/kits/${kitId}/devices/${deviceId}`),
  updateDeviceQuantity: (kitId, deviceId, quantityData) => apiClient.put(`/kits/${kitId}/devices/${deviceId}`, quantityData),
  getStatistics: () => apiClient.get('/kits/statistics'),
  listDocuments: () => apiClient.get('/kits/kit-documents'),
  createDocument: (data) => apiClient.post('/kits/kit-documents', data),
  updateDocument: (documentId, data) => apiClient.put(`/kits/kit-documents/${documentId}`, data),
  deleteDocument: (documentId) => apiClient.delete(`/kits/kit-documents/${documentId}`),
  addDocumentToKit: (kitId, documentId) => apiClient.post(`/kits/${kitId}/documents/${documentId}`),
  removeDocumentFromKit: (kitId, documentId) => apiClient.delete(`/kits/${kitId}/documents/${documentId}`),
  // ТО комплектов
  getMaintenance: (kitId) => apiClient.get(`/kits/${kitId}/maintenance`),
  createMaintenance: (kitId, data) => apiClient.post(`/kits/${kitId}/maintenance`, data),
  updateMaintenance: (kitId, data) => apiClient.put(`/kits/${kitId}/maintenance`, data),
  completeMaintenance: (kitId) => apiClient.post(`/kits/${kitId}/maintenance/complete`),
  getMaintenanceLogs: (kitId) => apiClient.get(`/kits/${kitId}/maintenance/logs`),
  getOverdueMaintenance: () => apiClient.get('/kits/maintenance/overdue')
}

export default apiClient
