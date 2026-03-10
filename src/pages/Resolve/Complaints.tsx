import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { MessageSquare, AlertCircle, CheckCircle2, Clock, Plus, Loader2, Send } from 'lucide-react';
import { clsx } from 'clsx';
import { format } from 'date-fns';

export default function Complaints() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newComplaint, setNewComplaint] = useState({ user_name: '', user_email: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);

  useEffect(() => {
    fetchComplaints();
  }, []);

  const fetchComplaints = async () => {
    try {
      const res = await fetch('/api/complaints');
      const data = await res.json();
      setComplaints(data);
    } catch (error) {
      console.error('Failed to fetch complaints', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitComplaint = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newComplaint),
      });
      if (res.ok) {
        setShowModal(false);
        setNewComplaint({ user_name: '', user_email: '', message: '' });
        fetchComplaints();
      }
    } catch (error) {
      console.error('Failed to submit complaint', error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (id, status) => {
    try {
      await fetch(`/api/complaints/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      fetchComplaints();
      if (selectedComplaint?.id === id) {
        setSelectedComplaint({ ...selectedComplaint, status });
      }
    } catch (error) {
      console.error('Failed to update status', error);
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority?.toLowerCase()) {
      case 'critical': return 'bg-red-100 text-red-700 border-red-200';
      case 'high': return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'medium': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'low': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getStatusIcon = (status) => {
    switch (status?.toLowerCase()) {
      case 'resolved': return <CheckCircle2 className="w-5 h-5 text-emerald-500" />;
      case 'in progress': return <Clock className="w-5 h-5 text-blue-500" />;
      default: return <AlertCircle className="w-5 h-5 text-orange-500" />;
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 h-full flex flex-col">
      <header className="flex justify-between items-end shrink-0">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900">ResolveAI</h1>
          <p className="text-slate-500 mt-2 text-lg">Smart Complaint Management System</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-xl font-medium transition-colors shadow-sm hover:shadow-md"
        >
          <Plus className="w-5 h-5" />
          <span>New Ticket</span>
        </button>
      </header>

      {loading ? (
        <div className="flex justify-center py-12 flex-1">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 flex-1 min-h-0">
          {/* Ticket List */}
          <div className="lg:col-span-1 border-r border-slate-200 pr-8 overflow-y-auto space-y-4">
            <h2 className="text-xl font-bold text-slate-900 sticky top-0 bg-slate-50 py-4 z-10 border-b border-slate-200">Active Tickets</h2>
            {complaints.length === 0 ? (
              <div className="text-center py-12">
                <MessageSquare className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500">No active complaints.</p>
              </div>
            ) : (
              complaints.map((complaint) => (
                <div
                  key={complaint.id}
                  onClick={() => setSelectedComplaint(complaint)}
                  className={clsx(
                    "bg-white border rounded-2xl p-5 cursor-pointer transition-all hover:shadow-md",
                    selectedComplaint?.id === complaint.id
                      ? "border-emerald-500 ring-1 ring-emerald-500"
                      : "border-slate-200 hover:border-emerald-300"
                  )}
                >
                  <div className="flex justify-between items-start mb-3">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{complaint.id}</span>
                    {getStatusIcon(complaint.status)}
                  </div>
                  <h3 className="font-bold text-slate-900 mb-1 truncate">{complaint.category} Issue</h3>
                  <p className="text-sm text-slate-500 line-clamp-2 mb-4">{complaint.message}</p>
                  
                  <div className="flex items-center justify-between mt-auto">
                    <span className={clsx("px-2.5 py-1 rounded-md text-xs font-semibold border uppercase tracking-wider", getPriorityColor(complaint.priority))}>
                      {complaint.priority}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">
                      {format(new Date(complaint.created_at), 'MMM d, h:mm a')}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Ticket Details */}
          <div className="lg:col-span-2 overflow-y-auto">
            {selectedComplaint ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 min-h-full flex flex-col">
                <div className="flex justify-between items-start border-b border-slate-100 pb-6 mb-6">
                  <div>
                    <div className="flex items-center space-x-3 mb-2">
                      <h2 className="text-2xl font-bold text-slate-900">Ticket {selectedComplaint.id}</h2>
                      <span className={clsx("px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border", getPriorityColor(selectedComplaint.priority))}>
                        {selectedComplaint.priority} Priority
                      </span>
                    </div>
                    <p className="text-slate-500">Submitted by <span className="font-medium text-slate-900">{selectedComplaint.user_name}</span> ({selectedComplaint.user_email})</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <select
                      value={selectedComplaint.status}
                      onChange={(e) => handleUpdateStatus(selectedComplaint.id, e.target.value)}
                      className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-xl focus:ring-emerald-500 focus:border-emerald-500 block w-full p-2.5 font-medium"
                    >
                      <option value="Open">Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6 mb-8">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">AI Classification</p>
                    <p className="font-medium text-slate-900">{selectedComplaint.category}</p>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Routed Department</p>
                    <p className="font-medium text-slate-900">{selectedComplaint.department}</p>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Detected Sentiment</p>
                    <p className="font-medium text-slate-900">{selectedComplaint.sentiment}</p>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Time Elapsed</p>
                    <p className="font-medium text-slate-900">
                      {Math.floor((new Date().getTime() - new Date(selectedComplaint.created_at).getTime()) / (1000 * 60 * 60))} hours
                    </p>
                  </div>
                </div>

                <div className="flex-1 space-y-6">
                  {/* User Message */}
                  <div className="flex items-start space-x-4">
                    <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center shrink-0 font-bold text-slate-600">
                      {selectedComplaint.user_name.charAt(0)}
                    </div>
                    <div className="bg-slate-100 rounded-2xl rounded-tl-none p-4 text-slate-800">
                      <p>{selectedComplaint.message}</p>
                    </div>
                  </div>

                  {/* AI Auto-Reply */}
                  <div className="flex items-start space-x-4 flex-row-reverse space-x-reverse">
                    <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                      <MessageSquare className="w-5 h-5" />
                    </div>
                    <div className="bg-emerald-50 border border-emerald-100 rounded-2xl rounded-tr-none p-4 text-emerald-900 max-w-[80%]">
                      <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-2">AI Auto-Response Sent</p>
                      <p>Thank you for reaching out. We have classified this as a {selectedComplaint.priority.toLowerCase()} priority {selectedComplaint.category.toLowerCase()} issue. It has been routed to our {selectedComplaint.department} team for immediate review. We will update you shortly.</p>
                    </div>
                  </div>
                </div>

                {/* Reply Box */}
                <div className="mt-8 pt-6 border-t border-slate-100">
                  <div className="flex items-center space-x-4">
                    <input
                      type="text"
                      placeholder="Type a reply to the customer..."
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
                    />
                    <button className="bg-emerald-600 hover:bg-emerald-700 text-white p-3 rounded-xl transition-colors">
                      <Send className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center bg-slate-50/50 border border-slate-200 border-dashed rounded-2xl p-12">
                <MessageSquare className="w-16 h-16 text-slate-300 mb-4" />
                <h3 className="text-xl font-bold text-slate-900">Select a Ticket</h3>
                <p className="text-slate-500 mt-2 max-w-sm">Click on a ticket from the list to view details, AI classification, and respond to the customer.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Complaint Modal (Simulating User Input) */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden"
          >
            <div className="p-6 border-b border-slate-100 bg-emerald-50">
              <h2 className="text-2xl font-bold text-emerald-900">Submit Support Ticket</h2>
              <p className="text-emerald-700 mt-1 text-sm">AI will automatically classify and route your issue.</p>
            </div>
            <form onSubmit={handleSubmitComplaint} className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
                  <input
                    type="text"
                    required
                    value={newComplaint.user_name}
                    onChange={(e) => setNewComplaint({ ...newComplaint, user_name: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
                    placeholder="John Doe"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={newComplaint.user_email}
                    onChange={(e) => setNewComplaint({ ...newComplaint, user_email: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
                    placeholder="john@example.com"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Describe the Issue</label>
                <textarea
                  required
                  rows={4}
                  value={newComplaint.message}
                  onChange={(e) => setNewComplaint({ ...newComplaint, message: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all resize-none"
                  placeholder="E.g., I was double charged for my subscription this month..."
                />
              </div>
              <div className="flex justify-end space-x-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-5 py-2.5 text-slate-600 font-medium hover:bg-slate-50 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-5 py-2.5 rounded-xl font-medium transition-colors shadow-sm"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{submitting ? 'AI Processing...' : 'Submit Ticket'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
