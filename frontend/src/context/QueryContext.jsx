import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'

export function QueryProvider({ children }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Стратегия кэширования
            staleTime: 1000 * 60 * 5, // 5 минут - данные считаются свежими
            gcTime: 1000 * 60 * 10, // 10 минут - время жизни в кэше
            retry: 2, // Повторять запрос 2 раза при ошибке
            refetchOnWindowFocus: false, // Не обновлять при фокусе окна
            refetchOnReconnect: true, // Обновлять при восстановлении соединения
          },
        },
      })
  )

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  )
}
