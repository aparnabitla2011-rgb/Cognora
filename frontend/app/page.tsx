import Link from "next/link";

const topics = [
  {
    icon: "⌘",
    tone: "blue",
    title: "Data Structures",
    description: "Understand how data is organized and stored.",
  },
  {
    icon: "⌁",
    tone: "lilac",
    title: "Algorithms",
    description: "Explore problem-solving techniques and logic.",
  },
  {
    icon: "▤",
    tone: "mint",
    title: "Database Management",
    description: "Learn SQL, normalization, and database concepts.",
  },
  {
    icon: "◎",
    tone: "peach",
    title: "Computer Networks",
    description: "Explore networking, protocols, and communication.",
  },
];

const steps = [
  {
    number: "01",
    title: "Choose a concept",
    description:
      "Select a subject and focus on the specific subtopic you want to understand.",
  },
  {
    number: "02",
    title: "Try a real-world challenge",
    description:
      "Apply your knowledge to a practical scenario instead of just memorizing definitions.",
  },
  {
    number: "03",
    title: "Learn through focused modules",
    description:
      "Explore explanations, examples, and guided learning activities.",
  },
  {
    number: "04",
    title: "Assess and improve",
    description:
      "Understand your strengths, identify learning gaps, and practise again.",
  },
];

const features = [
  {
    icon: "✦",
    title: "Practical challenges",
    description:
      "Connect classroom concepts with situations you may encounter in real applications.",
  },
  {
    icon: "◎",
    title: "Focused learning",
    description:
      "Study individual subtopics through structured learning modules.",
  },
  {
    icon: "↗",
    title: "Meaningful feedback",
    description:
      "Understand what you know, where you need improvement, and why.",
  },
  {
    icon: "↻",
    title: "Retest and improve",
    description:
      "Revisit your learning gaps and practise until your understanding improves.",
  },
];

export default function HomePage() {
  return (
    <main>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/" className="brand">
            <span className="brand-mark">C</span>
            <span>Cognora</span>
          </Link>

          <nav className="main-nav">
            <a href="#why-cognora" className="nav-link">
              Why Cognora
            </a>
            <a href="#how-it-works" className="nav-link">
              How it works
            </a>
            <a href="#features" className="nav-link">
              Features
            </a>
            <Link href="/login" className="nav-cta">
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <div className="page-wrap">
        {/* HERO SECTION */}
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              LEARNING THAT GOES BEYOND THE CLASSROOM
            </div>

            <h1 className="display-title">
              Don't just learn it.
              <br />
              <span>Understand it.</span>
            </h1>

            <p className="body-copy">
              Move beyond memorizing definitions. Explore concepts, solve
              practical challenges, and discover how well you truly understand
              what you learn.
            </p>

            <div className="hero-actions">
              <Link href="/login" className="button-primary">
                Start learning <span>→</span>
              </Link>

              <a href="#how-it-works" className="button-secondary">
                Discover Cognora
              </a>
            </div>

            <p className="body-copy">
              No account? You can also continue as a guest.
            </p>
          </div>

          <div className="hero-visual">
            <div className="hero-blob" />

            <div className="hero-card">
              <div className="hero-card-top">
                <span>YOUR LEARNING JOURNEY</span>
                <span className="live-pill">ACTIVE</span>
              </div>

              <div className="scenario-art">
                <div className="art-sun" />
                <div className="art-hill" />
                <div className="art-tower" />
              </div>

              <h3 className="scenario-card-title">
                Can you apply what you know?
              </h3>

              <p className="body-copy">
                Explore a challenge. Think through the problem. Build your
                understanding.
              </p>

              <div className="scenario-card-foot">
                <span>Practical learning</span>
                <span>✦ Cognora</span>
              </div>
            </div>

            <div className="float-note">
              <span className="note-icon">✦</span>
              <span>Learn with purpose</span>
            </div>
          </div>
        </section>

        {/* TRUST STRIP */}
        <section className="trust-strip">
          <span>Structured learning</span>
          <span>Practical application</span>
          <span>Focused feedback</span>
          <span>Continuous improvement</span>
        </section>

        {/* WHY COGNORA */}
        <section className="section-block" id="why-cognora">
          <div className="section-heading">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              WHY COGNORA
            </div>

            <h2 className="section-title">
              Knowing the answer isn't the same as understanding it.
            </h2>

            <p className="body-copy">
              Reading notes and memorizing definitions can help you prepare
              for exams. But real understanding comes when you can explain a
              concept, apply it to a new situation, and recognize where your
              knowledge needs improvement.
            </p>
          </div>

          <div className="topic-grid">
            <article className="topic-card">
              <div className="topic-icon topic-icon-peach">01</div>
              <h3 className="topic-name">Move beyond memorization</h3>
              <p className="topic-description">
                Go beyond remembering definitions and explore how concepts
                work in practical situations.
              </p>
            </article>

            <article className="topic-card">
              <div className="topic-icon topic-icon-lilac">02</div>
              <h3 className="topic-name">Understand your gaps</h3>
              <p className="topic-description">
                Get feedback that helps you identify which parts of a concept
                need more attention.
              </p>
            </article>

            <article className="topic-card">
              <div className="topic-icon topic-icon-green">03</div>
              <h3 className="topic-name">Improve with practice</h3>
              <p className="topic-description">
                Use focused learning and retests to strengthen your
                understanding over time.
              </p>
            </article>
          </div>
        </section>

        {/* TOPICS */}
        <section className="section-block">
          <div className="section-heading">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              EXPLORE WHAT YOU CAN LEARN
            </div>

            <h2 className="section-title">
              Turn complex concepts into clear understanding.
            </h2>

            <p className="body-copy">
              Start with a subject, choose a specific subtopic, and build your
              knowledge step by step.
            </p>
          </div>

          <div className="topic-grid">
            {topics.map((topic) => (
              <article className="topic-card" key={topic.title}>
                <div className={`topic-icon topic-icon-${topic.tone}`}>
                  {topic.icon}
                </div>

                <h3 className="topic-name">{topic.title}</h3>

                <p className="topic-description">{topic.description}</p>

                <span className="topic-cta">Explore with Cognora →</span>
              </article>
            ))}
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="section-block" id="how-it-works">
          <div className="section-heading">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              HOW IT WORKS
            </div>

            <h2 className="section-title">
              A learning journey with a clear purpose.
            </h2>

            <p className="body-copy">
              Cognora connects learning, application, and assessment in one
              structured experience.
            </p>
          </div>

          <div className="steps-grid">
            {steps.map((step) => (
              <article className="step-card" key={step.number}>
                <span className="step-number">{step.number}</span>
                <h3 className="topic-name">{step.title}</h3>
                <p className="topic-description">{step.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* FEATURES */}
        <section className="section-block" id="features">
          <div className="feature-band">
            <div>
              <div className="eyebrow">
                <span className="eyebrow-dot" />
                THE COGNORA EXPERIENCE
              </div>

              <h2 className="section-title">
                More than an explanation. A path to understanding.
              </h2>

              <p className="body-copy">
                General-purpose AI chatbots can explain concepts and answer
                questions. Cognora brings learning activities, practical
                challenges, assessments, feedback, and retests together in a
                dedicated learning journey.
              </p>

              <Link href="/login" className="button-primary">
                Experience Cognora →
              </Link>
            </div>

            <div className="feature-demo">
              <div className="demo-line">
                <span>Concept understanding</span>
                <span>Learning</span>
              </div>

              <div className="demo-track">
                <div className="demo-fill" style={{ width: "82%" }} />
              </div>

              <div className="demo-line">
                <span>Practical application</span>
                <span>Practice</span>
              </div>

              <div className="demo-track">
                <div className="demo-fill" style={{ width: "68%" }} />
              </div>

              <div className="demo-line">
                <span>Knowledge gaps</span>
                <span>Identify</span>
              </div>

              <div className="demo-track">
                <div className="demo-fill" style={{ width: "45%" }} />
              </div>

              <p className="body-copy">
                Learn. Apply. Assess. Improve.
              </p>
            </div>
          </div>

          <div className="topic-grid">
            {features.map((feature) => (
              <article className="topic-card" key={feature.title}>
                <div className="topic-icon topic-icon-green">
                  {feature.icon}
                </div>

                <h3 className="topic-name">{feature.title}</h3>

                <p className="topic-description">{feature.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="section-block">
          <div className="section-heading">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              YOUR NEXT STEP STARTS HERE
            </div>

            <h2 className="section-title">
              Ready to learn beyond memorization?
            </h2>

            <p className="body-copy">
              Start exploring concepts, take on practical challenges, and
              discover what you are capable of understanding.
            </p>

            <div className="hero-actions">
              <Link href="/login" className="button-primary">
                Get started with Cognora →
              </Link>

              <Link href="/login" className="button-secondary">
                Continue as a guest
              </Link>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="site-footer">
          <Link href="/" className="brand">
            <span className="brand-mark">C</span>
            <span>Cognora</span>
          </Link>

          <p className="body-copy">
            Beyond memorization. Into understanding.
          </p>

          <span>© {new Date().getFullYear()} Cognora</span>
        </footer>
      </div>
    </main>
  );
}