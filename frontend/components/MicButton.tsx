"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

type SpeechEvent = { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> };
type SpeechRecognizer = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};
type SpeechCtor = new () => SpeechRecognizer;

function getSpeechCtor(): SpeechCtor | null {
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const noSubscription = () => () => {};

export function MicButton({ onText, lang = "en-IN" }: { onText: (text: string) => void; lang?: string }) {
  const supported = useSyncExternalStore(noSubscription, () => getSpeechCtor() !== null, () => false);
  const [listening, setListening] = useState(false);
  const recognizer = useRef<SpeechRecognizer | null>(null);
  const handler = useRef(onText);

  useEffect(() => {
    handler.current = onText;
  }, [onText]);

  useEffect(() => {
    const current = recognizer;
    return () => current.current?.stop();
  }, []);

  function toggle() {
    if (listening) {
      recognizer.current?.stop();
      return;
    }
    const Ctor = getSpeechCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const text = Array.from(event.results)
        .slice(event.resultIndex)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (text) handler.current(text);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognizer.current = rec;
    rec.start();
    setListening(true);
  }

  if (!supported) {
    return <p className="helper-text">Voice input works in Chrome and Edge. You can type your answer instead.</p>;
  }

  return (
    <button type="button" onClick={toggle} aria-pressed={listening} className="button-secondary">
      {listening ? "■ Stop listening" : "🎤 Speak your answer"}
    </button>
  );
}
