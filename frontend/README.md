# Cognora — Frontend

**Beyond Memorization. Into Understanding.**

Cognora is an AI-powered conceptual learning platform designed to help students understand concepts, apply their knowledge, evaluate their progress, and improve through personalized learning experiences.

This repository contains the frontend application built with Next.js and TypeScript.

## Tech Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **UI:** React
- **Styling:** CSS
- **API Integration:** FastAPI backend

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create a `.env.local` file inside the `frontend` directory:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

Use your deployed backend URL when running the production application.

### 3. Start the development server

```bash
npm run dev
```

### 4. Open the application

Visit [http://localhost:3000](http://localhost:3000) in your browser.

## Development

You can start modifying the application through the files inside the `app` and `components` directories.

The Next.js development server automatically refreshes the application when changes are saved.

## Type Checking and Linting

```bash
npx tsc --noEmit
npm run lint
```

## Backend Integration

The frontend communicates with the Cognora FastAPI backend through the configured API URL.

Make sure the backend is running before testing features that require API communication.

## Deployment

The frontend can be deployed using the Vercel platform or another hosting provider that supports Next.js.

Configure `NEXT_PUBLIC_API_URL` with the deployed backend URL before deployment.

---

**Cognora — Beyond Memorization. Into Understanding.**