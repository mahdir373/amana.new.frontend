import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

import MainLayout from './components/layouts/MainLayout';

import Login from './pages/auth/Login';
import Register from './pages/auth/Register';

import TeamLeaderDashboard from './pages/teamLeader/Dashboard';
import CreateDailyLog from './pages/teamLeader/CreateDailyLog';
import EditDailyLog from './pages/teamLeader/EditDailyLog';
import ViewDailyLog from './pages/teamLeader/ViewDailyLog';

import ManagerDashboard from './pages/manager/Dashboard';
import AllLogs from './pages/manager/AllLogs';
import LogDetails from './pages/manager/LogDetails';

const homeFor = (user) => (user?.role === 'Manager' ? '/manager' : '/');

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // מנהל שנכנס לדף של ראש צוות (למשל "/") מועבר ללוח שלו – במקום לולאת הפניות
  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return <Navigate to={homeFor(user)} replace />;
  }

  return children;
};

function App() {
  const { user, isAuthenticated } = useAuth();

  return (
    <Routes>
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to={homeFor(user)} replace /> : <Login />}
      />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        {/* ראש צוות */}
        <Route
          index
          element={
            <ProtectedRoute allowedRoles={['Team Leader']}>
              <TeamLeaderDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="create-log"
          element={
            <ProtectedRoute allowedRoles={['Team Leader']}>
              <CreateDailyLog />
            </ProtectedRoute>
          }
        />
        <Route
          path="edit-log/:id"
          element={
            <ProtectedRoute allowedRoles={['Team Leader', 'Manager']}>
              <EditDailyLog />
            </ProtectedRoute>
          }
        />
        <Route
          path="view-log/:id"
          element={
            <ProtectedRoute allowedRoles={['Team Leader']}>
              <ViewDailyLog />
            </ProtectedRoute>
          }
        />

        {/* מנהל */}
        <Route
          path="manager"
          element={
            <ProtectedRoute allowedRoles={['Manager']}>
              <ManagerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="all-logs"
          element={
            <ProtectedRoute allowedRoles={['Manager']}>
              <AllLogs />
            </ProtectedRoute>
          }
        />
        <Route
          path="log-details/:id"
          element={
            <ProtectedRoute allowedRoles={['Manager']}>
              <LogDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="register"
          element={
            <ProtectedRoute allowedRoles={['Manager']}>
              <Register />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to={isAuthenticated ? homeFor(user) : '/login'} replace />} />
    </Routes>
  );
}

export default App;
