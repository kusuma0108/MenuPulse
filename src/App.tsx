import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MenuPulseProvider } from './store/MenuPulseContext';
import { ToastViewport } from './components/shared/ToastViewport';
import { LandingPage } from './pages/LandingPage';
import { CustomerMenuPage } from './pages/CustomerMenuPage';
import { OwnerDashboardPage } from './pages/OwnerDashboardPage';

export function App() {
  return (
    <MenuPulseProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/menu" element={<CustomerMenuPage />} />
          <Route path="/dashboard" element={<OwnerDashboardPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastViewport />
      </BrowserRouter>
    </MenuPulseProvider>
  );
}

export default App;
