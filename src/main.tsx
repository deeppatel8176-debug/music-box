import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from './App'
import { SettingsProvider } from './contexts/SettingsContext'
import { ToastProvider } from './contexts/ToastContext'
import { LibraryProvider } from './contexts/LibraryContext'
import { PlayerProvider } from './contexts/PlayerContext'
import './styles/index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ToastProvider>
      <SettingsProvider>
        <LibraryProvider>
          <PlayerProvider>
            <App />
          </PlayerProvider>
        </LibraryProvider>
      </SettingsProvider>
    </ToastProvider>
  </React.StrictMode>
)
