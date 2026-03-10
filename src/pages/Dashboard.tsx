import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Briefcase, MessageSquare, Users, BarChart3, ArrowRight, Bot, Sparkles, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Dashboard({ user }: { user: any }) {
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    fetch('/api/analytics', {
      headers: { 'x-user-id': user.id }
    })
      .then(res => res.json())
      .then(data => setStats(data));
  }, [user.id]);

  return (
    <div className="space-y-10">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900">
            Welcome back, <span className="text-indigo-600">{user.name.split(' ')[0]}</span>
          </h1>
          <p className="text-slate-500 mt-2 text-lg">Here is what is happening across your AI workspace today.</p>
        </div>
        <div className="flex items-center space-x-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
          <div className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-xs font-bold uppercase tracking-wider">
            {user.role}
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center mb-4">
            <Briefcase className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-400 uppercase tracking-wider">Active Jobs</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">{stats?.recruitment?.totalJobs || 0}</p>
          <div className="flex items-center space-x-1 mt-2 text-emerald-600">
            <TrendingUp className="w-3 h-3" />
            <span className="text-[10px] font-bold">+12% this week</span>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mb-4">
            <Users className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-400 uppercase tracking-wider">Candidates</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">{stats?.recruitment?.totalCandidates || 0}</p>
          <p className="text-[10px] font-bold text-slate-400 mt-2">AVG MATCH: {stats?.recruitment?.avgMatchScore || 0}%</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mb-4">
            <MessageSquare className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-400 uppercase tracking-wider">Complaints</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">{stats?.support?.totalComplaints || 0}</p>
          <p className="text-[10px] font-bold text-slate-400 mt-2">{stats?.support?.resolutionRate || 0}% AUTO-RESOLVED</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mb-4">
            <BarChart3 className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-400 uppercase tracking-wider">AI Efficiency</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">94%</p>
          <p className="text-[10px] font-bold text-slate-400 mt-2">OPTIMIZED PIPELINES</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-slate-900 rounded-[2.5rem] p-10 text-white relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-12 opacity-10 group-hover:scale-110 transition-transform duration-500">
            <Bot className="w-64 h-64" />
          </div>
          <div className="relative z-10 space-y-6">
            <div className="inline-flex items-center space-x-2 px-3 py-1 bg-indigo-500/20 text-indigo-400 rounded-full text-[10px] font-bold uppercase tracking-widest border border-indigo-500/30">
              <Sparkles className="w-3 h-3" />
              <span>New Feature</span>
            </div>
            <h2 className="text-4xl font-bold leading-tight">Conduct AI Voice Interviews</h2>
            <p className="text-slate-400 text-lg max-w-md">
              Screen candidates autonomously with our new native audio interview agent. Get detailed technical reports instantly.
            </p>
            <Link 
              to="/recruit"
              className="inline-flex items-center space-x-3 px-8 py-4 bg-white text-slate-900 rounded-2xl font-bold hover:bg-slate-100 transition-all shadow-xl"
            >
              <span>Start Interview Session</span>
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-[2.5rem] border border-slate-200 p-10 flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="text-3xl font-bold text-slate-900">Self-Improving Pipelines</h2>
            <p className="text-slate-500">
              Your AI models are learning from user feedback. The recruitment match accuracy has improved by 4% this month.
            </p>
          </div>
          
          <div className="space-y-6 mt-8">
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold text-slate-400 uppercase tracking-wider">
                <span>Recruitment Accuracy</span>
                <span>88%</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: '88%' }}
                  className="h-full bg-indigo-500"
                />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold text-slate-400 uppercase tracking-wider">
                <span>Support Resolution Confidence</span>
                <span>92%</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: '92%' }}
                  className="h-full bg-emerald-500"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
