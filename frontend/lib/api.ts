
import { authHeaders, clearAuth, getToken, type AuthUser } from "@/lib/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export type Topic = { id: string; name: string; description: string };

export type Started = {
  session_id: string;
  scenario_id: string;
  scenario: string;
  question: string;
};

export type Lesson = {
  title: string;
  explanation: string;
  real_example: string;
  check_question: string;
  key_point: string;
};

export type AssessmentScenario = {
  id: string;
  scenario: string;
  question: string;
  subtopic?: string;
};

export type EvaluationStatus = "present" | "partial" | "absent" | "unclear";

export type ErrorType =
  | "none"
  | "incomplete"
  | "technically_incorrect"
  | "unclear";

export type Evidence = {
  criterion: string;
  status: EvaluationStatus;
  quote: string | null;
  situation?: number;
  criterion_id?: string;
  explanation?: string;
  demonstrated?: string;
  missing?: string;
  error_type?: ErrorType;
  suggestion?: string;
  improved_example?: string;
  flags?: string[];
};

export type CriterionBreakdown = {
  situation?: number;
  scenario_title?: string;
  subtopic?: string;
  criterion_id: string;
  criterion: string;
  category: string;
  status: EvaluationStatus;
  quote: string | null;
  explanation: string;
  demonstrated: string;
  missing: string;
  error_type: ErrorType;
  suggestion: string;
  improved_example: string;
  points_earned: number;
  points_possible: number;
  flags: string[];
};

export type AssessmentResult = {
  category_scores: Record<string, number>;
  total: number;
  weakest: string;
  needs_review: string[];
  flags: string[];
  provisional: boolean;
  subtopic_scores?: Record<string, number>;
  feedback?: string;
  evidence?: Evidence[];
  criterion_breakdown?: CriterionBreakdown[];
};

export type Summary = {
  category_scores: Record<string, number>;
  total: number;
  percent: number;
  provisional: boolean;
  evidence: Evidence[];
};

export type RetestResult = {
  category: string;
  original: number;
  retest: number;
  improvement: number;
};

export type ResultsPayload = {
  assessment: AssessmentResult | null;
  subtopic_scores?: Record<string, number>;
  criterion_breakdown?: CriterionBreakdown[];
  retests: RetestResult[];
  baseline: Summary | null;
  transfer: Summary | null;
};

export type HistoryItem = {
  session_id: string;
  topic_id: string;
  topic_name: string;
  started_at: string | null;
  status: "completed" | "in_progress";
  score: number | null;
  weakest: string | null;
  retest_count: number;
  latest_improvement: number | null;
};

export type HistoryPayload = {
  sessions: HistoryItem[];
  stats: {
    total_sessions: number;
    completed_sessions: number;
    average_score: number | null;
    retests_completed: number;
  };
};

export type RetestScenario = {
  scenario_id: string;
  scenario: string;
  question: string;
  category: string;
};

export type RetestOutcome = {
  category: string;
  score: number;
  original: number;
  improvement: number;
  needs_review: string[];
  provisional: boolean;
  evidence: Evidence[];
};

export type TransferScenario = {
  scenario_id: string;
  scenario: string;
  question: string;
};

export type AuthResponse = {
  token: string;
  user: AuthUser;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401 && getToken()) {
    clearAuth();
    window.location.href = "/login";
  }

  if (!res.ok) {
    const body: { detail?: string } = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }

  return res.json() as Promise<T>;
}

export const api = {
  register: (name: string, email: string, password: string) =>
    request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),

  login: (email: string, password: string) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  logout: () => request<{ ok: boolean }>("/auth/logout", { method: "POST" }),

  topics: () => request<Topic[]>("/topics"),

  subtopics: (topicId: string) =>
    request<{ topic_id: string; subtopics: string[] }>(
      `/topics/${topicId}/subtopics`,
    ),

  startMixedPractice: (topicId: string, subtopics: string[]) =>
    request<{
      session_id: string;
      topic_id: string;
      topic_name: string;
      subtopics: string[];
      scenario_count: number;
    }>("/mixed-practice/start", {
      method: "POST",
      body: JSON.stringify({ topic_id: topicId, subtopics }),
    }),

  history: () => request<HistoryPayload>("/history"),


  startSession: (topicId: string, subtopic: string) =>
  request<Started>("/sessions", {
    method: "POST",
    body: JSON.stringify({
      topic_id: topicId,
      subtopic: subtopic,
    }),
  }),


  saveChallenge: (sessionId: string, scenarioId: string, answer: string) =>
    request<{ saved: boolean }>(`/sessions/${sessionId}/challenge`, {
      method: "POST",
      body: JSON.stringify({ scenario_id: scenarioId, answer }),
    }),

  lessons: (sessionId: string) =>
    request<{ lessons: Lesson[] }>(`/sessions/${sessionId}/lessons`, {
      method: "POST",
    }).then((r) => r.lessons),

  createAssessment: (sessionId: string) =>
    request<{ scenarios: AssessmentScenario[] }>(
      `/sessions/${sessionId}/assessment`,
      { method: "POST" },
    ).then((r) => r.scenarios),

  submitAssessment: (sessionId: string, answers: Record<string, string>) =>
    request<AssessmentResult>(`/sessions/${sessionId}/assessment/submit`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    }),

  results: (sessionId: string) =>
    request<ResultsPayload>(`/sessions/${sessionId}/results`),

  createRetest: (sessionId: string) =>
    request<RetestScenario>(`/sessions/${sessionId}/retest`, {
      method: "POST",
    }),

  submitRetest: (sessionId: string, scenarioId: string, answer: string) =>
    request<RetestOutcome>(`/sessions/${sessionId}/retest/submit`, {
      method: "POST",
      body: JSON.stringify({ scenario_id: scenarioId, answer }),
    }),

  transfer: (sessionId: string) =>
    request<TransferScenario>(`/sessions/${sessionId}/transfer`, {
      method: "POST",
    }),

  submitTransfer: (sessionId: string, scenarioId: string, answer: string) =>
    request<Summary>(`/sessions/${sessionId}/transfer/submit`, {
      method: "POST",
      body: JSON.stringify({ scenario_id: scenarioId, answer }),
    }),
};
