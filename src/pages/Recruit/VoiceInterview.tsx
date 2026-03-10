import { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, MicOff, Play, Square, Loader2, Bot, User, CheckCircle2, AlertCircle } from 'lucide-react';

export default function VoiceInterview() {
  const { candidateId } = useParams();
  const navigate = useNavigate();
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [interviewStarted, setInterviewStarted] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState('Welcome! I am your AI Interviewer. Are you ready to begin?');
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const startInterview = () => {
    setInterviewStarted(true);
    // In a real app, we'd play the initial welcome audio here
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await processAudio(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      setError('Microphone access denied');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const processAudio = async (blob: Blob) => {
    setLoading(true);
    setError('');

    try {
      // Convert blob to base64
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = async () => {
        const base64Audio = reader.result?.toString().split(',')[1];
        
        const res = await fetch('/api/interviews/process', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'x-user-id': JSON.parse(localStorage.getItem('user') || '{}').id
          },
          body: JSON.stringify({ 
            audioBase64: base64Audio,
            candidateId,
            currentTranscript: transcript.join('\n')
          }),
        });
        
        const data = await res.json();
        if (res.ok) {
          setCurrentQuestion(data.textResponse);
          setTranscript(prev => [...prev, `Candidate: [Audio Input]`, `AI: ${data.textResponse}`]);
          
          if (data.audioBase64) {
            const audio = new Audio(`data:audio/mp3;base64,${data.audioBase64}`);
            audioRef.current = audio;
            audio.play();
          }
        } else {
          setError('Failed to process audio');
        }
        setLoading(false);
      };
    } catch (err) {
      setError('Something went wrong');
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-12 px-6">
      <header className="text-center mb-12">
        <h1 className="text-4xl font-bold text-slate-900 tracking-tight">AI Voice Interview</h1>
        <p className="text-slate-500 mt-2">Autonomous technical screening session</p>
      </header>

      {!interviewStarted ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-12 rounded-3xl border border-slate-200 shadow-xl text-center space-y-8"
        >
          <div className="w-24 h-24 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mx-auto">
            <Bot className="w-12 h-12" />
          </div>
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-slate-900">Ready to start?</h2>
            <p className="text-slate-500 max-w-md mx-auto">
              This interview will be conducted entirely by our AI agent. Please ensure you are in a quiet environment with a working microphone.
            </p>
          </div>
          <button
            onClick={startInterview}
            className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 flex items-center justify-center space-x-3 mx-auto"
          >
            <Play className="w-5 h-5" />
            <span>Begin Interview Session</span>
          </button>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Interview Interface */}
          <div className="space-y-6">
            <motion.div
              layout
              className="bg-slate-900 text-white p-8 rounded-3xl shadow-2xl relative overflow-hidden h-[400px] flex flex-col items-center justify-center text-center"
            >
              {/* Visualizer Animation */}
              {isRecording && (
                <div className="absolute inset-0 flex items-center justify-center space-x-1 opacity-20">
                  {[...Array(20)].map((_, i) => (
                    <motion.div
                      key={i}
                      animate={{ height: [20, 100, 20] }}
                      transition={{ duration: 0.5, repeat: Infinity, delay: i * 0.05 }}
                      className="w-1 bg-indigo-400 rounded-full"
                    />
                  ))}
                </div>
              )}

              <div className="relative z-10 space-y-6">
                <div className={clsx(
                  "w-20 h-20 rounded-full flex items-center justify-center mx-auto transition-all duration-500",
                  isRecording ? "bg-red-500 animate-pulse" : "bg-indigo-500"
                )}>
                  {isRecording ? <Mic className="w-10 h-10" /> : <Bot className="w-10 h-10" />}
                </div>
                
                <div className="space-y-2">
                  <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest">AI Interviewer</p>
                  <h3 className="text-xl font-medium leading-relaxed">
                    {loading ? "Processing your answer..." : currentQuestion}
                  </h3>
                </div>
              </div>

              <div className="absolute bottom-8 left-0 right-0 flex justify-center space-x-4">
                {!isRecording ? (
                  <button
                    onClick={startRecording}
                    disabled={loading}
                    className="p-4 bg-white text-slate-900 rounded-full hover:bg-slate-100 transition-all shadow-xl disabled:opacity-50"
                  >
                    <Mic className="w-6 h-6" />
                  </button>
                ) : (
                  <button
                    onClick={stopRecording}
                    className="p-4 bg-red-500 text-white rounded-full hover:bg-red-600 transition-all shadow-xl"
                  >
                    <Square className="w-6 h-6" />
                  </button>
                )}
              </div>
            </motion.div>

            {error && (
              <div className="p-4 bg-red-50 text-red-600 rounded-2xl border border-red-100 flex items-center space-x-3">
                <AlertCircle className="w-5 h-5" />
                <span className="text-sm font-medium">{error}</span>
              </div>
            )}
          </div>

          {/* Transcript / History */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col h-[400px]">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Session Transcript</h3>
              <span className="px-3 py-1 bg-emerald-50 text-emerald-600 text-[10px] font-bold rounded-full uppercase tracking-wider">Live</span>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {transcript.map((line, i) => (
                <div key={i} className={clsx(
                  "p-3 rounded-2xl text-sm",
                  line.startsWith('AI:') ? "bg-slate-50 text-slate-700" : "bg-indigo-50 text-indigo-700 font-medium"
                )}>
                  {line}
                </div>
              ))}
              {transcript.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center space-y-2">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <p className="text-sm italic">Waiting for interview to begin...</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function clsx(...classes: any[]) {
  return classes.filter(Boolean).join(' ');
}
