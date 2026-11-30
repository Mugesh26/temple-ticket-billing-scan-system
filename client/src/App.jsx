import React from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SettingsProvider } from './context/SettingsContext';

// Components & Pages
import Navbar from './components/Navbar';
import ChangePasswordModal from './components/ChangePasswordModal';
import ErrorBoundary from './components/ErrorBoundary';
import Login from './pages/Login';
import Counter from './pages/Counter';
import GateScan from './pages/GateScan';
import Admin from './pages/Admin';
import Reports from './pages/Reports';
import Settings from './pages/Settings';

// Route Guard Component
function ProtectedRoute({ children, allowedRoles }) {
  const { user, token, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-temple-sandalwood-light">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-temple-maroon border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs font-bold text-temple-maroon">Loading Temple System...</p>
        </div>
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // If not allowed, redirect to default screen for that role
    if (user.role === 'GATE') return <Navigate to="/gate" replace />;
    if (user.role === 'COUNTER') return <Navigate to="/counter" replace />;
    return <Navigate to="/login" replace />;
  }

  return children;
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-temple-sandalwood-light flex flex-col font-sans">
      <Navbar />

      {/* Forced Password Change Modal */}
      {user && user.must_change_password && (
        <ChangePasswordModal isOpen={true} />
      )}

      <main className="flex-1">
        <Routes>
          <Route path="/login" element={<Login />} />

          {/* Counter Screen (ADMIN, COUNTER) */}
          <Route
            path="/counter"
            element={
              <ProtectedRoute allowedRoles={['ADMIN', 'COUNTER']}>
                <Counter />
              </ProtectedRoute>
            }
          />

          {/* Gate Scanner Screen (ADMIN, GATE) */}
          <Route
            path="/gate"
            element={
              <ProtectedRoute allowedRoles={['ADMIN', 'GATE']}>
                <GateScan />
              </ProtectedRoute>
            }
          />

          {/* Admin Management Screen (ADMIN only) */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Admin />
              </ProtectedRoute>
            }
          />

          {/* Reports Screen (ADMIN only) */}
          <Route
            path="/reports"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Reports />
              </ProtectedRoute>
            }
          />

          {/* Settings Screen (ADMIN only) */}
          <Route
            path="/settings"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Settings />
              </ProtectedRoute>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <SettingsProvider>
          <Router>
            <AppRoutes />
          </Router>
        </SettingsProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
