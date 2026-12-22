import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { DataProvider } from '@/context/DataContext';
import { ToastProvider } from '@/context/ToastContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute, PublicOnlyRoute } from '@/components/layout/ProtectedRoute';
import { FullScreenLoader } from '@/components/ui';
import { UpdatePrompt } from '@/components/UpdatePrompt';
import { firebaseReady, ownerConfigured } from '@/lib/firebase';

import Login from '@/pages/auth/Login';
import SetupRequired from '@/pages/SetupRequired';
import NotFound from '@/pages/NotFound';

const Dashboard = lazy(() => import('@/pages/Dashboard'));
const Goals = lazy(() => import('@/pages/Goals'));
const Tasks = lazy(() => import('@/pages/Tasks'));
const Habits = lazy(() => import('@/pages/Habits'));
const Finance = lazy(() => import('@/pages/Finance'));
const Vocabulary = lazy(() => import('@/pages/Vocabulary'));
const Analytics = lazy(() => import('@/pages/Analytics'));
const Achievements = lazy(() => import('@/pages/Achievements'));
const Settings = lazy(() => import('@/pages/Settings'));

export default function App() {
  if (!firebaseReady || !ownerConfigured) {
    return (
      <ToastProvider>
        <SetupRequired />
      </ToastProvider>
    );
  }

  return (
    <BrowserRouter>
      <ToastProvider>
        <UpdatePrompt />
        <AuthProvider>
          <DataProvider>
            <Suspense fallback={<FullScreenLoader />}>
              <Routes>
                <Route element={<PublicOnlyRoute />}>
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Navigate to="/login" replace />} />
                  <Route path="/forgot-password" element={<Navigate to="/login" replace />} />
                </Route>

                <Route element={<ProtectedRoute />}>
                  <Route element={<AppLayout />}>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/goals" element={<Goals />} />
                    <Route path="/tasks" element={<Tasks />} />
                    <Route path="/habits" element={<Habits />} />
                    <Route path="/finance" element={<Finance />} />
                    <Route path="/vocabulary" element={<Vocabulary />} />
                    <Route path="/analytics" element={<Analytics />} />
                    <Route path="/achievements" element={<Achievements />} />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="*" element={<NotFound />} />
                  </Route>
                </Route>

                <Route path="/index.html" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </DataProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
