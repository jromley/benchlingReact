import { useEffect, useState } from 'react'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import ContactForm from './components/ContactForm'
import NewsList from './components/NewsList'
import ChatWidget from './components/ChatWidget'
import headshot from './assets/headshot.jpg'
import './App.css'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
const LINKEDIN_URL = 'https://www.linkedin.com/in/josh-romley-061a435a/'

const QUICK_FACTS = [
  'BS in Computer Science, Drexel University (AI and HCI)',
  'AWS Certified Developer',
  'Built "Blue Skies" for the non-profit Project Refit',
  'Published in "Poems for Writing Prompts, 2nd Ed."',
]

function App() {
  const [resumeDoc, setResumeDoc] = useState(null)
  const [documentError, setDocumentError] = useState(null)

  useEffect(() => {
    fetch(`${API_URL}/documents`)
      .then((res) => res.json())
      .then((docs) => setResumeDoc(docs[0] ?? null))
      .catch((err) => setDocumentError(err.message))
  }, [])

  return (
    <div id="top">
      <Navbar />

      <header className="hero">
        <div className="wrap hero-inner">
          <div className="hero-text">
            <p className="kicker">Software engineer</p>
            <h1>
              Josh Romley<span className="dot">.</span>
            </h1>
            <p className="lede">
              Full-stack engineer who ships — from cloud infrastructure to apps people actually use.
            </p>
            <div className="actions">
              <a className="btn" href="#contact">
                Get in touch
              </a>
              <a className="btn btn-ghost" href="#resume">
                View resume →
              </a>
            </div>
          </div>
          <figure className="hero-photo">
            <img src={headshot} alt="Josh Romley" width="600" height="800" />
          </figure>
        </div>
      </header>

      <main>
        <section id="about" className="sec">
          <div className="wrap">
            <div className="sechd">
              <h2>About me</h2>
            </div>
            <div className="two">
              <div className="prose">
                <p>
                  I'm a software engineer with a BS in Computer Science from Drexel
                  University, concentrated in AI and Human-Computer Interaction. I
                  also completed Cogent University's professional Java development
                  course and hold an AWS Certified Developer certification.
                </p>
                <p>
                  I've built software at companies of all sizes — Comcast, SAS,
                  Axis Technology, Zift, and ReverbNation — primarily in Java, with
                  plenty of Python, various JavaScript stacks, Bash, PowerShell,
                  C#, and Dart/Flutter. I built and published the
                  iOS/Android app "Blue Skies" for the non-profit Project Refit.
                </p>
                <p>
                  Outside of work, I'm an avid reader, traveler, backpacker, and surfer.
                  I've raised over 100,000 chickens and love cooking. It's like
                  a science experiment where your grade is obvious with the end product.
                  I also have multiple poems published in "Poems for Writing Prompts, 2nd Ed."
                </p>
                <p>
                  I'm always happy to talk, feel free to connect with me on{' '}
                  <a href={LINKEDIN_URL} target="_blank" rel="noreferrer">
                    LinkedIn
                  </a>
                  .
                </p>
              </div>
              <aside>
                <h3 className="side-title">Quick facts</h3>
                <ul className="facts">
                  {QUICK_FACTS.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
              </aside>
            </div>
          </div>
        </section>

        <section id="resume" className="sec">
          <div className="wrap">
            <div className="sechd">
              <h2>Resume</h2>
              {resumeDoc && (
                <a href={`${API_URL}/documents/${resumeDoc.id}/file?download=true`} download>
                  Download PDF →
                </a>
              )}
            </div>
            {documentError && <p className="error">Error: {documentError}</p>}
            {resumeDoc && (
              <div className="frame">
                <iframe
                  title={resumeDoc.filename}
                  src={`${API_URL}/documents/${resumeDoc.id}/file#zoom=75`}
                />
              </div>
            )}
          </div>
        </section>

        <section id="ai-integration" className="sec">
          <div className="wrap">
            <div className="sechd">
              <h2>AI integration</h2>
            </div>
            <p className="intro">
              Here's a list of AI articles from sources I pay attention to.
              Claude regularly updates the list with the latest information. I
              also integrated a chat assistant to ask about my background.
            </p>
            <div className="two">
              <div className="card">
                <h3>Latest AI news</h3>
                <NewsList />
              </div>
              <div className="card">
                <h3>Ask about me</h3>
                <ChatWidget />
              </div>
            </div>
          </div>
        </section>

        <section id="contact" className="sec">
          <div className="wrap two">
            <div>
              <h2>Contact me</h2>
              <p className="intro">
                Questions, opportunities, or just want to say hi? Send a note and
                I'll get back to you.
              </p>
            </div>
            <div className="card">
              <ContactForm />
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default App
