import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { Bell } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import CommandCenter from './CommandCenter';

export default function Layout({ user, onLogout }: { user: any, onLogout: () => void }) {
  const [notifications, setNotifications] = useState<any[]>([]);

  useEffect(() => {
    const socket = io();

    socket.on('resume_uploaded', (data) => {
      setNotifications(prev => [{ id: Date.now(), message: `New resume analyzed. Match Score: ${Math.round(data.matchScore)}` }, ...prev]);
    });

    socket.on('complaint_received', (data) => {
      setNotifications(prev => [{ id: Date.now(), message: `New ${data.priority} priority complaint routed to ${data.department}` }, ...prev]);
    });

    socket.on('notification', (data) => {
      setNotifications(prev => [{ id: Date.now(), message: data.message }, ...prev]);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const removeNotification = (id: number) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 font-sans overflow-hidden">
      <Sidebar user={user} onLogout={onLogout} />
      <main className="flex-1 overflow-y-auto p-8 relative">
        <div className="max-w-7xl mx-auto w-full">
          <Outlet />
        </div>
        <CommandCenter />
      </main>

      {/* Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col space-y-2">
        <AnimatePresence>
          {notifications.map(notif => (
            <motion.div
              key={notif.id}
              initial={{ opacity: 0, y: 20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center space-x-3 cursor-pointer"
              onClick={() => removeNotification(notif.id)}
            >
              <Bell className="w-4 h-4 text-indigo-400" />
              <span className="text-sm font-medium">{notif.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
