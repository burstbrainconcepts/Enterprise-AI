import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, Upload, Users, FileText, CheckCircle2, AlertCircle, Loader2, BrainCircuit } from 'lucide-react';
import { clsx } from 'clsx';

export default function JobDetails() {
  const { jobId } = useParams();
  const [job, setJob] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [generatingQuestions, setGeneratingQuestions] = useState(false);

  useEffect(() => {
    fetchJobDetails();
    fetchCandidates();
  }, [jobId]);

  const fetchJobDetails = async () => {
    try {
      const res = await fetch('/api/jobs');
      const data = await res.json();
      const foundJob = data.find((j) => j.id === jobId);
      setJob(foundJob);
    } catch (error) {
      console.error('Failed to fetch job', error);
    }
  };

  const fetchCandidates = async () => {
    try {
      const res = await fetch(`/api/jobs/${jobId}/candidates`);
      const data = await res.json();
      setCandidates(data);
    } catch (error) {
      console.error('Failed to fetch candidates', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('resume', file);

    try {
      const res = await fetch(`/api/jobs/${jobId}/candidates`, {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        fetchCandidates();
      }
    } catch (error) {
      console.error('Failed to upload resume', error);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleGenerateQuestions = async (candidateId) => {
    setGeneratingQuestions(true);
    try {
      const res = await fetch(`/api/candidates/${candidateId}/interview`, { method: 'POST' });
      const data = await res.json();
      setQuestions(data);
    } catch (error) {
      console.error('Failed to generate questions', error);
    } finally {
      setGeneratingQuestions(false);
    }
  };

  if (loading || !job) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
      <header className="flex justify-between items-start">
        <div>
          <Link to="/recruit" className="inline-flex items-center space-x-2 text-slate-500 hover:text-indigo-600 transition-colors mb-4">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Jobs</span>
          </Link>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900">{job.title}</h1>
          <div className="flex items-center space-x-4 mt-4 text-sm text-slate-600">
            <span className="flex items-center space-x-1 bg-slate-100 px-3 py-1 rounded-full font-medium">
              <FileText className="w-4 h-4" />
              <span>{job.experience}</span>
            </span>
            <span className="flex items-center space-x-1 bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full font-medium">
              <Users className="w-4 h-4" />
              <span>{candidates.length} Candidates</span>
            </span>
          </div>
        </div>
        <div>
          <input
            type="file"
            id="resume-upload"
            className="hidden"
            accept=".pdf,.doc,.docx"
            onChange={handleFileUpload}
            disabled={uploading}
          />
          <label
            htmlFor="resume-upload"
            className={clsx(
              "flex items-center space-x-2 px-6 py-3 rounded-xl font-medium transition-all cursor-pointer",
              uploading
                ? "bg-indigo-100 text-indigo-400 cursor-not-allowed"
                : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm hover:shadow-md"
            )}
          >
            {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
            <span>{uploading ? 'Parsing Resume with AI...' : 'Upload Resume'}</span>
          </label>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Candidates List */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-xl font-bold text-slate-900 border-b border-slate-200 pb-4">Ranked Candidates</h2>
          {candidates.length === 0 ? (
            <div className="text-center py-12 bg-white border border-slate-200 rounded-2xl border-dashed">
              <Users className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900">No candidates yet</h3>
              <p className="text-slate-500 mt-1">Upload a resume to start AI screening.</p>
            </div>
          ) : (
            candidates.map((candidate, index) => (
              <div
                key={candidate.id}
                onClick={() => {
                  setSelectedCandidate(candidate);
                  setQuestions([]);
                }}
                className={clsx(
                  "bg-white border rounded-2xl p-6 cursor-pointer transition-all hover:shadow-md",
                  selectedCandidate?.id === candidate.id
                    ? "border-indigo-500 ring-1 ring-indigo-500"
                    : "border-slate-200 hover:border-indigo-300"
                )}
              >
                <div className="flex justify-between items-start">
                  <div className="flex items-center space-x-4">
                    <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-600">
                      #{index + 1}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">{candidate.name}</h3>
                      <p className="text-slate-500 text-sm">{candidate.email}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full border-4 border-indigo-100 relative">
                      <span className="text-xl font-bold text-indigo-600">{Math.round(candidate.match_score)}</span>
                      <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 36 36">
                        <path
                          className="text-indigo-500"
                          strokeDasharray={`${candidate.match_score}, 100`}
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                      </svg>
                    </div>
                    <p className="text-xs font-semibold text-slate-500 mt-1 uppercase tracking-wider">Match Score</p>
                  </div>
                </div>
                
                <div className="mt-4">
                  <p className="text-sm text-slate-600 line-clamp-2">{candidate.match_reasoning}</p>
                </div>
                
                <div className="flex flex-wrap gap-2 mt-4">
                  {candidate.skills.slice(0, 6).map((skill, i) => {
                    const isMatch = job.skills.some(js => js.toLowerCase() === skill.toLowerCase());
                    return (
                      <span
                        key={i}
                        className={clsx(
                          "px-2 py-1 rounded-md text-xs font-medium flex items-center space-x-1",
                          isMatch ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-600"
                        )}
                      >
                        {isMatch && <CheckCircle2 className="w-3 h-3" />}
                        <span>{skill}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Candidate Details Sidebar */}
        <div className="lg:col-span-1">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sticky top-8">
            {selectedCandidate ? (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-slate-900">{selectedCandidate.name}</h3>
                  <p className="text-slate-500">{selectedCandidate.email}</p>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-2">AI Match Analysis</h4>
                  <div className="bg-indigo-50 text-indigo-900 p-4 rounded-xl text-sm leading-relaxed border border-indigo-100">
                    {selectedCandidate.match_reasoning}
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-2">Experience</h4>
                  <p className="text-sm text-slate-600">{selectedCandidate.experience}</p>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-2">Education</h4>
                  <p className="text-sm text-slate-600">{selectedCandidate.education}</p>
                </div>

                <div className="pt-6 border-t border-slate-100">
                  <button
                    onClick={() => handleGenerateQuestions(selectedCandidate.id)}
                    disabled={generatingQuestions}
                    className="w-full flex items-center justify-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white px-4 py-3 rounded-xl font-medium transition-colors disabled:opacity-50"
                  >
                    {generatingQuestions ? <Loader2 className="w-5 h-5 animate-spin" /> : <BrainCircuit className="w-5 h-5" />}
                    <span>{generatingQuestions ? 'Generating...' : 'Generate Interview Questions'}</span>
                  </button>
                </div>

                {questions.length > 0 && (
                  <div className="mt-6 space-y-4">
                    <h4 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">AI Interview Guide</h4>
                    {questions.map((q, i) => (
                      <div key={i} className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                        <p className="font-medium text-slate-900 text-sm mb-2">Q{i + 1}: {q.question}</p>
                        <p className="text-xs text-slate-500"><span className="font-semibold text-slate-700">Look for:</span> {q.expected_answer_topics}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12">
                <Users className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-slate-900">Select a candidate</h3>
                <p className="text-slate-500 mt-1 text-sm">Click on a candidate to view their detailed AI analysis and generate interview questions.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
