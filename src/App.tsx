import React, { useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { OfflineIndicator } from './components/PWAInstallBanner.tsx';
import { TopNav } from './components/TopNav.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { FoodFlowProvider, useFoodFlow } from './context/FoodFlowContext.tsx';
import { BranchDashboard } from './portals/BranchDashboard.tsx';
import { CustomerPortal } from './portals/CustomerPortal.tsx';
import { KDSPortal } from './portals/KDSPortal.tsx';
import { OwnerPresentationPortal } from './portals/OwnerPresentationPortal.tsx';
import { SuperAdminDashboard } from './portals/SuperAdminDashboard.tsx';
import { WorkerPWAPortal } from './portals/WorkerPWAPortal.tsx';

export type CustomerSection = 'menu' | 'orders' | 'account' | 'support' | 'presentation';

const FoodFlowShell: React.FC = () => {
  const { role } = useAuth();
  const { activePortal, setActivePortal } = useFoodFlow();
  const [customerSection, setCustomerSection] = useState<CustomerSection>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('view') === 'presentation') return 'presentation';
    }
    return 'menu';
  });
  const [cartOpen, setCartOpen] = useState(false);

  // Enforce strict role guard if role changes
  useEffect(() => {
    if (role === 'customer' && activePortal !== 'customer') {
      setActivePortal('customer');
    }
  }, [role, activePortal, setActivePortal]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F7]">
      <TopNav
        customerSection={customerSection}
        onSelectCustomerSection={(sec) => {
          setActivePortal('customer');
          setCustomerSection(sec);
        }}
        onOpenCart={() => setCartOpen(true)}
      />

      {activePortal === 'customer' && customerSection === 'presentation' && (
        <OwnerPresentationPortal onOpenStorefront={() => setCustomerSection('menu')} />
      )}
      {activePortal === 'customer' && customerSection !== 'presentation' && (
        <CustomerPortal
          section={customerSection}
          onChangeSection={setCustomerSection}
          cartOpen={cartOpen}
          onCloseCart={() => setCartOpen(false)}
          onOpenCart={() => setCartOpen(true)}
        />
      )}
      {activePortal === 'admin' && role === 'super_admin' && <SuperAdminDashboard />}
      {activePortal === 'branch' && (role === 'super_admin' || role === 'branch_manager') && (
        <BranchDashboard />
      )}
      {activePortal === 'kds' &&
        (role === 'super_admin' || role === 'branch_manager' || role === 'kitchen_staff') && (
          <KDSPortal />
        )}
      {activePortal === 'worker' && role !== 'customer' && <WorkerPWAPortal />}
    </div>
  );
};

const MapsRootWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { mapsApiKey } = useFoodFlow();
  if (!mapsApiKey) return <>{children}</>;
  return <APIProvider apiKey={mapsApiKey}>{children}</APIProvider>;
};

export default function App() {
  const [mapsQuotaReached, setMapsQuotaReached] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaReached(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  return (
    <ErrorBoundary>
      {mapsQuotaReached && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <OfflineIndicator />
      <AuthProvider>
        <FoodFlowProvider>
          <MapsRootWrapper>
            <FoodFlowShell />
          </MapsRootWrapper>
        </FoodFlowProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
