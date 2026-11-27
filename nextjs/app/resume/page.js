import Link from 'next/link';
import PrintButton from '@/components/PrintButton';

export const metadata = {
  title: 'Resume',
  description:
    'Resume of Aakash Gupta — AI/ML Engineer building RAG applications, AI agents and machine learning solutions.',
};

const TOOLS = [
  'Python', 'LangChain', 'LangGraph', 'OpenAI API', 'Ollama', 'RAG', 'FAISS', 'Pinecone',
  'FastAPI', 'Streamlit', 'Scikit-learn', 'Pandas', 'NumPy', 'SQL', 'Docker', 'Git',
];

const WORK = [
  {
    slug: 'work-multi-agent-research',
    title: 'AI-Powered Multi-Agent Research Intelligence',
    desc: 'Researches topics, analyzes web sources and generates structured reports with search, reader, writer and critic agents. Python · LangChain · LangGraph · OpenAI.',
    status: 'Built',
    link: 'https://multi-agent-research-system-aqewssxctmpu5r45pgrxut.streamlit.app/',
    linkText: 'Live demo',
  },
  {
    slug: 'work-pdf-insights',
    title: 'PDF Insights Engine — RAG',
    desc: 'Upload PDFs, process their content and ask questions grounded in the documents. RAG · LangChain · FAISS · LLMs.',
    status: 'Built',
    link: 'https://pdf-insight-engine-8wek9gti5pcymzxarczmg8.streamlit.app/',
    linkText: 'Live demo',
  },
  {
    slug: 'work-movie-recommendation',
    title: 'Movie Recommendation System',
    desc: 'Content-based recommendations using TF-IDF and cosine similarity, served through FastAPI. Interstellar 0.94 · Arrival 0.87 · Blade Runner 2049 0.80.',
    status: 'Built',
    link: 'https://codewithskyies-movie-recommendation-system-streamlit-app-nxrndo.streamlit.app/',
    linkText: 'Live demo',
  },
  {
    slug: 'work-mental-health',
    title: 'Mental Health Score Predictor',
    desc: 'Regression model scoring student mental health from social media usage, sleep, study hours and stress, behind a FastAPI endpoint. Scikit-learn · FastAPI · Pandas.',
    status: 'Built',
    link: 'https://mental-health-score-1-jswj.onrender.com/',
    linkText: 'Live demo',
  },
  {
    slug: 'work-vyaparsathi',
    title: 'VyaparSathi — Business OS',
    desc: 'MERN platform for Indian small businesses — billing, inventory, Khata credit and analytics, plus an AI Artisan Copilot for cataloguing, pricing and buyer matching.',
    status: 'Built',
    link: 'https://github.com/theaakashgupta/vyaparsathi',
    linkText: 'Source code',
  },
  {
    slug: 'work-code-review',
    title: 'Code Review Agent',
    desc: 'AI agent that reviews pull requests automatically — reading diffs, flagging bugs and style issues, leaving structured comments. LangGraph · Mistral · FastAPI.',
    status: 'In progress',
    link: null,
  },
  {
    slug: 'work-heart-disease',
    title: 'Heart Disease Prediction',
    desc: 'Classification model predicting heart disease risk — data cleaning, feature selection and evaluation on medical datasets.',
    status: 'In progress',
    link: null,
  },
];

export default function ResumePage() {
  return (
    <main className="resume-page">
      <div className="profile-container">
        <div className="resume-toolbar">
          <span className="resume-kicker">Resume · one page · print-ready</span>
          <PrintButton />
        </div>

        <div className="resume-sheet">
          <header className="resume-head">
            <div>
              <h1>Aakash Gupta</h1>
              <p className="resume-role">AI/ML Engineer</p>
            </div>
            <p className="resume-contact">
              Greater Noida, India — remote<br />
              <a href="mailto:aakashsahuu0188@gmail.com">aakashsahuu0188@gmail.com</a><br />
              <a href="https://github.com/theaakashgupta" target="_blank" rel="noopener noreferrer">GitHub</a> ·{' '}
              <a href="https://www.linkedin.com/in/aakashsahuu" target="_blank" rel="noopener noreferrer">LinkedIn</a> ·{' '}
              <a href="https://x.com/skyxaakash" target="_blank" rel="noopener noreferrer">X / Twitter</a>
            </p>
          </header>

          <section className="resume-section">
            <h2>Profile</h2>
            <p>
              I turn “can you build this?” into systems that actually run. Computer Science engineer
              focused on AI applications, RAG systems, intelligent agents and machine learning
              solutions — with care for the details that make them useful in production.
            </p>
          </section>

          <section className="resume-section">
            <h2>Toolkit</h2>
            <ul className="resume-chips">
              {TOOLS.map((tool) => <li key={tool}>{tool}</li>)}
            </ul>
          </section>

          <section className="resume-section">
            <h2>Selected work</h2>
            <div className="resume-items">
              {WORK.map((item) => (
                <div className="resume-item" key={item.slug}>
                  <div>
                    <h3>
                      <Link href={`/work/${item.slug}`}>{item.title}</Link>
                      <span className="resume-status">{item.status}</span>
                    </h3>
                    <p>{item.desc}</p>
                  </div>
                  {item.link && (
                    <span className="resume-tags">
                      <a href={item.link} target="_blank" rel="noopener noreferrer">{item.linkText}</a>
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="resume-section">
            <h2>Education</h2>
            <p>
              <strong>Galgotia College of Engineering &amp; Technology</strong> — B.Tech, Computer
              Science &amp; Engineering · 2024 — 2028 · Greater Noida.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
