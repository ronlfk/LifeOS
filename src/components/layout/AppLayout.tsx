import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useData } from '@/context/DataContext';
import { ErrorBanner } from '@/components/ui';
import { MobileSidebar, Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppLayout() {
  const [navOpen, setNavOpen] = useState(false);
  const { error } = useData();

  return (
    <div className="aurora min-h-screen bg-bg">
      <Sidebar />
      <MobileSidebar open={navOpen} onClose={() => setNavOpen(false)} />
      <div className="relative z-10 lg:ps-66">
        <Topbar onOpenNav={() => setNavOpen(true)} />
        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8">
          {error ? <ErrorBanner message={error} /> : null}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
