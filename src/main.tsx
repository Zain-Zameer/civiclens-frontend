import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'sonner'

import App from './App'
import './index.css'
import { bootstrapAuth, bootstrapTheme, useTheme } from './lib/store'

bootstrapTheme()
bootstrapAuth()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 20_000, refetchOnWindowFocus: false, retry: 1 },
  },
})

function Root() {
  const theme = useTheme((s) => s.theme)
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
        <Toaster
          position="top-center"
          theme={theme}
          offset={12}
          toastOptions={{
            style: {
              borderRadius: '12px',
              border: '1px solid rgb(var(--border))',
              background: 'rgb(var(--surface))',
              color: 'rgb(var(--text))',
              fontFamily: '"Inter Variable", Inter, system-ui, sans-serif',
              fontSize: '0.9375rem',
              fontWeight: 500,
              boxShadow: 'var(--shadow-raised)',
            },
          }}
        />
      </BrowserRouter>
    </QueryClientProvider>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
)

/* PWA: cache the app shell so a cold start works offline */
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* the offline shell is a bonus, never a blocker */
    })
  })
}
