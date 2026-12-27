# Cognora — Frontend

**Beyond Memorization. Into Understanding.**

Cognora is an AI-powered conceptual learning platform designed to help engineering students move beyond memorization and develop a deeper understanding of technical concepts.

This repository contains the frontend application of Cognora, built using Next.js, React, and TypeScript.

The frontend provides an interactive learning experience that connects practical challenges, AI-generated lessons, scenario-based assessments, evaluation feedback, and personalized learning progress.

---

## Features

- **Public Landing Page:** Introduces Cognora, its learning approach, key features, and supported subjects.
- **User Authentication:** Provides registration and login functionality.
- **Guest Mode:** Allows learners to explore Cognora without creating an account.
- **Learning Dashboard:** Provides access to learning activities and progress information.
- **Subject Exploration:** Browse supported Computer Science and Engineering subjects.
- **Individual Subtopic Selection:** Start learning a specific subtopic within a subject.
- **Challenge-First Learning:** Present practical scenarios before concept explanations.
- **AI-Generated Lessons:** Display three focused learning modules for each learning session.
- **Scenario-Based Assessments:** Allow learners to apply their knowledge through practical questions.
- **Evaluation Results:** Display scores, criterion-level feedback, supporting evidence, and knowledge gaps.
- **Targeted Retesting:** Help learners practise weaker areas.
- **Mixed Practice:** Combine multiple selected subtopics into assessment practice.
- **Progress Tracking:** View learning history, completed sessions, scores, and learning activity.

---

## Tech Stack

| Component | Technology |
|---|---|
| Framework | Next.js 16 |
| Routing | Next.js App Router |
| Language | TypeScript |
| UI Library | React |
| Styling | CSS |
| API Integration | FastAPI |
| HTTP Communication | REST API |
| Authentication | Token-based and guest access |
| Deployment | Vercel |

---

## Project Structure

```text
frontend/
│
├── app/
│   ├── dashboard/
│   ├── login/
│   ├── subjects/
│   ├── subject/
│   ├── learn/
│   ├── assessment/
│   ├── results/
│   ├── page.tsx
│   ├── layout.tsx
│   └── globals.css
│
├── components/
│   ├── AppShell.tsx
│   ├── AuthGate.tsx
│   └── ...
│
├── lib/
│   ├── api.ts
│   ├── auth.ts
│   └── ...
│
├── public/
├── package.json
└── README.md
```

---

## Getting Started

### Prerequisites

- Node.js installed
- npm installed
- Cognora backend available locally or through its deployed API

### 1. Navigate to the Frontend Directory

```bash
cd frontend
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file inside
