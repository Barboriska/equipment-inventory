/**
 * Проверка статуса гарантии устройства
 * @param {string} warrantyUntil - Дата окончания гарантии (ISO формат)
 * @returns {Object} { isExpired, isExpiringSoon, daysUntilExpiry, status, color, label }
 */
export const checkWarrantyStatus = (warrantyUntil) => {
  if (!warrantyUntil) {
    return {
      isExpired: false,
      isExpiringSoon: false,
      daysUntilExpiry: null,
      status: 'no-data',
      color: 'gray',
      label: 'Нет данных'
    }
  }

  const today = new Date()
  const warrantyDate = new Date(warrantyUntil)
  const timeDiff = warrantyDate.getTime() - today.getTime()
  const daysUntilExpiry = Math.ceil(timeDiff / (1000 * 3600 * 24))

  // Гарантия истекла
  if (daysUntilExpiry < 0) {
    return {
      isExpired: true,
      isExpiringSoon: false,
      daysUntilExpiry: Math.abs(daysUntilExpiry),
      status: 'expired',
      color: 'red',
      label: 'Истекла'
    }
  }

  // Гарантия истекает в ближайшие 30 дней
  if (daysUntilExpiry <= 30) {
    return {
      isExpired: false,
      isExpiringSoon: true,
      daysUntilExpiry,
      status: 'expiring-soon',
      color: 'yellow',
      label: 'Истекает'
    }
  }

  // Гарантия истекает в ближайшие 90 дней
  if (daysUntilExpiry <= 90) {
    return {
      isExpired: false,
      isExpiringSoon: false,
      daysUntilExpiry,
      status: 'expiring-medium',
      color: 'orange',
      label: 'Скоро истечёт'
    }
  }

  // Гарантия действует
  return {
    isExpired: false,
    isExpiringSoon: false,
    daysUntilExpiry,
    status: 'active',
    color: 'green',
    label: 'Действует'
  }
}

/**
 * Получить текст tooltip для гарантии
 * @param {string} warrantyUntil - Дата окончания гарантии
 * @returns {string}
 */
export const getWarrantyTooltip = (warrantyUntil) => {
  const status = checkWarrantyStatus(warrantyUntil)
  
  if (!warrantyUntil) {
    return 'Дата гарантии не указана'
  }

  const formattedDate = new Date(warrantyUntil).toLocaleDateString('ru-RU')

  if (status.isExpired) {
    return `⚠️ Гарантия истекла ${formattedDate}\nПрошло дней: ${status.daysUntilExpiry}`
  }

  if (status.isExpiringSoon) {
    return `⚡ Гарантия истекает ${formattedDate}\nОсталось дней: ${status.daysUntilExpiry}`
  }

  if (status.status === 'expiring-medium') {
    return `Гарантия до ${formattedDate}\nОсталось дней: ${status.daysUntilExpiry}`
  }

  return `Гарантия действует до ${formattedDate}\nОсталось дней: ${status.daysUntilExpiry}`
}
