import Layout from '../components/Layout'
import ContactForm from '../components/ContactForm'
import { LINKEDIN_URL } from '../siteLinks'
import headshot from '../assets/headshot.jpg'

const EXPLORE = [
  {
    href: '/current-endeavors',
    label: 'Current Endeavors',
    title: "See what I'm currently working on",
    text: 'My role at Axis Technology, my resume, and where to find me on LinkedIn.',
  },
  {
    href: '/ai-integration',
    label: 'AI Integration',
    title: 'AI news and a chat assistant',
    text: 'Articles from sources I follow, kept fresh by Claude, plus an assistant you can ask about my background.',
  },
  {
    href: '/projects',
    label: 'Personal Projects',
    title: 'Things I build for fun',
    text: 'Side projects, plus passcode access to event projects like the gingerbread house contest.',
  },
]

const QUICK_FACTS = [
  'BS in Computer Science, Drexel University (AI and HCI)',
  'AWS Certified Developer',
  'Built "Blue Skies" for the non-profit Project Refit',
  'Published in "Poems for Writing Prompts, 2nd Ed."',
]

function Home() {
  return (
    <Layout>
      <header className="hero">
        <div className="wrap hero-inner">
          <div className="hero-text">
            <p className="kicker">Software engineer</p>
            <h1>
              Josh Romley<span className="dot">.</span>
            </h1>
            <p className="lede">
              I'm a full-stack engineer with a broad range of experiences who's always
              interested in learning more. I hope this website tells you a bit more about me,
              and if you're interested in working together, please feel free to reach out!
            </p>
            <div className="actions">
              <a className="btn" href="/current-endeavors">
                See what I'm working on →
              </a>
              <a className="btn btn-ghost" href="#contact">
                Get in touch
              </a>
            </div>
          </div>
          <figure className="hero-photo">
            <img src={headshot} alt="Josh Romley" width="600" height="800" />
          </figure>
        </div>
      </header>

      <section className="sec">
        <div className="wrap">
          <div className="sechd">
            <h2>Explore</h2>
          </div>
          <div className="cards">
            {EXPLORE.map((item) => (
              <a key={item.href} className="card card-link" href={item.href}>
                <span className="chip">{item.label}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
                <span className="more">Open →</span>
              </a>
            ))}
          </div>
        </div>
      </section>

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
    </Layout>
  )
}

export default Home
