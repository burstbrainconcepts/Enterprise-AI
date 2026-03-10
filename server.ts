import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createServer } from 'http';
import { Server } from 'socket.io';
import multer from 'multer';
import { GoogleGenAI, Type } from '@google/genai';
import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' }
});
const PORT = 3000;

app.use(express.json());

// Initialize Database
const db = new Database('app.db', { verbose: console.log });

// Create Tables
db.exec(`
  CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    plan TEXT DEFAULT 'Enterprise',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    organization_id TEXT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL, -- 'Super Admin', 'Org Admin', 'HR Manager', 'Support Agent', 'User'
    name TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(organization_id) REFERENCES organizations(id)
  );

  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    organization_id TEXT,
    title TEXT,
    description TEXT,
    skills TEXT,
    experience TEXT,
    status TEXT DEFAULT 'Open',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(organization_id) REFERENCES organizations(id)
  );

  CREATE TABLE IF NOT EXISTS candidates (
    id TEXT PRIMARY KEY,
    organization_id TEXT,
    job_id TEXT,
    name TEXT,
    email TEXT,
    skills TEXT,
    experience TEXT,
    education TEXT,
    match_score REAL,
    match_reasoning TEXT,
    status TEXT DEFAULT 'Applied', -- 'Applied', 'Interviewing', 'Hired', 'Rejected'
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(job_id) REFERENCES jobs(id),
    FOREIGN KEY(organization_id) REFERENCES organizations(id)
  );

  CREATE TABLE IF NOT EXISTS interviews (
    id TEXT PRIMARY KEY,
    candidate_id TEXT,
    job_id TEXT,
    transcript TEXT,
    evaluation TEXT,
    technical_score INTEGER,
    communication_score INTEGER,
    overall_score INTEGER,
    status TEXT DEFAULT 'Pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(candidate_id) REFERENCES candidates(id),
    FOREIGN KEY(job_id) REFERENCES jobs(id)
  );

  CREATE TABLE IF NOT EXISTS complaints (
    id TEXT PRIMARY KEY,
    organization_id TEXT,
    user_id TEXT,
    user_name TEXT,
    user_email TEXT,
    message TEXT,
    category TEXT,
    priority TEXT,
    department TEXT,
    sentiment TEXT,
    status TEXT DEFAULT 'Open',
    solution TEXT,
    confidence_score REAL,
    is_auto_resolved BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(organization_id) REFERENCES organizations(id)
  );

  CREATE TABLE IF NOT EXISTS feedback (
    id TEXT PRIMARY KEY,
    organization_id TEXT,
    resource_type TEXT, -- 'candidate_match', 'complaint_resolution'
    resource_id TEXT,
    prediction_data TEXT,
    actual_outcome TEXT,
    is_correct BOOLEAN,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(organization_id) REFERENCES organizations(id)
  );

  CREATE TABLE IF NOT EXISTS knowledge_base (
    id TEXT PRIMARY KEY,
    organization_id TEXT,
    text TEXT,
    embedding TEXT,
    source_document TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(organization_id) REFERENCES organizations(id)
  );

  CREATE TABLE IF NOT EXISTS prompts (
    id TEXT PRIMARY KEY,
    name TEXT,
    template TEXT,
    version INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(name, version)
  );

  CREATE TABLE IF NOT EXISTS usage_logs (
    id TEXT PRIMARY KEY,
    organization_id TEXT,
    model TEXT,
    prompt_tokens INTEGER,
    completion_tokens INTEGER,
    task_type TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(organization_id) REFERENCES organizations(id)
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    organization_id TEXT,
    user_id TEXT,
    action TEXT,
    resource TEXT,
    details TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(organization_id) REFERENCES organizations(id)
  );
`);

// Seed Initial Data
const seedData = () => {
  const orgId = 'org-1';
  db.prepare('INSERT OR IGNORE INTO organizations (id, name) VALUES (?, ?)').run(orgId, 'Acme Global AI');
  
  // Seed a super admin
  const adminId = 'user-admin';
  db.prepare('INSERT OR IGNORE INTO users (id, organization_id, email, password, role, name) VALUES (?, ?, ?, ?, ?, ?)')
    .run(adminId, orgId, 'admin@acme.ai', 'admin123', 'Super Admin', 'Super Admin');
};
seedData();

// Seed Prompts
const seedPrompts = [
  { name: 'resume_analysis_prompt', template: 'You are an expert AI Recruiter. Parse the following resume and evaluate it against the job description.\nJob Title: {{job_title}}\nJob Required Skills: {{job_skills}}\nJob Required Experience: {{job_experience}}\nResume Text:\n{{resume_text}}' },
  { name: 'complaint_response_prompt', template: 'Analyze this customer complaint and classify it.\nComplaint: "{{message}}"\nContext from Knowledge Base: {{context}}' },
  { name: 'interview_question_prompt', template: 'Generate 5 technical interview questions for this candidate based on their skills and the job description.\nJob: {{job_title}}\nCandidate Skills: {{candidate_skills}}\nCandidate Experience: {{candidate_experience}}' }
];

const insertPrompt = db.prepare('INSERT OR IGNORE INTO prompts (id, name, template) VALUES (?, ?, ?)');
seedPrompts.forEach(p => insertPrompt.run(uuidv4(), p.name, p.template));

// --- AUTH MIDDLEWARE ---
const authenticate = (req: any, res: any, next: any) => {
  const userId = req.headers['x-user-id'];
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!user) return res.status(401).json({ error: 'User not found' });
  
  req.user = user;
  next();
};

const authorize = (roles: string[]) => (req: any, res: any, next: any) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
};

// --- AGENT ORCHESTRATOR ---
class AgentOrchestrator {
  static async route(orgId: string, taskType: string, input: any) {
    console.log(`Orchestrating task: ${taskType} for org: ${orgId}`);
    
    switch (taskType) {
      case 'resume_analysis':
        return await this.analyzeResume(orgId, input);
      case 'complaint_resolution':
        return await this.resolveComplaint(orgId, input);
      case 'interview_evaluation':
        return await this.evaluateInterview(orgId, input);
      case 'knowledge_query':
        return await this.queryKnowledge(orgId, input);
      default:
        throw new Error(`Unknown task type: ${taskType}`);
    }
  }

  private static async analyzeResume(orgId: string, { resumeText, jobTitle, jobSkills, jobExperience }: any) {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-pro-preview',
      contents: `Analyze this resume for the job "${jobTitle}".
      Skills Required: ${jobSkills}
      Experience Required: ${jobExperience}
      Resume: ${resumeText}
      
      Return JSON: { "match_score": 0-100, "reasoning": "...", "skills_found": [], "experience_years": 0 }`,
      config: { responseMimeType: 'application/json' }
    });
    logUsage(orgId, 'gemini-3.1-pro-preview', 'resume_analysis');
    return JSON.parse(response.text);
  }

  private static async resolveComplaint(orgId: string, { message }: any) {
    // RAG Step
    const embedding = await getEmbedding(message);
    const knowledge = db.prepare('SELECT text FROM knowledge_base WHERE organization_id = ?').all(orgId) as any[];
    
    const context = knowledge
      .map(k => ({ text: k.text, score: cosineSimilarity(embedding, JSON.parse(k.embedding)) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(k => k.text)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Resolve this complaint using the context provided.
      Context: ${context}
      Complaint: ${message}
      
      Return JSON: { "solution": "...", "confidence": 0-1, "category": "...", "priority": "Low|Medium|High", "department": "..." }`,
      config: { responseMimeType: 'application/json' }
    });
    logUsage(orgId, 'gemini-3-flash-preview', 'complaint_resolution');
    return JSON.parse(response.text);
  }

  private static async evaluateInterview(orgId: string, { transcript, jobDescription }: any) {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-pro-preview',
      contents: `Evaluate this interview transcript for the job: ${jobDescription}
      Transcript: ${transcript}
      
      Return JSON: { "technical_score": 0-100, "communication_score": 0-100, "overall_score": 0-100, "evaluation": "..." }`,
      config: { responseMimeType: 'application/json' }
    });
    logUsage(orgId, 'gemini-3.1-pro-preview', 'interview_evaluation');
    return JSON.parse(response.text);
  }

  private static async queryKnowledge(orgId: string, { query }: any) {
    const embedding = await getEmbedding(query);
    const knowledge = db.prepare('SELECT text FROM knowledge_base WHERE organization_id = ?').all(orgId) as any[];
    
    const context = knowledge
      .map(k => ({ text: k.text, score: cosineSimilarity(embedding, JSON.parse(k.embedding)) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(k => k.text)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Answer the query based on the context.
      Context: ${context}
      Query: ${query}`,
    });
    logUsage(orgId, 'gemini-3-flash-preview', 'knowledge_query');
    return response.text;
  }
}

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Multer Setup
const upload = multer({ storage: multer.memoryStorage() });

// --- UTILS ---
function cosineSimilarity(vecA: number[], vecB: number[]) {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function getEmbedding(text: string) {
  const response = await ai.models.embedContent({
    model: 'text-embedding-004',
    contents: text,
  });
  return response.embeddings?.[0]?.values || [];
}

async function retrieveContext(organization_id: string, query: string, topK = 3) {
  const queryEmbedding = await getEmbedding(query);
  const docs = db.prepare('SELECT * FROM knowledge_base WHERE organization_id = ?').all(organization_id);
  
  const scoredDocs = docs.map((doc: any) => {
    const embedding = JSON.parse(doc.embedding);
    const score = cosineSimilarity(queryEmbedding, embedding);
    return { ...doc, score };
  });

  scoredDocs.sort((a, b) => b.score - a.score);
  return scoredDocs.slice(0, topK).map(d => d.text).join('\n\n');
}

// --- WORKFLOW ENGINE ---
const WorkflowEngine = {
  emit: (event: string, payload: any) => {
    console.log(`[Workflow] Event triggered: ${event}`);
    io.emit(event, payload); // Real-time WebSocket event
    
    // Handle specific workflows
    if (event === 'resume_uploaded') {
      console.log(`[Workflow] Auto-analyzing resume for candidate ${payload.candidateId}`);
    } else if (event === 'complaint_received') {
      console.log(`[Workflow] Routing complaint ${payload.complaintId} to ${payload.department}`);
    }
  }
};

// --- UTILS ---
async function logUsage(orgId: string, model: string, taskType: string, promptTokens = 0, completionTokens = 0) {
  try {
    const stmt = db.prepare('INSERT INTO usage_logs (id, organization_id, model, prompt_tokens, completion_tokens, task_type) VALUES (?, ?, ?, ?, ?, ?)');
    stmt.run(uuidv4(), orgId, model, promptTokens, completionTokens, taskType);
  } catch (e) {
    console.error('Failed to log usage', e);
  }
}

async function logAudit(orgId: string, action: string, resource: string, details: string) {
  try {
    const stmt = db.prepare('INSERT INTO audit_logs (id, organization_id, user_id, action, resource, details) VALUES (?, ?, ?, ?, ?, ?)');
    stmt.run(uuidv4(), orgId, 'admin-user', action, resource, details);
  } catch (e) {
    console.error('Failed to log audit', e);
  }
}

// --- API ROUTES ---

// Auth Routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, name, organizationName } = req.body;
    const orgId = uuidv4();
    const userId = uuidv4();
    const hashedPassword = await bcrypt.hash(password, 10);

    db.prepare('INSERT INTO organizations (id, name) VALUES (?, ?)').run(orgId, organizationName);
    db.prepare('INSERT INTO users (id, organization_id, email, password, role, name) VALUES (?, ?, ?, ?, ?, ?)')
      .run(userId, orgId, email, hashedPassword, 'Org Admin', name);

    res.json({ success: true, userId, orgId });
  } catch (error) {
    res.status(500).json({ error: 'Registration failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    res.json({ id: user.id, role: user.role, organization_id: user.organization_id, name: user.name });
  } catch (error) {
    res.status(500).json({ error: 'Login failed' });
  }
});

// 0. Global AI Assistant (Command Center)
app.post('/api/ai/command', authenticate, async (req: any, res) => {
  try {
    const orgId = req.user.organization_id;
    const { query } = req.body;

    const answer = await AgentOrchestrator.route(orgId, 'knowledge_query', { query });
    res.json({ answer });
  } catch (error) {
    res.status(500).json({ error: 'Failed' });
  }
});

// 1. Recruitment Engine (RecruitAI)
app.get('/api/jobs', authenticate, (req: any, res) => {
  const jobs = db.prepare('SELECT * FROM jobs WHERE organization_id = ?').all(req.user.organization_id);
  res.json(jobs);
});

app.post('/api/jobs', authenticate, authorize(['Super Admin', 'Org Admin', 'HR Manager']), async (req: any, res) => {
  try {
    const { title, description } = req.body;
    const orgId = req.user.organization_id;
    
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Extract skills and experience from this job description.
      Description: ${description}
      Return JSON: { "skills": [], "experience": "" }`,
      config: { responseMimeType: 'application/json' }
    });
    
    const analysis = JSON.parse(response.text);
    const id = uuidv4();
    
    db.prepare('INSERT INTO jobs (id, organization_id, title, description, skills, experience) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, orgId, title, description, JSON.stringify(analysis.skills), analysis.experience);
    
    logAudit(orgId, 'CREATE_JOB', 'jobs', `Created job: ${title}`);
    res.json({ id, title, ...analysis });
  } catch (error) {
    res.status(500).json({ error: 'Failed' });
  }
});

app.post('/api/candidates/upload', authenticate, authorize(['Super Admin', 'Org Admin', 'HR Manager']), upload.single('resume'), async (req: any, res) => {
  try {
    const { jobId } = req.body;
    const orgId = req.user.organization_id;
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'No file' });

    const pdfData = await pdfParse(file.buffer);
    const resumeText = pdfData.text;

    const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId) as any;
    
    const analysis = await AgentOrchestrator.route(orgId, 'resume_analysis', {
      resumeText,
      jobTitle: job.title,
      jobSkills: job.skills,
      jobExperience: job.experience
    });

    const id = uuidv4();
    db.prepare(`
      INSERT INTO candidates (id, organization_id, job_id, name, email, skills, experience, education, match_score, match_reasoning)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, orgId, jobId, 'Candidate Name', 'email@example.com', JSON.stringify(analysis.skills_found), analysis.experience_years, 'Education', analysis.match_score, analysis.reasoning);

    logAudit(orgId, 'UPLOAD_RESUME', 'candidates', `Uploaded resume for job: ${job.title}`);
    res.json({ id, ...analysis });
  } catch (error) {
    res.status(500).json({ error: 'Failed' });
  }
});

// 2. Support Automation (ResolveAI)
app.post('/api/complaints', authenticate, async (req: any, res) => {
  try {
    const { message } = req.body;
    const orgId = req.user.organization_id;
    const userId = req.user.id;

    const resolution = await AgentOrchestrator.route(orgId, 'complaint_resolution', { message });
    
    const id = uuidv4();
    const isAutoResolved = resolution.confidence > 0.8;
    
    db.prepare(`
      INSERT INTO complaints (id, organization_id, user_id, user_name, user_email, message, category, priority, department, status, solution, confidence_score, is_auto_resolved)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, orgId, userId, req.user.name, req.user.email, message, resolution.category, resolution.priority, resolution.department, isAutoResolved ? 'Resolved' : 'Open', resolution.solution, resolution.confidence, isAutoResolved ? 1 : 0);

    if (isAutoResolved) {
      io.to(orgId).emit('notification', { message: `AI automatically resolved a ${resolution.category} complaint.` });
    }

    res.json({ id, ...resolution, isAutoResolved });
  } catch (error) {
    res.status(500).json({ error: 'Failed' });
  }
});

// 3. Voice Interview AI
app.post('/api/interviews/process', authenticate, async (req: any, res) => {
  try {
    const { audioBase64, candidateId, jobId, currentTranscript } = req.body;
    const orgId = req.user.organization_id;

    // 1. STT (Simulated with Gemini Multimodal if audio is provided, or just text for now)
    // For production, we'd use gemini-2.5-flash-native-audio-preview
    
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-preview-tts',
      contents: [
        { parts: [{ text: `You are an AI Interviewer. The candidate just said something. Respond naturally and ask the next technical question based on the job description and their previous answers.
        Transcript so far: ${currentTranscript}
        Job Description: ${db.prepare('SELECT description FROM jobs WHERE id = ?').get(jobId)}` }] }
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } }
      }
    });

    const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    const textResponse = response.text;

    res.json({ audioBase64: audioData, textResponse });
  } catch (error) {
    res.status(500).json({ error: 'Failed' });
  }
});

// 4. Knowledge Base
app.post('/api/knowledge/upload', authenticate, authorize(['Super Admin', 'Org Admin']), upload.single('document'), async (req: any, res) => {
  try {
    const orgId = req.user.organization_id;
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'No file' });

    let text = '';
    if (file.mimetype === 'application/pdf') {
      const pdfData = await pdfParse(file.buffer);
      text = pdfData.text;
    } else {
      text = file.buffer.toString('utf-8');
    }

    const chunks = text.split('\n\n').filter(c => c.trim().length > 50);
    const stmt = db.prepare('INSERT INTO knowledge_base (id, organization_id, text, embedding, source_document) VALUES (?, ?, ?, ?, ?)');
    
    for (const chunk of chunks) {
      const embedding = await getEmbedding(chunk);
      stmt.run(uuidv4(), orgId, chunk, JSON.stringify(embedding), file.originalname);
    }

    logAudit(orgId, 'UPLOAD_KNOWLEDGE', 'knowledge_base', `Uploaded ${file.originalname}`);
    res.json({ success: true, chunksProcessed: chunks.length });
  } catch (error) {
    res.status(500).json({ error: 'Failed' });
  }
});

app.get('/api/jobs', (req, res) => {
  const orgId = req.headers['x-organization-id'] as string;
  const jobs = db.prepare('SELECT * FROM jobs WHERE organization_id = ? ORDER BY created_at DESC').all(orgId);
  res.json(jobs.map((j: any) => ({ ...j, skills: JSON.parse(j.skills) })));
});

app.post('/api/jobs/:jobId/candidates', upload.single('resume'), async (req, res) => {
  try {
    const orgId = req.headers['x-organization-id'] as string;
    const { jobId } = req.params;
    const file = req.file;

    if (!file) return res.status(400).json({ error: 'No resume file provided' });

    const job = db.prepare('SELECT * FROM jobs WHERE id = ? AND organization_id = ?').get(jobId, orgId) as any;
    if (!job) return res.status(404).json({ error: 'Job not found' });

    let resumeText = '';
    if (file.mimetype === 'application/pdf') {
      const pdfData = await pdfParse(file.buffer);
      resumeText = pdfData.text;
    } else {
      resumeText = file.buffer.toString('utf-8');
    }

    const promptTemplate = db.prepare('SELECT template FROM prompts WHERE name = ?').get('resume_analysis_prompt') as any;
    const prompt = promptTemplate.template
      .replace('{{job_title}}', job.title)
      .replace('{{job_skills}}', job.skills)
      .replace('{{job_experience}}', job.experience)
      .replace('{{resume_text}}', resumeText);

    const response = await ai.models.generateContent({
      model: 'gemini-3.1-pro-preview',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            email: { type: Type.STRING },
            skills: { type: Type.ARRAY, items: { type: Type.STRING } },
            experience: { type: Type.STRING },
            education: { type: Type.STRING },
            match_score: { type: Type.NUMBER },
            match_reasoning: { type: Type.STRING },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            weakness: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ['name', 'email', 'skills', 'experience', 'education', 'match_score', 'match_reasoning', 'strengths', 'weakness']
        }
      }
    });

    const analysis = JSON.parse(response.text || '{}');
    const id = uuidv4();

    logUsage(orgId, 'gemini-3.1-pro-preview', 'resume_analysis');
    const stmt = db.prepare(`
      INSERT INTO candidates (id, organization_id, job_id, name, email, skills, experience, education, match_score, match_reasoning)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id, orgId, jobId, analysis.name || 'Unknown', analysis.email || 'Unknown',
      JSON.stringify(analysis.skills || []), analysis.experience || '',
      analysis.education || '', analysis.match_score || 0, analysis.match_reasoning || ''
    );

    WorkflowEngine.emit('resume_uploaded', { candidateId: id, jobId, matchScore: analysis.match_score });

    res.json({ id, ...analysis });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to process resume' });
  }
});

app.get('/api/jobs/:jobId/candidates', (req, res) => {
  const orgId = req.headers['x-organization-id'] as string;
  const { jobId } = req.params;
  const candidates = db.prepare('SELECT * FROM candidates WHERE job_id = ? AND organization_id = ? ORDER BY match_score DESC').all(jobId, orgId);
  res.json(candidates.map((c: any) => ({ ...c, skills: JSON.parse(c.skills) })));
});

app.post('/api/candidates/:candidateId/interview', async (req, res) => {
  try {
    const orgId = req.headers['x-organization-id'] as string;
    const { candidateId } = req.params;
    const candidate = db.prepare('SELECT * FROM candidates WHERE id = ? AND organization_id = ?').get(candidateId, orgId) as any;
    const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(candidate.job_id) as any;

    const promptTemplate = db.prepare('SELECT template FROM prompts WHERE name = ?').get('interview_question_prompt') as any;
    const prompt = promptTemplate.template
      .replace('{{job_title}}', job.title)
      .replace('{{candidate_skills}}', candidate.skills)
      .replace('{{candidate_experience}}', candidate.experience);

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              expected_answer_topics: { type: Type.STRING },
              type: { type: Type.STRING, description: 'technical or behavioral' }
            },
            required: ['question', 'expected_answer_topics', 'type']
          }
        }
      }
    });

    res.json(JSON.parse(response.text || '[]'));
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate questions' });
  }
});

// 4. Smart Complaint Management System (ResolveAI)
app.post('/api/complaints', async (req, res) => {
  try {
    const orgId = req.headers['x-organization-id'] as string;
    const { user_name, user_email, message } = req.body;

    // RAG: Retrieve context
    const context = await retrieveContext(orgId, message);

    const promptTemplate = db.prepare('SELECT template FROM prompts WHERE name = ?').get('complaint_response_prompt') as any;
    const prompt = promptTemplate.template
      .replace('{{message}}', message)
      .replace('{{context}}', context || 'No relevant context found.');

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            category: { type: Type.STRING },
            priority: { type: Type.STRING },
            department: { type: Type.STRING },
            sentiment: { type: Type.STRING },
            auto_reply: { type: Type.STRING },
            solution: { type: Type.STRING, description: 'Suggested resolution based on context' }
          },
          required: ['category', 'priority', 'department', 'sentiment', 'auto_reply', 'solution']
        }
      }
    });

    const analysis = JSON.parse(response.text || '{}');
    const id = `CMP-${Math.floor(1000 + Math.random() * 9000)}`;

    const stmt = db.prepare(`
      INSERT INTO complaints (id, organization_id, user_name, user_email, message, category, priority, department, sentiment, solution)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id, orgId, user_name, user_email, message,
      analysis.category || 'General', analysis.priority || 'Medium',
      analysis.department || 'Support', analysis.sentiment || 'Neutral',
      analysis.solution || 'Escalate to human agent.'
    );

    WorkflowEngine.emit('complaint_received', { complaintId: id, department: analysis.department, priority: analysis.priority });

    logUsage(orgId, 'gemini-3-flash-preview', 'complaint_analysis');
    res.json({ id, ...analysis, status: 'Open' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to submit complaint' });
  }
});

app.get('/api/complaints', (req, res) => {
  const orgId = req.headers['x-organization-id'] as string;
  const complaints = db.prepare('SELECT * FROM complaints WHERE organization_id = ? ORDER BY created_at DESC').all(orgId);
  res.json(complaints);
});

app.patch('/api/complaints/:id', (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const stmt = db.prepare('UPDATE complaints SET status = ? WHERE id = ?');
  stmt.run(status, id);
  WorkflowEngine.emit('complaint_updated', { complaintId: id, status });
  res.json({ success: true });
});

// 5. Analytics Intelligence Engine
app.get('/api/analytics', (req, res) => {
  const orgId = req.headers['x-organization-id'] as string;
  
  const totalJobs = (db.prepare('SELECT COUNT(*) as count FROM jobs WHERE organization_id = ?').get(orgId) as any).count;
  const totalCandidates = (db.prepare('SELECT COUNT(*) as count FROM candidates WHERE organization_id = ?').get(orgId) as any).count;
  const avgMatchScore = (db.prepare('SELECT AVG(match_score) as avg FROM candidates WHERE organization_id = ?').get(orgId) as any).avg || 0;
  
  const totalComplaints = (db.prepare('SELECT COUNT(*) as count FROM complaints WHERE organization_id = ?').get(orgId) as any).count;
  const resolvedComplaints = (db.prepare('SELECT COUNT(*) as count FROM complaints WHERE organization_id = ? AND status = ?').get(orgId, 'Resolved') as any).count;
  
  const complaintsByDept = db.prepare('SELECT department, COUNT(*) as count FROM complaints WHERE organization_id = ? GROUP BY department').all(orgId);

  res.json({
    recruitment: { totalJobs, totalCandidates, avgMatchScore: Math.round(avgMatchScore) },
    support: { totalComplaints, resolvedComplaints, resolutionRate: totalComplaints ? Math.round((resolvedComplaints / totalComplaints) * 100) : 0 },
    complaintsByDept
  });
});

app.get('/api/system/logs', (req, res) => {
  const orgId = req.headers['x-organization-id'] as string;
  const usage = db.prepare('SELECT * FROM usage_logs WHERE organization_id = ? ORDER BY created_at DESC LIMIT 50').all(orgId);
  const audit = db.prepare('SELECT * FROM audit_logs WHERE organization_id = ? ORDER BY created_at DESC LIMIT 50').all(orgId);
  res.json({ usage, audit });
});

// --- VITE MIDDLEWARE ---
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
