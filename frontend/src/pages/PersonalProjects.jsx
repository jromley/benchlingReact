import { useState } from 'react'
import Layout from '../components/Layout'
import {
  GINGERBREAD_PASSWORD_KEY,
  GINGERBREAD_PATH,
  gingerbreadApi,
} from '../gingerbreadApi'

// Event projects are private and reached only by passcode. To add another one,
// give it a check that resolves when the passcode is right and a path to open.
const EVENT_PROJECTS = [
  {
    name: 'Gingerbread House Xtreme Home Makeover',
    path: GINGERBREAD_PATH,
    storageKey: GINGERBREAD_PASSWORD_KEY,
    check: (passcode) => gingerbreadApi('/gingerbread', passcode),
  },
]

async function unlockEventProject(passcode) {
  let lastError = null
  for (const project of EVENT_PROJECTS) {
    try {
      await project.check(passcode)
      sessionStorage.setItem(project.storageKey, passcode)
      return project
    } catch (err) {
      lastError = err
      if (err.status !== 403) break // rate limited or server trouble: stop and report it
    }
  }
  throw lastError?.status === 403 ? new Error("That passcode didn't match any event.") : lastError
}

function PasscodeEntry() {
  const [passcode, setPasscode] = useState('')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState(null)
  const unlocked = EVENT_PROJECTS.filter((p) => sessionStorage.getItem(p.storageKey))

  function handleSubmit(event) {
    event.preventDefault()
    setChecking(true)
    setError(null)
    unlockEventProject(passcode)
      .then((project) => window.location.assign(project.path))
      .catch((err) => {
        setError(err.message)
        setChecking(false)
      })
  }

  return (
    <header id="events" className="page-hd">
      <div className="wrap">
        <p className="kicker">Personal Projects</p>
        <h1 className="passcode-title">
          Enter project passcode to access an event project<span className="dot">.</span>
        </h1>
        {unlocked.length > 0 && (
          <div className="passcode-unlocked">
            <p className="muted">You've already entered a passcode in this browser tab:</p>
            <div className="actions">
              {unlocked.map((p) => (
                <a key={p.path} className="btn" href={p.path}>
                  Continue to {p.name} →
                </a>
              ))}
            </div>
          </div>
        )}
        <form onSubmit={handleSubmit} className="contact-form passcode-form">
          <label>
            Project passcode
            <div className="inline-row">
              <input
                type="password"
                required
                autoComplete="off"
                autoFocus={unlocked.length === 0}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
              />
              <button type="submit" className="btn" disabled={checking}>
                {checking ? 'Checking...' : 'Enter'}
              </button>
            </div>
          </label>
          {error && <p className="error">{error}</p>}
        </form>
      </div>
    </header>
  )
}

function PersonalProjects() {
  return (
    <Layout title="Personal Projects">
      <PasscodeEntry />

      <section className="sec">
        <div className="wrap">
          <div className="sechd">
            <h2>Other projects</h2>
          </div>
          <div className="cards">
            <article className="card project">
              <div className="meta">
                <span className="chip chip-live">Live</span>
              </div>
              <h3>This website</h3>
              <p>
                A React frontend and FastAPI backend with PostgreSQL, self-hosted on AWS in
                Podman containers and deployed automatically from GitHub Actions. It also runs
                the AI news feed and Claude-powered chat assistant.
              </p>
              <a className="more" href="/ai-integration">
                See the AI features →
              </a>
            </article>

            <article className="card project">
              <div className="meta">
                <span className="chip">Shipped</span>
              </div>
              <h3>Blue Skies</h3>
              <p>
                An iOS and Android app I built and published for the non-profit Project Refit,
                written in Dart and Flutter.
              </p>
            </article>
          </div>
        </div>
      </section>
    </Layout>
  )
}

export default PersonalProjects
