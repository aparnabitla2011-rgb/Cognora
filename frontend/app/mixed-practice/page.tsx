"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, type Topic } from "@/lib/api";
import { PageHeading } from "@/components/FeaturePage";

function message(error: unknown) {
  return error instanceof Error ? error.message : "Could not start mixed practice.";
}

export default function MixedPracticePage() {
  const router = useRouter();
  const [topics, setTopics] = useState<Topic[]>([]);
  const [topicId, setTopicId] = useState("");
  const [subtopics, setSubtopics] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(true);
  const [loadingSubtopics, setLoadingSubtopics] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  const topic = useMemo(() => topics.find((item) => item.id === topicId), [topics, topicId]);

  useEffect(() => {
    const requestedTopic = new URLSearchParams(window.location.search).get("topicId") ?? "";
    api.topics()
      .then((items) => {
        setTopics(items);
        const initial = items.some((item) => item.id === requestedTopic) ? requestedTopic : items[0]?.id ?? "";
        setTopicId(initial);
      })
      .catch((err) => setError(message(err)))
      .finally(() => setLoadingTopics(false));
  }, []);

  useEffect(() => {
    if (!topicId) return;
    let active = true;
    setLoadingSubtopics(true);
    setError("");
    api.subtopics(topicId)
      .then((result) => {
        if (!active) return;
        setSubtopics(result.subtopics);
        setSelected(result.subtopics);
      })
      .catch((err) => { if (active) setError(message(err)); })
      .finally(() => { if (active) setLoadingSubtopics(false); });
    return () => { active = false; };
  }, [topicId]);

  function toggleSubtopic(name: string) {
    setSelected((current) => current.includes(name) ? current.filter((item) => item !== name) : [...current, name]);
  }

  async function start() {
    if (!topicId || selected.length < 2) return;
    setStarting(true);
    setError("");
    try {
      const session = await api.startMixedPractice(topicId, selected);
      const context = {
        session_id: session.session_id,
        topic_id: session.topic_id,
        topic_name: session.topic_name,
        practice_mode: "mixed-subtopics",
        subtopics: session.subtopics,
      };
      sessionStorage.setItem(`cc-session-${session.session_id}`, JSON.stringify(context));
      localStorage.setItem(`cc-session-${session.session_id}`, JSON.stringify(context));
      router.push(`/assessment/${session.session_id}`);
    } catch (err) {
      setError(message(err));
      setStarting(false);
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="PRACTISE ACROSS SUBTOPICS"
        title="Mixed Practice"
        description="Choose one subject, then practise across its subtopics in a single assessment."
      />

      <section className="cc-mixed-hero">
        <div>
          <span className="cc-mini-tag">ONE SUBJECT · MANY CONCEPTS</span>
          <h2>Can you choose the right concept when the problem changes?</h2>
          <p>Questions will cover the subtopics you select. After the assessment, you’ll see your overall result and a separate score for each subtopic.</p>
        </div>
        <div className="cc-mixed-hero-art" aria-hidden="true">🧩</div>
      </section>

      <section className="cc-card">
        <div className="cc-section-head">
          <div>
            <h2>1. Choose one subject</h2>
            <p>Mixed Practice stays within this subject.</p>
          </div>
        </div>
        {loadingTopics ? <p className="helper-text">Loading subjects…</p> : (
          <div className="cc-subject-choice-grid">
            {topics.map((item) => (
              <button
                type="button"
                key={item.id}
                className={`cc-subject-choice ${topicId === item.id ? "selected" : ""}`}
                onClick={() => setTopicId(item.id)}
              >
                <span className="cc-choice-check">{topicId === item.id ? "✓" : "○"}</span>
                <span><strong>{item.name}</strong><small>{item.description}</small></span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="cc-card">
        <div className="cc-section-head">
          <div>
            <h2>2. Choose subtopics</h2>
            <p>{topic ? `Select the ${topic.name} areas you want to practise.` : "Choose a subject first."}</p>
          </div>
          <button type="button" className="cc-text-link" onClick={() => setSelected(subtopics)} disabled={!subtopics.length}>Select all</button>
        </div>
        {loadingSubtopics ? <p className="helper-text">Loading subtopics…</p> : (
          <div className="cc-mix-options">
            {subtopics.map((name, index) => (
              <label className={`cc-mix-option ${selected.includes(name) ? "selected" : ""}`} key={name}>
                <input type="checkbox" checked={selected.includes(name)} onChange={() => toggleSubtopic(name)} />
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{name}</strong>
                <small>Include this subtopic in your assessment.</small>
              </label>
            ))}
          </div>
        )}
        <div className="cc-mix-footer">
          <span>{selected.length} of {subtopics.length} subtopics selected</span>
          <span className="cc-status-note">Select at least two subtopics to create a mixed assessment.</span>
        </div>
      </section>

      <section className="cc-card cc-callout">
        <span aria-hidden="true">🎯</span>
        <div>
          <h2>{selected.length} subtopics. One connected assessment.</h2>
          <p>We’ll generate one scenario for each selected subtopic, then score your answers across concept understanding, reasoning, application and accuracy.</p>
        </div>
        <button type="button" className="cc-primary-button" onClick={start} disabled={starting || loadingSubtopics || selected.length < 2}>
          {starting ? "Preparing your practice…" : `Start ${topic?.name ?? "subject"} practice →`}
        </button>
      </section>

      {error && <p role="alert" className="cc-inline-error">{error}</p>}
    </>
  );
}
