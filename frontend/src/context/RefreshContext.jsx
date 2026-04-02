import { createContext, useContext, useState, useCallback } from 'react'

const RefreshContext = createContext()

export function RefreshProvider({ children }) {
  const [refreshCounter, setRefreshCounter] = useState(0)

  // Увеличиваем счетчик для триггера обновления
  const triggerRefresh = useCallback(() => {
    setRefreshCounter(prev => prev + 1)
  }, [])

  return (
    <RefreshContext.Provider value={{ refreshCounter, triggerRefresh }}>
      {children}
    </RefreshContext.Provider>
  )
}

export function useRefresh() {
  const context = useContext(RefreshContext)
  if (!context) {
    throw new Error('useRefresh must be used within a RefreshProvider')
  }
  return context
}
