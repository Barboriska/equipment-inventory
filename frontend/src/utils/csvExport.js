/**
 * Утилиты для экспорта и импорта CSV
 */

/**
 * Скачивание CSV файла
 * @param {string} filename - имя файла
 * @param {string} csvContent - содержимое CSV
 */
export const downloadCSV = (filename, csvContent) => {
  const element = document.createElement('a')
  element.setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvContent))
  element.setAttribute('download', filename)
  element.style.display = 'none'
  document.body.appendChild(element)
  element.click()
  document.body.removeChild(element)
}

/**
 * Экспортировать устройства в CSV
 */
export const exportDevicesToCSV = async () => {
  try {
    const response = await fetch('/api/export/csv', {
      timeout: 10000
    })
    
    if (!response.ok) {
      throw new Error('Ошибка при экспорте')
    }
    
    const data = await response.json()
    downloadCSV(data.filename, data.data)
    
    return {
      success: true,
      message: `Экспортировано ${data.total} устройств`
    }
  } catch (error) {
    return {
      success: false,
      message: `Ошибка при экспорте: ${error.message}`
    }
  }
}

/**
 * Импортировать устройства из CSV
 * @param {File} file - CSV файл
 * @param {string} token - JWT токен администратора
 */
export const importDevicesFromCSV = async (file, token) => {
  try {
    const formData = new FormData()
    formData.append('file', file)
    
    const response = await fetch('/api/import/csv', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData,
      timeout: 30000
    })
    
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.detail || 'Ошибка при импорте')
    }
    
    const result = await response.json()
    return {
      success: true,
      ...result
    }
  } catch (error) {
    return {
      success: false,
      message: `Ошибка при импорте: ${error.message}`,
      added: 0,
      updated: 0,
      errors: 0
    }
  }
}

/**
 * Получить пример CSV с заголовками устройств
 */
export const getCSVTemplate = () => {
  const headers = [
    'serial_number',
    'inventory_number',
    'device_type',
    'model',
    'manufacturer',
    'processor',
    'ram_gb',
    'storage_gb',
    'specifications',
    'purchase_date',
    'warranty_until',
    'status',
    'operational_status',
    'current_user',
    'material_responsible',
    'room_number',
    'cabinet_number',
    'ip_address',
    'mac_address',
    'price',
    'precious_metals_content',
    'notes'
  ]
  
  const example = [
    headers.join(','),
    // Пример строки с данными
    [
      'SN123456',
      'INV001',
      'Компьютер',
      'Dell OptiPlex 7090',
      'Dell',
      'Intel Core i7-10700',
      '16',
      '512',
      'Ноутбук, SSD 512GB',
      '2023-01-15',
      '2025-01-15',
      'Выдано',
      'Исправно',
      'Иванов И.И.',
      'Петров П.П.',
      '301',
      '3A',
      '192.168.1.100',
      '00:1A:2B:3C:4D:5E',
      '45000',
      'Серебро, Золото',
      'Рабочее место программиста'
    ].join(',')
  ].join('\n')
  
  return example
}

/**
 * Экспортировать комплекты в CSV
 */
export const exportKitsToCSV = async () => {
  try {
    const response = await fetch('/api/export/kits/csv', {
      timeout: 10000
    })
    
    if (!response.ok) {
      throw new Error('Ошибка при экспорте')
    }
    
    const data = await response.json()
    downloadCSV(data.filename, data.data)
    
    return {
      success: true,
      message: `Экспортировано ${data.total} комплектов`
    }
  } catch (error) {
    return {
      success: false,
      message: `Ошибка при экспорте: ${error.message}`
    }
  }
}

/**
 * Экспортировать устройства с истекающей гарантией в CSV
 * @param {Array} devices - массив устройств
 */
export const exportWarrantyAttentionToCSV = (devices) => {
  try {
    const headers = [
      'id',
      'serial_number',
      'device_type',
      'model',
      'warranty_until',
      'status',
      'current_user',
      'material_responsible',
      'room_number',
      'price'
    ]

    const rows = devices.map(device => [
      device.id,
      device.serial_number,
      device.device_type || '',
      device.model || '',
      device.warranty_until || '',
      device.status || '',
      device.current_user || '',
      device.material_responsible || '',
      device.room_number || '',
      device.price || ''
    ])

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => {
        const str = cell?.toString() || ''
        // Экранируем запятые и кавычки
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`
        }
        return str
      }).join(','))
    ].join('\n')

    const filename = `warranty_attention_${new Date().toISOString().split('T')[0]}.csv`
    downloadCSV(filename, csvContent)

    return {
      success: true,
      message: `Экспортировано ${devices.length} устройств`
    }
  } catch (error) {
    return {
      success: false,
      message: `Ошибка при экспорте: ${error.message}`
    }
  }
}

/**
 * Импортировать комплекты из CSV
 * @param {File} file - CSV файл
 * @param {string} token - JWT токен администратора
 */
export const importKitsFromCSV = async (file, token) => {
  try {
    const formData = new FormData()
    formData.append('file', file)
    
    const response = await fetch('/api/import/kits/csv', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData,
      timeout: 30000
    })
    
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.detail || 'Ошибка при импорте')
    }
    
    const result = await response.json()
    return {
      success: true,
      ...result
    }
  } catch (error) {
    return {
      success: false,
      message: `Ошибка при импорте: ${error.message}`,
      added: 0,
      updated: 0,
      errors: 0
    }
  }
}

/**
 * Получить пример CSV для комплектов
 */
export const getKitsCSVTemplate = () => {
  const headers = [
    'name',
    'description',
    'template_name'
  ]
  
  const example = [
    headers.join(','),
    // Пример строк с данными
    [
      'Рабочее место разработчика',
      'Комплект для разработки и тестирования ПО',
      ''
    ].join(','),
    [
      'Серверный стенд',
      'Стенд для тестирования серверных конфигураций',
      ''
    ].join(',')
  ].join('\n')
  
  return example
}
