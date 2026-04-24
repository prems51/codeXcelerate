const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');
const XLSX = require('xlsx');
const Participant = require('./models/Participant');

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret';
const ADMIN_KEY = process.env.Admin_key;
// const CLIENT_URL = "http://localhost:5173";
const CLIENT_URL = "https://code-xcelerate.vercel.app/";

let currentActiveQuestionIndex = 0; // Global state for common question progression
let questionStartedAt = Date.now(); // Global timestamp for current question start
let contestStarted = false; // Add state for contest status

mongoose.connect(process.env.Mongo_url || process.env.mongo_url)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: CLIENT_URL, // Added localhost for testing
    // origin: 'http://localhost:5173', // Added localhost for testing
    methods: ['GET', 'POST']
  }
});

const db = new sqlite3.Database('./kbc.db');

db.serialize(() => {
  // We keep answers in SQLite
  db.run("CREATE TABLE IF NOT EXISTS answers (participantId TEXT, questionId TEXT, status TEXT)"); 
});

const questions = [

/* ================= EASY LEVEL ================= */

{
  id: 'q1',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint main() {\n  printf("%d", 3+4*2);\n  return 0;\n}',
  options: ['14', '11', '10', '8'],
  correctAnswer: '11'
},
{
  id: 'q2',
  title: 'Find the Bug',
  type: 'bug',
  code: '#include <stdio.h>\nint main() {\n  float x = 3.14;\n  printf("%d", x);\n  return 0;\n}',
  options: ['%f', '%c', '%s', '%p'],
  correctAnswer: '%f'
},
{
  id: 'q3',
  title: 'Concept Check',
  type: 'concept',
  code: '#include <stdio.h>\nint main() {\n  char c = \'A\';\n  printf("%d", sizeof(c));\n  return 0;\n}',
  options: ['2', '4', '1', 'Depends on compiler'],
  correctAnswer: '1'
},
{
  id: 'q4',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint main() {\n  int a = 10;\n  printf("%d", --a);\n  return 0;\n}',
  options: ['10', '9', 'Error', 'Undefined'],
  correctAnswer: '9'
},

/* ================= MEDIUM LEVEL ================= */

{
  id: 'm1',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint main() {\n  printf("%d", printf("OK"));\n  return 0;\n}',
  options: ['OK2', '2OK', 'OK', 'Error'],
  correctAnswer: 'OK2'
},
{
  id: 'm2',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint main() {\n  int b = 8;\n  printf("%d", --b);\n  return 0;\n}',
  options: ['8', '7', 'Error', 'Undefined'],
  correctAnswer: '7'
},
{
  id: 'm3',
  title: 'Find the Bug',
  type: 'bug',
  code: '#include <stdio.h>\nint main() {\n  int arr[4] = {10,20,30,40};\n  printf("%d", arr[4]);\n  return 0;\n}',
  options: ['Index out of bounds', 'Syntax error', 'No error', 'Type mismatch'],
  correctAnswer: 'Index out of bounds'
},
{
  id: 'm4',
  title: 'Concept Check',
  type: 'concept',
  code: '#include <stdio.h>\nint main() {\n  int y = 3;\n  printf("%d", sizeof(y--));\n  return 0;\n}',
  options: ['y becomes 2', 'y becomes 3', 'Error', 'Undefined'],
  correctAnswer: 'y becomes 3'
},
{
  id: 'm5',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint main() {\n  int b = 20;\n  int *q = &b;\n  printf("%d", *q);\n  return 0;\n}',
  options: ['20', 'Address of b', 'Garbage', 'Error'],
  correctAnswer: '20'
},
{
  id: 'm6',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint main() {\n  int a = -5;\n  printf("%u", a);\n  return 0;\n}',
  options: ['-5', '0', 'Large positive number', 'Error'],
  correctAnswer: 'Large positive number'
},
{
  id: 'm7',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint main() {\n  int a = 3;\n  printf("%d", a << 2);\n  return 0;\n}',
  options: ['12', '6', '3', 'Error'],
  correctAnswer: '12'
},
{
  id: 'm8',
  title: 'Find the Bug',
  type: 'bug',
  code: '#include <stdio.h>\nint main() {\n  int *ptr;\n  *ptr = 10;\n  printf("%d", *ptr);\n  return 0;\n}',
  options: ['Uninitialized pointer dereference', 'Syntax error', 'No error', 'Logic error'],
  correctAnswer: 'Uninitialized pointer dereference'
},
{
  id: 'e9',
  title: 'Find the Bug',
  type: 'bug',
  code: '#include <stdio.h>\nvoid main() {\n  printf("World");\n}',
  options: ['Return type should be int', 'Syntax error', 'No error', 'Missing semicolon'],
  correctAnswer: 'Return type should be int'
},
{
  id: 'cx8',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint main() {\n  int i, j=0;\n  for(i=1; i<=5; i++){\n    j += i;\n  }\n  printf("%d", j);\n  return 0;\n}',
  options: ['15', '10', '14', 'Error'],
  correctAnswer: '15'
},
{
  id: 'e4',
  title: 'Concept Check',
  type: 'concept',
  code: '#include <stdio.h>\nint main() {\n  int x;\n  printf("%d", x);\n  return 0;\n}',
  options: ['0', 'Garbage value', 'Compilation error', '-1'],
  correctAnswer: 'Garbage value'
},
{
  id: 'e5',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint main() {\n  printf("%d", 6 * 3);\n  return 0;\n}',
  options: ['18', '9', '63', '6'],
  correctAnswer: '18'
},
{
  id: 'e6',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint main() {\n  int n = 7;\n  printf("%d", n++);\n  return 0;\n}',
  options: ['8', '7', 'Error', '0'],
  correctAnswer: '7'
},
{
  id: 'e7',
  title: 'Concept Check',
  type: 'concept',
  code: '#include <stdio.h>\nint main() {\n  printf("%lu", sizeof(double));\n  return 0;\n}',
  options: ['4', '8', 'Depends on system', '16'],
  correctAnswer: '8'
},
{
  id: 'e8',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint main() {\n  int a = 15;\n  printf("%d", a % 4);\n  return 0;\n}',
  options: ['3', '4', '15', '1'],
  correctAnswer: '3'
},
{
  id: 'cx12',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint main() {\n  int x=2, y=3, z=4;\n  x += y *= z -= 2;\n  printf("%d %d %d", x, y, z);\n  return 0;\n}',
  options: ['8 6 2', '5 4 2', '6 6 2', 'Error'],
  correctAnswer: '8 6 2'
},

/* ================= NEW EASY ================= */

{
  id: 'ne1',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint main() {\n  int a = 4, b = 9;\n  printf("%d", b / a);\n  return 0;\n}',
  options: ['2', '2.25', '1', '3'],
  correctAnswer: '2'
},
{
  id: 'ne2',
  title: 'Concept Check',
  type: 'concept',
  code: '#include <stdio.h>\nint main() {\n  int a = 0;\n  if(a)\n    printf("True");\n  else\n    printf("False");\n  return 0;\n}',
  options: ['True', 'False', 'Error', 'No output'],
  correctAnswer: 'False'
},

/* ================= NEW MEDIUM ================= */

{
  id: 'nm1',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint main() {\n  int a = 5, b = 2;\n  printf("%d", a & b);\n  return 0;\n}',
  options: ['7', '0', '2', '5'],
  correctAnswer: '0'
},
{
  id: 'nm2',
  title: 'Find the Bug',
  type: 'bug',
  code: '#include <stdio.h>\nint main() {\n  int i = 0;\n  while(i < 5);\n  {\n    printf("%d ", i);\n    i++;\n  }\n  return 0;\n}',
  options: ['Infinite loop due to semicolon after while', 'Missing braces', 'No error', 'Logic error in i++'],
  correctAnswer: 'Infinite loop due to semicolon after while'
},

/* ================= HARD LEVEL ================= */

{
  id: 'h1',
  title: 'Predict Output',
  type: 'output',
  code: '#include <stdio.h>\nint f(int n) {\n  return (n <= 1) ? n : f(n-1) + f(n-2);\n}\nint main() {\n  printf("%d", f(6));\n  return 0;\n}',
  options: ['6', '8', '13', '5'],
  correctAnswer: '8'
},

];

app.post('/register', async (req, res) => {
  const { id, name } = req.body;
  if(!id || !name) return res.status(400).json({ error: 'Missing id or name' });
  
  try {
    let participant = await Participant.findOne({ id });
    if (!participant) {
      participant = new Participant({ id, name });
      await participant.save();
    }
    
    // Generate JWT Token
    const token = jwt.sign({ id: participant.id, name: participant.name }, JWT_SECRET, { expiresIn: '7d' });
    
    res.json({ success: true, token, id: participant.id, name: participant.name });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/admin/verify', (req, res) => {
  const { key } = req.body;
  if (key === ADMIN_KEY) {
    res.json({ success: true, message: 'Admin verified' });
  } else {
    res.status(401).json({ success: false, error: 'Invalid admin key' });
  }
});

app.get('/admin/export-report', async (req, res) => {
  const { key } = req.query;
  if (key !== ADMIN_KEY) {
    return res.status(401).json({ error: 'Unauthorized: Invalid admin key' });
  }

  try {
    const participants = await Participant.find().sort({ score: -1, totalTimeTaken: 1 });
    
    // Process data for Excel
    const reportData = participants.map((p, index) => {
      // Format answers as a descriptive string
      const answerSummary = p.answers.map(a => `${a.questionId}: ${a.answer} (${a.status})`).join(' | ');
      const submissionTimeSummary = p.answers.map(a => `${a.questionId}: ${a.timeTaken}s`).join(' | ');

      return {
        'Rank': index + 1,
        'Team ID': p.id,
        'Name': p.name,
        'Total Score': p.score,
        'Answers Summary': answerSummary,
        'Individual Submission Times': submissionTimeSummary,
        'Total Time Taken (s)': p.totalTimeTaken.toFixed(2),
        'Registration Date': p.createdAt.toLocaleString()
      };
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(reportData);
    XLSX.utils.book_append_sheet(wb, ws, 'Leaderboard Results');

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename="KBC_Contest_Report.xlsx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/questions', (req, res) => {
  // Exclude correct answer when sending to client
  const clientQuestions = questions.map(q => ({ id: q.id, title: q.title, type: q.type, code: q.code, options: q.options }));
  res.json(clientQuestions);
});

// Middleware to verify JWT
const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized: No token provided' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

app.get('/leaderboard', async (req, res) => {
  try {
    const participants = await Participant.find().sort({ score: -1, totalTimeTaken: 1 });
    res.json(participants);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/participant/:id', authMiddleware, async (req, res) => {
  try {
    // Ensure participant can only access their own data
    if (req.user.id !== req.params.id) {
      return res.status(403).json({ error: 'Forbidden: You can only access your own data' });
    }

    const participant = await Participant.findOne({ id: req.params.id });
    if (!participant) return res.status(404).json({ error: 'Participant not found' });
    res.json(participant);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

io.on('connection', (socket) => {
  console.log('Client connected');

  socket.on('submit_answer', async ({ participantId, questionId, answer }) => {
    if (!contestStarted) return; // Prevent submissions if contest hasn't started

    console.log(`Submission received: Participant=${participantId}, Question=${questionId}, Answer="${answer}"`);
    const q = questions.find(q => q.id === questionId);
    if (!q) {
      console.log(`Question ${questionId} not found`);
      return;
    }

    try {
      const participant = await Participant.findOne({ id: participantId });
      if(!participant) {
        console.log(`Participant ${participantId} not found in MongoDB`);
        return;
      }

      // Check if already answered in SQLite using a Promise
      const checkAnswer = () => {
        return new Promise((resolve, reject) => {
          db.get("SELECT * FROM answers WHERE participantId = ? AND questionId = ?", [participantId, questionId], (err, row) => {
            if (err) reject(err);
            else resolve(row);
          });
        });
      };

      const existingAnswer = await checkAnswer();
      const isTimeout = answer === "TIMEOUT";
      const isCorrect = !isTimeout && q.correctAnswer.trim().toLowerCase() === answer.trim().toLowerCase();
      const status = isCorrect ? 'correct' : 'wrong';

      if (!existingAnswer) {
        console.log(`New answer for ${participantId}/${questionId}. Recording...`);
        
        // Calculate time taken
        const timeTaken = Math.min(30, Number(((Date.now() - questionStartedAt) / 1000).toFixed(2)));

        // Record in SQLite
        db.run("INSERT INTO answers (participantId, questionId, status) VALUES (?, ?, ?)", [participantId, questionId, status]);

        // Record in MongoDB array
        participant.answers.push({ questionId, answer, status, timeTaken });
        participant.totalTimeTaken += timeTaken;

        let scoreAdd = 0;
        let reason = '';
        if (isCorrect) {
          participant.score += 10;
          scoreAdd = 10;
          console.log(`Adding 10 points. New score: ${participant.score}`);
        } else {
          reason = isTimeout ? 'Timed Out! No answer submitted.' : 'Incorrect answer. Try better next time!';
        }
        
        await participant.save();
        console.log("Participant saved to MongoDB");

        if (isCorrect) {
          // Broadcast leaderboard update
          const updatedLeaderboard = await Participant.find().sort({ score: -1, totalTimeTaken: 1 });
          io.emit('leaderboard_update', updatedLeaderboard);
        }
        
        socket.emit('answer_result', { questionId, status, correct: isCorrect, scoreAdd, reason });
      } else {
        console.log(`Participant already answered ${questionId}. Status in DB: ${existingAnswer.status}`);
        socket.emit('answer_result', { 
          questionId, 
          status: existingAnswer.status, 
          correct: false, 
          scoreAdd: existingAnswer.status === 'correct' ? 10 : 0, 
          reason: 'You have already answered this question.' 
        });
      }
    } catch (err) {
      console.error("Socket error handler:", err);
      socket.emit('answer_result', { error: 'An internal error occurred. Please try again.' });
    }
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected');
  });

  // Admin control: Start contest
  socket.on('admin_start_contest', ({ key }) => {
    if (key === ADMIN_KEY && !contestStarted) {
      contestStarted = true;
      questionStartedAt = Date.now();
      console.log('Admin started the contest');
      io.emit('contest_started', { currentQIdx: currentActiveQuestionIndex });
    }
  });

  // Admin control: Next question
  socket.on('admin_next_question', ({ key }) => {
    if (key === ADMIN_KEY && contestStarted) {
      if (currentActiveQuestionIndex < questions.length - 1) {
        currentActiveQuestionIndex++;
        questionStartedAt = Date.now(); // Reset question timer
        console.log(`Admin progressed to question index ${currentActiveQuestionIndex}`);
        io.emit('question_update', { currentQIdx: currentActiveQuestionIndex });
      }
    }
  });

  // Sync request for new/refreshing participants
  socket.emit('init_active_question', { 
    currentQIdx: currentActiveQuestionIndex,
    contestStarted: contestStarted 
  });
});

const PORT = process.env.PORT || 1557;
server.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
