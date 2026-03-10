import { Link, useLocation } from 'react-router-dom';
import { Briefcase, MessageSquare, LayoutDashboard, Settings, Database, BarChart3, Activity, ShieldCheck, Building2, LogOut } from 'lucide-react';
import { clsx } from 'clsx';

export default function Sidebar({ user, onLogout }: { user: any, onLogout: () => void }) {
  const location = useLocation();

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'RecruitAI', path: '/recruit', icon: Briefcase, roles: ['Super Admin', 'Org Admin', 'HR Manager'] },
    { name: 'ResolveAI', path: '/resolve', icon: MessageSquare },
    { name: 'Knowledge Base', path: '/knowledge', icon: Database, roles: ['Super Admin', 'Org Admin'] },
    { name: 'Analytics', path: '/analytics', icon: BarChart3 },
    { name: 'System Health', path: '/health', icon: Activity, roles: ['Super Admin'] },
    { name: 'Platform Admin', path: '/super-admin', icon: ShieldCheck, roles: ['Super Admin'] },
    { name: 'Org Settings', path: '/org-admin', icon: Building2, roles: ['Super Admin', 'Org Admin'] },
  ];

  const filteredItems = navItems.filter(item => !item.roles || item.roles.includes(user.role));

  return (
    <div className="w-64 bg-slate-900 text-slate-300 flex flex-col h-screen border-r border-slate-800 fixed left-0 top-0">
      <div className="p-6 flex items-center space-x-3">
        <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center">
          <Activity className="w-5 h-5 text-white" />
        </div>
        <span className="text-white font-semibold text-lg tracking-wide">EnterpriseAI</span>
      </div>

      <div className="px-6 mb-4">
        <div className="bg-slate-800/50 rounded-xl p-3 border border-slate-700/50">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Current Organization</p>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-white truncate max-w-[100px]">Acme AI</span>
            <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-400 text-[10px] font-bold rounded uppercase tracking-wider">{user.role}</span>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-4 space-y-2 mt-4 overflow-y-auto">
        {filteredItems.map((item) => {
          const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
          return (
            <Link
              key={item.name}
              to={item.path}
              className={clsx(
                'flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200',
                isActive
                  ? 'bg-indigo-500/10 text-indigo-400 font-medium'
                  : 'hover:bg-slate-800/50 hover:text-white'
              )}
            >
              <item.icon className="w-5 h-5" />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-2">
        <div className="flex items-center space-x-3 px-4 py-2">
          <div className="w-8 h-8 bg-slate-800 rounded-full flex items-center justify-center font-bold text-xs">
            {user.name[0]}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">{user.name}</p>
          </div>
        </div>
        <button 
          onClick={onLogout}
          className="flex items-center space-x-3 px-4 py-3 w-full rounded-xl hover:bg-rose-500/10 hover:text-rose-400 transition-colors text-slate-400"
        >
          <LogOut className="w-5 h-5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}
