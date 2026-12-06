import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MenuPulseProvider } from './store/MenuPulseContext';
import { ToastViewport } from './components/shared/ToastViewport';
import { PulseWaveform } from './components/shared/PulseLogo';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const CustomerMenuPage = lazy(() =>
  import('./pages/CustomerMenuPage').then((m) => ({
    default: m.CustomerMenuPage,
  }))
);
const OwnerDashboardPage = lazy(() =>
  import('./pages/OwnerDashboardPage').then((m) => ({
    default: m.OwnerDashboardPage,
  }))
);

function PageLoader() {
  return (
    <div className="min-h-screen bg-[#F8F6F0] flex flex-col items-center justify-center gap-3 text-[#203D32]">
      <div className="h-11 w-11 rounded-2xl bg-[#203D32] text-[#F2D98C] flex items-center justify-center">
        <PulseWaveform className="h-5" />
      </div>
      <p className="text-xs font-medium text-[#5C635A]">Loading MenuPulse…</p>
    </div>
  );
}

export function App() {
  return (
    <MenuPulseProvider>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/menu" element={<CustomerMenuPage />} />
            <Route path="/dashboard" element={<OwnerDashboardPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <ToastViewport />
      </BrowserRouter>
    </MenuPulseProvider>
  );
}

export default App;
