import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AuthProvider } from './contexts/AuthContext.tsx';
import { ClubBrandingProvider } from './contexts/ClubBrandingContext.tsx';
import { PWAProvider } from './contexts/PWAContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <ClubBrandingProvider>
      <PWAProvider>
        <App />
      </PWAProvider>
    </ClubBrandingProvider>
  </AuthProvider>,
);
