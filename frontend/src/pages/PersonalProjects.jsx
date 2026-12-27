import { useState } from 'react'
import Layout, { PageHeader } from '../components/Layout'
import {
  GINGERBREAD_PASSWORD_KEY,
  GINGERBREAD_PATH,
  gingerbreadApi,
} from '../gingerbreadApi'

function GingerbreadCard() {
  const [password, setPassword] = useState('')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState(null)
  const alreadyUnlocked = Boolean(sessionStorage.getItem(GINGERBREAD_PASSWORD_KEY))

  function handleSubmit(event) {
    event.preventDefault()
    setChecking(true)
    setError(null)
    gingerbreadApi('/gingerbread', password)
      .then(() => {
        sessionStorage.setItem(GINGERBREAD_PASSWORD_KEY, password)
        window.location.assign(GINGERBREAD_PATH)
      })
      .catch((err) => {
        setError(err.message)
        setChecking(false)
      })
  }

  return (
    <article id="gingerbread" className="card project">
      <div className="meta">
        <span className="chip chip-live">Live</span>
        <span className="chip">Guests only</span>
      </div>
      <h3>Gingerbread House Xtreme Home Makeover</h3>
      <p>
        Scoring app for our family gingerbread house contest. Judges pick their name, score
        each house against the rubric, and the leaderboard updates itself from a Google Sheet.
      </p>
      {alreadyUnlocked ? (
        <a className="btn" href={GINGERBREAD_PATH}>
          Open the contest →
        </a>
      ) : (
        <form onSubmit={handleSubmit} className="contact-form inline-form">
          <label>
            Guest password
            <div className="inline-row">
              <input
                type="password"
                required
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="submit" className="btn" disabled={checking}>
                {checking ? 'Checking...' : 'Enter'}
              </button>
            </div>
          </label>
          {error && <p className="error">{error}</p>}
        </form>
      )}
    </article>
  )
}

function PersonalProjects() {
  return (
    <Layout title="Personal Projects">
      <PageHeader kicker="For fun" title="Personal Projects">
        Things I build outside of work, for friends, family, and myself.
      </PageHeader>

      <section className="sec">
        <div className="wrap cards">
          <GingerbreadCard />

          <article className="card project">
            <div className="meta">
              <span className="chip chip-live">Live</span>
            </div>
            <h3>This website</h3>
            <p>
              A React frontend and FastAPI backend with PostgreSQL, self-hosted on AWS in
              Podman containers and deployed automatically from GitHub Actions. It also runs the
              AI news feed and Claude-powered chat assistant.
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
      </section>
    </Layout>
  )
}

export default PersonalProjects
