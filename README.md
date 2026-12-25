# Cognora

### Beyond Memorization. Into Understanding.

**Cognora** is an AI-powered conceptual learning platform designed to help engineering students move beyond memorization and develop a deeper understanding of technical concepts.

Instead of simply presenting information and testing memory, Cognora follows an interactive learning approach where students encounter challenges, learn concepts, apply knowledge, receive feedback, and improve their understanding.

## Key Features

- **Challenge-First Learning:** Begin with practical challenges that encourage critical thinking.
- **AI-Generated Lessons:** Learn through focused, structured explanations.
- **Scenario-Based Assessments:** Apply concepts to new situations through practical assessment scenarios.
- **AI-Assisted Evaluation:** Receive feedback supported by evidence from submitted answers.
- **Deterministic Scoring:** Python-based scoring applies predefined evaluation criteria and fixed weights.
- **Targeted Retesting:** Revisit weaker skills without changing the original assessment score.
- **My Learning Dashboard:** Track learning sessions, completions, average scores, and retest activity.
- **Persistent Assessment Feedback:** Reload results without losing saved assessment feedback and evidence.
- **Session Recovery:** Browser-side caching helps preserve session context and in-progress assessment scenarios.

## Learning Workflow

Cognora follows a structured learning journey:

1. **Challenge:** Encounter a practical problem before studying the concept.
2. **Learn:** Explore three focused, AI-generated lessons.
3. **Apply:** Complete two new scenario-based assessment challenges.
4. **Reflect:** Review evaluation feedback and supporting evidence.
5. **Retest:** Practise weaker skills while preserving the original score.
6. **Transfer:** Develop the ability to apply knowledge in unfamiliar situations.

## Supported Starter Subjects

The initial Computer Science and Engineering topics include:

- Data Structures
- Algorithms
- Database Management Systems (DBMS)
- Computer Networks

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | Next.js |
| Frontend language | TypeScript |
| UI library | React |
| Backend | Python, FastAPI |
| Database | SQLite / SQLAlchemy |
| AI integration | Groq API |
| Evaluation scoring | Python |
| API communication | HTTP / REST |

## Project Structure

```text
project-root/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   └── ...
│   ├── requirements.txt
│   └── .env
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── lib/
│   ├── public/
│   └── package.json
│
└── README.md
```

## Installation and Setup

### Prerequisites

- Python installed
- Node.js and npm installed
- Groq API key

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd YOUR_PROJECT_FOLDER
```

Replace the placeholders with your actual GitHub repository URL and project folder name.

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

**Important:** Replace the API key placeholder with your own key. Never commit `.env` files or expose API credentials publicly.

The existing database configuration is retained; changing the product name does not require renaming the database.

### 4. Run the Backend

From the backend directory:

```bash
python -m uvicorn app.main:app --reload
```

The API will be available at:

[http://127.0.0.1:8000](http://127.0.0.1:8000)

API documentation:

[http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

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

Open:

[http://localhost:3000](http://localhost:3000)

## Evaluation Architecture

Cognora uses an AI-assisted evaluation approach combined with deterministic backend scoring.

The evaluation process works as follows:

1. AI classifies predefined rubric criteria as present, partial, absent, or unclear.
2. The evaluator provides supporting evidence from the learner's submitted answer.
3. The backend validates whether the supporting quote appears in the submitted answer.
4. Python applies predefined weights and calculates the final score.

The AI model does not directly assign the final score.

A deterministic scoring calculation does not guarantee deterministic AI classification. Evaluation reliability should be assessed against benchmark answers covering correct, partial, incorrect, and ambiguous responses.

## Testing and Quality Checks

### Backend tests

```bash
cd backend
python -m pytest -q
```

### Frontend type checking

```bash
cd frontend
npx tsc --noEmit
```

### Frontend linting

```bash
npm run lint
```

## Environment Variables

| Variable | Location | Purpose |
|---|---|---|
| `GROQ_API_KEY` | Backend `.env` | AI API authentication |
| `DATABASE_URL` | Backend `.env` | Database connection |
| `FRONTEND_ORIGIN` | Backend `.env` | Allowed frontend origin |
| `NEXT_PUBLIC_API_URL` | Frontend `.env.local` | Backend API address |

## Future Improvements

Potential areas for further development include:

- More learning subjects and technical domains.
- Improved personalized learning recommendations.
- Expanded assessment and scenario libraries.
- More detailed learning analytics.
- Improved evaluation reliability through benchmark testing.

## Project Identity

**Cognora**

*Beyond Memorization. Into Understanding.*

An AI-powered platform focused on building genuine conceptual understanding and practical knowledge application.
