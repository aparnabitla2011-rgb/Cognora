
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, type Topic } from "@/lib/api";
import { PageHeading } from "@/components/FeaturePage";

const catalogue: Record<string, string[]> = {
  "data-structures": [
    "Arrays",
    "Linked Lists",
    "Stacks & Queues",
    "Trees",
    "Binary Search Trees",
    "Graphs",
    "Hash Tables",
  ],
  algorithms: [
    "Searching",
    "Sorting",
    "Recursion",
    "Divide and Conquer",
    "Greedy Algorithms",
    "Dynamic Programming",
    "Graph Algorithms",
  ],
  dbms: [
    "Relational Model",
    "SQL",
    "Normalization",
    "Transactions",
    "Indexing",
    "Concurrency Control",
  ],
  "computer-networks": [
    "Network Models",
    "OSI & TCP/IP",
    "IP Addressing",
    "Routing",
    "Transport Layer",
    "DNS & HTTP",
  ],
};

export default function SubjectPage() {
  const params = useParams<{ topicId: string }>();
  const router = useRouter();

  const [topic, setTopic] = useState<Topic | null>(null);
  const [pendingSubtopic, setPendingSubtopic] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .topics()
      .then((items) =>
        setTopic(items.find((x) => x.id === params.topicId) || null)
      )
      .catch(() => setError("Could not load this subject."));
  }, [params.topicId]);

  async function start(subtopic: string) {
    if (!topic || pendingSubtopic) return;

    setPendingSubtopic(subtopic);
    setError("");

    try {
      const s = await api.startSession(topic.id, subtopic);

      const d = {
        ...s,
        topic_id: topic.id,
        topic_name: topic.name,
        subtopic,
      };

      sessionStorage.setItem(
        `cc-session-${s.session_id}`,
        JSON.stringify(d)
      );

      localStorage.setItem(
        `cc-session-${s.session_id}`,
        JSON.stringify(d)
      );

      router.push(`/learn/${s.session_id}`);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not start session."
      );
      setPendingSubtopic(null);
    }
  }

  const concepts =
    catalogue[params.topicId] ||
    ["Core concepts", "Problem solving", "Real-world applications"];

  return (
    <>
      <PageHeading
        eyebrow="SUBJECT EXPLORER"
        title={topic?.name || "Explore this subject"}
        description={
          topic?.description ||
          "Choose a concept to build understanding step by step."
        }
        action={
          <Link href="/subjects" className="cc-outline-button">
            ← All subjects
          </Link>
        }
      />

      <section className="cc-subject-intro">
        <div>
          <span className="cc-mini-tag">LEARN · PRACTISE · APPLY</span>
          <h2>Break the subject into concepts.</h2>
          <p>
            Explore a focused subtopic or practise across the subject.
            Each concept is a starting point for deeper understanding.
          </p>
        </div>

        <div className="cc-subject-intro-art">📚</div>
      </section>

      <div className="cc-section-head cc-subtopic-head">
        <div>
          <h2>Explore subtopics</h2>
          <p>Pick one concept to focus on.</p>
        </div>

        <span className="cc-count-pill">
          {concepts.length} subtopics
        </span>
      </div>

      <div className="cc-concept-grid">
        {concepts.map((c, i) => {
          const isPending = pendingSubtopic === c;

          return (
            <button
              key={c}
              className="cc-concept-card"
              onClick={() => start(c)}
              disabled={!topic || pendingSubtopic !== null}
            >
              <span className="cc-concept-number">
                {String(i + 1).padStart(2, "0")}
              </span>

              <strong>{c}</strong>

              <small>
                Learn the idea and apply it in a new situation.
              </small>

              <b>
                {isPending ? "Preparing…" : "Start learning →"}
              </b>
            </button>
          );
        })}
      </div>

      <section className="cc-card cc-mixed-banner">
        <div>
          <span className="cc-mini-tag">WHOLE-SUBJECT PRACTICE</span>
          <h2>Ready to connect the concepts?</h2>
          <p>
            Mixed Practice is designed to help you move between
            related ideas and recognise which concepts need more attention.
          </p>

          <Link
            href={`/mixed-practice?topicId=${params.topicId}`}
            className="cc-primary-button"
          >
            Explore Mixed Practice →
          </Link>
        </div>

        <span>🎯</span>
      </section>

      {error && (
        <p className="cc-inline-error">{error}</p>
      )}
    </>
  );
}
