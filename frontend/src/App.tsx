import { useCallback, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Toast, type ToastMessage } from './components/Toast';
import { AuthProvider } from './context/AuthContext';
import { useRouter } from './hooks/useRouter';
import { AdminAuthPage } from './pages/AdminAuthPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuthPage } from './pages/AuthPage';
import { EventDetailsPage } from './pages/EventDetailsPage';
import { EventsDashboardPage } from './pages/EventsDashboardPage';
import { HomePage } from './pages/HomePage';
import { MyBookingsPage } from './pages/MyBookingsPage';

function AppShell() {
  const { pathname, search, navigate } = useRouter();
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback(
    (type: 'success' | 'error' | 'info', text: string) => {
      setToast({ id: Date.now(), type, text });
    },
    [],
  );

  const renderPage = () => {
    if (pathname === '/') {
      return <HomePage onNavigate={navigate} onToast={showToast} />;
    }
    if (pathname === '/auth') {
      return <AuthPage onNavigate={navigate} onToast={showToast} />;
    }
    if (pathname === '/admin/auth') {
      return <AdminAuthPage onNavigate={navigate} onToast={showToast} />;
    }
    if (pathname === '/events') {
      return (
        <EventsDashboardPage
          search={search}
          onNavigate={navigate}
          onToast={showToast}
        />
      );
    }
    if (pathname.startsWith('/events/')) {
      const eventId = pathname.slice('/events/'.length);
      return (
        <EventDetailsPage
          eventId={eventId}
          onNavigate={navigate}
          onToast={showToast}
        />
      );
    }
    if (pathname === '/bookings') {
      return (
        <ProtectedRoute allowedRole="customer" onRedirect={navigate}>
          <MyBookingsPage onNavigate={navigate} onToast={showToast} />
        </ProtectedRoute>
      );
    }
    if (pathname === '/admin') {
      return (
        <ProtectedRoute allowedRole="admin" onRedirect={navigate}>
          <AdminDashboardPage onToast={showToast} />
        </ProtectedRoute>
      );
    }
    return <HomePage onNavigate={navigate} onToast={showToast} />;
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar currentPath={pathname} onNavigate={navigate} />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
      <main className="flex-1">{renderPage()}</main>
      <Footer onNavigate={navigate} />
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

export default App;
