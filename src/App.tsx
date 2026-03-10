import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Jobs from './pages/Recruit/Jobs';
import JobDetails from './pages/Recruit/JobDetails';
import Complaints from './pages/Resolve/Complaints';
import KnowledgeBase from './pages/KnowledgeBase';
import Analytics from './pages/Analytics';
import SystemHealth from './pages/SystemHealth';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import VoiceInterview from './pages/Recruit/VoiceInterview';
import SuperAdminDashboard from './pages/Admin/SuperAdminDashboard';
import OrgAdminDashboard from './pages/Admin/OrgAdminDashboard';

export default function App() {
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) setUser(JSON.parse(savedUser));
  }, []);

  const login = (userData: any) => {
    setUser(userData);
    localStorage.setItem('user', JSON.stringify(userData));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('user');
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login onLogin={login} />} />
        <Route path="/register" element={<Register />} />
        
        <Route path="/" element={user ? <Layout user={user} onLogout={logout} /> : <Navigate to="/login" />}>
          <Route index element={<Dashboard user={user} />} />
          
          {/* Super Admin Only */}
          {user?.role === 'Super Admin' && (
            <Route path="super-admin" element={<SuperAdminDashboard />} />
          )}
          
          {/* Org Admin Only */}
          {['Super Admin', 'Org Admin'].includes(user?.role) && (
            <Route path="org-admin" element={<OrgAdminDashboard />} />
          )}

          {/* HR Routes */}
          <Route path="recruit" element={<Jobs />} />
          <Route path="recruit/:jobId" element={<JobDetails />} />
          <Route path="recruit/interview/:candidateId" element={<VoiceInterview />} />
          
          {/* Support Routes */}
          <Route path="resolve" element={<Complaints user={user} />} />
          
          <Route path="knowledge" element={<KnowledgeBase />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="health" element={<SystemHealth />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
