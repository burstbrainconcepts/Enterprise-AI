import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Upload, FileText, Loader2, CheckCircle2, Database } from 'lucide-react';
import { clsx } from 'clsx';

export default function KnowledgeBase() {
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [chunks, setChunks] = useState(0);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setSuccess(false);
    const formData = new FormData();
    formData.append('document', file);

    try {
      const res = await fetch('/api/knowledge/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess(true);
        setChunks(data.chunksProcessed);
      }
    } catch (error) {
      console.error('Failed to upload document', error);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 max-w-4xl mx-auto">
      <header className="text-center py-12">
        <div className="w-16 h-16 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <Database className="w-8 h-8" />
        </div>
        <h1 className="text-4xl font-bold tracking-tight text-slate-900">RAG Knowledge System</h1>
        <p className="text-slate-500 mt-4 text-lg max-w-2xl mx-auto">
          Upload company policies, technical manuals, and FAQs. The AI will chunk, embed, and store them in the vector database to provide context-aware responses.
        </p>
      </header>

      <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center shadow-sm relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-emerald-500" />
        
        <input
          type="file"
          id="doc-upload"
          className="hidden"
          accept=".pdf,.txt"
          onChange={handleFileUpload}
          disabled={uploading}
        />
        
        <label
          htmlFor="doc-upload"
          className={clsx(
            "inline-flex flex-col items-center justify-center w-full max-w-md mx-auto h-64 border-2 border-dashed rounded-2xl cursor-pointer transition-all",
            uploading ? "border-indigo-300 bg-indigo-50" : "border-slate-300 hover:border-indigo-400 hover:bg-slate-50"
          )}
        >
          {uploading ? (
            <div className="flex flex-col items-center space-y-4">
              <Loader2 className="w-12 h-12 text-indigo-500 animate-spin" />
              <div className="text-indigo-900 font-medium">Processing Document...</div>
              <p className="text-sm text-indigo-600/70">Extracting text, generating embeddings, and storing in Vector DB.</p>
            </div>
          ) : (
            <div className="flex flex-col items-center space-y-4">
              <div className="w-16 h-16 bg-white shadow-sm rounded-full flex items-center justify-center text-slate-400">
                <Upload className="w-8 h-8" />
              </div>
              <div>
                <span className="text-indigo-600 font-semibold">Click to upload</span>
                <span className="text-slate-500"> or drag and drop</span>
              </div>
              <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">PDF, TXT up to 10MB</p>
            </div>
          )}
        </label>

        {success && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }} 
            animate={{ opacity: 1, scale: 1 }} 
            className="mt-8 bg-emerald-50 border border-emerald-200 text-emerald-800 p-6 rounded-2xl max-w-md mx-auto flex items-start space-x-4 text-left"
          >
            <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-emerald-900">Document Ingested Successfully</h4>
              <p className="text-sm text-emerald-700 mt-1">
                The document was processed into <strong>{chunks} semantic chunks</strong> and stored in the vector database. It is now available for RAG retrieval.
              </p>
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
