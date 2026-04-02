/**
 * Проверка статуса ТО комплекта
 * @param {string} nextMaintenanceDate - Дата следующего ТО (ISO формат)
 * @returns {Object} { isOverdue, isDueSoon, daysUntilDue, status, color, label }
 */
export const checkMaintenanceStatus = (nextMaintenanceDate) => {
  if (!nextMaintenanceDate) {
    return {
      isOverdue: false,
      isDueSoon: false,
      daysUntilDue: null,
      status: 'no-data',
      color: 'gray',
      label: 'Нет данных'
    }
  }

  const today = new Date()
  const dueDate = new Date(nextMaintenanceDate)
  const timeDiff = dueDate.getTime() - today.getTime()
  const daysUntilDue = Math.ceil(timeDiff / (1000 * 3600 * 24))

  // ТО просрочено
  if (daysUntilDue < 0) {
    return {
      isOverdue: true,
      isDueSoon: false,
      daysUntilDue: Math.abs(daysUntilDue),
      status: 'overdue',
      color: 'red',
      label: 'Просрочено'
    }
  }

  // ТО в ближайшие 14 дней
  if (daysUntilDue <= 14) {
    return {
      isOverdue: false,
      isDueSoon: true,
      daysUntilDue,
      status: 'due-soon',
      color: 'yellow',
      label: 'Скоро'
    }
  }

  // ТО в ближайшие 30 дней
  if (daysUntilDue <= 30) {
    return {
      isOverdue: false,
      isDueSoon: false,
      daysUntilDue,
      status: 'due-medium',
      color: 'orange',
      label: 'Внимание'
    }
  }

  // ТО в норме
  return {
    isOverdue: false,
    isDueSoon: false,
    daysUntilDue,
    status: 'ok',
    color: 'green',
    label: 'В норме'
  }
}

/**
 * Получить текст tooltip для ТО
 * @param {string} nextMaintenanceDate - Дата следующего ТО
 * @param {string} lastMaintenanceDate - Дата последнего ТО
 * @returns {string}
 */
export const getMaintenanceTooltip = (nextMaintenanceDate, lastMaintenanceDate = null) => {
  const status = checkMaintenanceStatus(nextMaintenanceDate)
  
  if (!nextMaintenanceDate) {
    return 'ТО не настроено'
  }

  const formattedNext = new Date(nextMaintenanceDate).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })

  let tooltip = `Следующее ТО: ${formattedNext}`

  if (status.isOverdue) {
    tooltip = `⚠️ ТО просрочено!\n${tooltip}\nПрошло дней: ${status.daysUntilDue}`
  } else if (status.isDueSoon) {
    tooltip = `⚡ ТО скоро!\n${tooltip}\nОсталось дней: ${status.daysUntilDue}`
  } else {
    tooltip = `${tooltip}\nОсталось дней: ${status.daysUntilDue}`
  }

  if (lastMaintenanceDate) {
    const formattedLast = new Date(lastMaintenanceDate).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    })
    tooltip += `\nПоследнее ТО: ${formattedLast}`
  }

  return tooltip
}

/**
 * Интервалы ТО
 */
export const MAINTENANCE_INTERVALS = [
  { value: 'Ежемесячно', label: 'Ежемесячно', months: 1 },
  { value: 'Раз в 2 месяца', label: 'Раз в 2 месяца', months: 2 },
  { value: 'Ежеквартально', label: 'Ежеквартально', months: 3 },
  { value: 'Раз в 6 месяцев', label: 'Раз в 6 месяцев', months: 6 },
  { value: 'Ежегодно', label: 'Ежегодно', months: 12 }
]
