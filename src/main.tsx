import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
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
      {/* reducedMotion="user": framer-motion drops movement (keeps fades) when
          the phone asks for reduced motion. The CSS rule in index.css only
          reaches CSS animations, so this is the half that was missing. */}
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <App />
          {/* styled from tokens in index.css; top-centre, below the notch */}
          <Toaster position="top-center" theme={theme} offset="max(env(safe-area-inset-top), 12px)" gap={8} />
        </BrowserRouter>
      </MotionConfig>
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
