import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { SyncGate } from './components/SyncGate.jsx'
import { LanguageProvider } from './i18n/index.jsx'
import { AuthProvider } from './state/AuthContext.jsx'
import { DataProvider } from './state/DataContext.jsx'
import { SyncProvider } from './state/SyncContext.jsx'
import { SocialProvider } from './state/SocialContext.jsx'
import { SocialGate } from './components/social/SocialGate.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LanguageProvider>
      <AuthProvider>
        <DataProvider>
          <SyncProvider>
            <SocialProvider>
              <SyncGate>
                <SocialGate>
                  <App />
                </SocialGate>
              </SyncGate>
            </SocialProvider>
          </SyncProvider>
        </DataProvider>
      </AuthProvider>
    </LanguageProvider>
  </StrictMode>,
)
