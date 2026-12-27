# Cognora — Beyond Memorization. Into Understanding.

**Cognora** is an AI-powered conceptual learning platform designed to help engineering students move beyond memorization and develop a deeper understanding of technical concepts.

Instead of simply presenting information and testing memory, Cognora follows a structured, interactive learning approach in which students encounter practical challenges, learn concepts, apply their knowledge, receive evidence-based feedback, and improve their understanding.

The platform combines AI-generated learning content with rubric-based evaluation and deterministic backend scoring to encourage genuine conceptual understanding.

---

## Key Features

- **Challenge-First Learning:** Begin with practical problems that encourage critical thinking before studying a concept.
- **AI-Generated Lessons:** Explore three focused lessons designed to explain concepts and their practical applications.
- **Individual Subtopic Learning:** Select specific subtopics instead of having to study an entire subject.
- **Scenario-Based Assessments:** Apply knowledge to practical scenarios and unfamiliar situations.
- **AI-Assisted Evaluation:** Receive detailed feedback supported by evidence from submitted answers.
- **Deterministic Scoring:** Python-based scoring applies predefined evaluation criteria and fixed weights rather than allowing the AI model to assign the final score directly.
- **Targeted Retesting:** Practise weaker skills without changing the original assessment score.
- **Mixed Practice:** Practise multiple selected subtopics through combined assessment scenarios.
- **Learning Dashboard:** Explore subjects, access learning activities, and track learning sessions, completions, scores, and progress.
- **Persistent Assessment Feedback:** Reload results without losing saved assessment feedback and supporting evidence.
- **Session Recovery:** Browser-side caching helps preserve session context and in-progress assessment scenarios.
- **Guest Access:** Explore Cognora without registering for an account.
- **User Authentication:** Register, log in, and access protected learning features.

---

## Learning Workflow

Cognora follows a six-stage learning journey:

| Stage | Description |
|---|---|
| Challenge | Encounter a practical problem before studying the concept. |
| Learn | Explore three focused, AI-generated lessons. |
| Apply | Complete two scenario-based assessment challenges. |
| Reflect | Review evaluation feedback, scores, and supporting evidence. |
| Retest | Practise weaker skills while preserving the original assessment score. |
| Transfer | Develop the ability to apply knowledge in unfamiliar situations. |

---

## Supported Starter Subjects

The initial Computer Science and Engineering subjects include:

### 1. Data Structures
- Arrays
- Linked Lists
- Stacks and Queues
- Trees
- Binary Search Trees
- Graphs
- Hash Tables

### 2. Algorithms
- Searching
- Sorting
- Recursion
- Divide and Conquer
- Greedy Algorithms
- Dynamic Programming
- Graph Algorithms

### 3. Database Management Systems (DBMS)
- Relational Model
- SQL
- Normalization
- Transactions
- Indexing
- Concurrency Control

### 4. Computer Networks
- Network Models
- OSI and TCP/IP Models
- IP Addressing
- Routing
- Transport Layer
- DNS and HTTP

Learners can select an individual subtopic or practise multiple subtopics through Mixed Practice.

---

## Technology Stack

| Component | Technology |
|---|---|
| Frontend Framework | Next.js |
| Frontend Language | TypeScript |
| UI Library | React |
| Backend Framework | Python, FastAPI |
| ORM | SQLAlchemy |
| Production Database | PostgreSQL (Neon) |
| Local Development Database | SQLite |
| AI Integration | Groq API |
| AI Model | OpenAI GPT-OSS 120B via Groq |
| Evaluation Scoring | Python |
| API Communication | HTTP / REST |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Version Control | Git and GitHub |

---

## Authentication and Access

Cognora supports two ways to access the learning platform:

- **Registered Users:** Create an account and log in to access protected learning features.
- **Guest Learners:** Explore the platform without creating an account using guest access.

Protected application routes require a valid authenticated session or guest identifier.

---

## Evaluation Architecture

Cognora uses an AI-assisted evaluation approach combined with deterministic backend scoring.

The evaluation process works as follows:

1. AI classifies predefined rubric criteria as `present`, `partial`, `absent`, or `unclear`.
2. The evaluator provides supporting evidence from the learner's submitted answer.
3. The backend validates whether the supporting quote appears in the submitted answer.
4. Python applies predefined weights and calculates the final score.
5. The platform presents criterion-level feedback, identified knowledge gaps, and suggestions for improvement.

### Scoring Principles

- Evaluation follows predefined rubric criteria.
- Each scenario evaluates conceptual understanding, reasoning, application, and technical accuracy.
- The backend calculates scores using fixed weights.
- Incorrect technical claims are not rewarded merely because they contain relevant keywords.
- Unclear evidence can be treated as provisional and may require further review.
- Retesting focuses on weaker areas without modifying the original assessment result.

**Important:** Deterministic scoring does not guarantee deterministic AI classification. Evaluation reliability should be assessed against benchmark answers covering correct, partial, incorrect, and ambiguous responses.

---

## Project Structure

```text
Cognora/
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── models.py
│   │   ├── schemas.py
│   │   ├── services.py
│   │   ├── evaluator.py
│   │   ├── evidence.py
│   │   ├── lessons.py
│   │   └── db.py
│   │
│   ├── tests/
│   ├── requirements.txt
│   └── .env
│
├── frontend/
│   ├── app/
│   │   ├── dashboard/
│   │   ├── assessment/
│   │   ├── learn/
│   │   ├── results/
│   │   ├── subjects/
│   │   ├── login/
│   │   ├── page.tsx
│   │   └── globals.css
│   │
│   ├── components/
│   ├── lib/
│   ├── public/
│   ├── package.json
│   └── .env.local
│
└── README.md
```

---

## Installation and Setup

### Prerequisites

- Python installed
- Node.js and npm installed
- Git installed
- Groq API key

### 1. Clone the Repository

```bash
git clone https://github.com/aparnabitla2011-rgb/Cognora.git
cd Cognora
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv .venv
```

Activate it on Windows:

```bash
.venv\Scripts\activate
```

For macOS/Linux:

```bash
source .venv/bin/activate
```

Install dependencies:

```bash
python -m pip install -r requirements.txt
```

### 3. Configure Backend Environment

Create a `.env` file inside the backend directory:

```env
GROQ_API_KEY=your_groq_api_key
DATABASE_URL=sqlite:///./concept_compass.db
FRONTEND_ORIGIN=http://localhost:3000
```

For production, configure the PostgreSQL connection string through the deployment platform's environment variables.

**Security note:** Replace the API key placeholder with your own key. Never commit `.env` files or expose API credentials publicly.

The existing database configuration is retained; changing the product name does not require renaming the database.

### 4. Run the Backend

From the backend directory:

```bash
python -m uvicorn app.main:app --reload
```

The backend API will be available at:

`http://127.0.0.1:8000`

API documentation:

`http://127.0.0.1:8000/docs`

### 5. Frontend Setup

Open a second terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Create a `.env.local` file:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

Start the development server:

```bash
npm run dev
```

Open Cognora:

`http://localhost:3000`

---

## Deployment Architecture

Cognora uses separate hosting services for the frontend and backend.

| Component | Deployment Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Production Database | Neon PostgreSQL |
| Source Code | GitHub |

### Production URLs

- **Frontend:** https://cognoraappu.vercel.app
- **Backend:** https://cognora-zbu3.onrender.com
- **API Documentation:** https://cognora-zbu3.onrender.com/docs
- **GitHub Repository:** https://github.com/aparnabitla2011-rgb/Cognora

### Production Environment Variables

Backend:

```env
GROQ_API_KEY=your_groq_api_key
DATABASE_URL=your_postgresql_connection_string
FRONTEND_ORIGIN=https://cognoraappu.vercel.app
```

Frontend:

```env
NEXT_PUBLIC_API_URL=https://cognora-zbu3.onrender.com
```

Configure these values in the respective hosting platforms. Do not publish secret credentials in the repository.

---

## Testing and Quality Checks

### Backend Tests

From the backend directory:

```bash
python -m pytest -q
```

### Frontend Type Checking

From the frontend directory:

```bash
npx tsc --noEmit
```

### Frontend Linting

```bash
npm run lint
```

These checks help identify backend regressions, TypeScript errors, and frontend code-quality issues.

---

## Environment Variables

| Variable | Location | Purpose |
|---|---|---|
| `GROQ_API_KEY` | Backend `.env` | AI API authentication |
| `DATABASE_URL` | Backend `.env` | Database connection |
| `FRONTEND_ORIGIN` | Backend `.env` | Allowed frontend origin |
| `NEXT_PUBLIC_API_URL` | Frontend `.env.local` | Backend API address |

---

## Future Improvements

Potential areas for further development include:

- More learning subjects and technical domains.
- Improved personalized learning recommendations.
- Expanded assessment and scenario libraries.
- More detailed learning analytics.
- Improved evaluation reliability through benchmark testing.
- Additional learning progress visualizations.
- Enhanced accessibility and user experience.

---

## Project Identity

**Cognora**

*Beyond Memorization. Into Understanding.*

An AI-powered conceptual learning platform focused on building genuine understanding, strengthening technical reasoning, and encouraging practical knowledge application.

---

**Built to help students understand concepts, not just memorize them.**
