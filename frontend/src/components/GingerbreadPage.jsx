import { useCallback, useEffect, useRef, useState } from 'react'
import Layout from './Layout'
import {
  GINGERBREAD_PASSWORD_KEY,
  GINGERBREAD_PATH,
  gingerbreadApi as api,
} from '../gingerbreadApi'

const UNLOCK_URL = '/projects'

function judgeFromUrl() {
  return new URLSearchParams(window.location.search).get('judge')
}

function GingerbreadPage() {
  const [password] = useState(() => sessionStorage.getItem(GINGERBREAD_PASSWORD_KEY) ?? '')
  const [contest, setContest] = useState(null)
  const [error, setError] = useState(null)
  const [judge, setJudge] = useState(judgeFromUrl)
  const judgeRef = useRef(judge)
  useEffect(() => {
    judgeRef.current = judge
  }, [judge])

  const loadContest = useCallback(() => {
    return api('/gingerbread', password)
      .then((data) => {
        setContest(data)
        setError(null)
      })
      .catch((err) => {
        if (err.status === 403) {
          // The password changed or was wrong: send guests back to enter it again.
          sessionStorage.removeItem(GINGERBREAD_PASSWORD_KEY)
          window.location.replace(UNLOCK_URL)
          return
        }
        setError(err.message)
      })
  }, [password])

  useEffect(() => {
    if (!password) {
      window.location.replace(UNLOCK_URL)
      return
    }
    loadContest()
  }, [password, loadContest])

  // Picking a name adds a history entry, so the browser's back button returns to
  // the contest's main page instead of skipping past it to Personal Projects.
  // Chrome also fires popstate for in-page links like the table of contents (#gb-rubric),
  // so only react when the judge in the URL actually changed. Otherwise this would
  // undo the jump to the section.
  useEffect(() => {
    function syncFromUrl() {
      const next = judgeFromUrl()
      if (next === judgeRef.current) return
      setJudge(next)
      window.scrollTo(0, 0)
    }
    window.addEventListener('popstate', syncFromUrl)
    return () => window.removeEventListener('popstate', syncFromUrl)
  }, [])

  function openJudge(name) {
    window.history.pushState({ gingerbreadJudge: name }, '', `${GINGERBREAD_PATH}?judge=${encodeURIComponent(name)}`)
    setJudge(name)
    window.scrollTo(0, 0)
  }

  function goToContestHome() {
    if (window.history.state?.gingerbreadJudge) {
      window.history.back() // popstate brings us home, same as the browser's back button
      return
    }
    // Arrived straight on a judge link (e.g. a bookmark): nothing to go back to.
    window.history.replaceState(null, '', GINGERBREAD_PATH)
    setJudge(null)
    window.scrollTo(0, 0)
  }

  const judgeIsBuilder = contest?.builders.some((b) => b.name === judge)

  return (
    <Layout title="Gingerbread">
      <section className="gingerbread wrap">
        {judgeIsBuilder ? (
          <button type="button" className="gingerbread-back" onClick={goToContestHome}>
            ← Contest home
          </button>
        ) : (
          <a className="gingerbread-back" href="/projects">
            ← Personal Projects
          </a>
        )}
        <h2>
          Gingerbread House Xtreme Home Makeover<span className="dot">.</span>
        </h2>

        {!contest && !error && <p className="muted">Loading the contest...</p>}
        {error && <p className="error">{error}</p>}

        {contest && !judgeIsBuilder && (
          <>
            <TableOfContents contest={contest} />
            <NamePicker
              builders={contest.builders}
              password={password}
              onPick={openJudge}
              onChanged={loadContest}
            />
            <Leaderboard contest={contest} />
            <Rules rules={contest.rules} />
            <RubricGuide contest={contest} />
          </>
        )}

        {contest && judgeIsBuilder && (
          <JudgePanel
            key={judge}
            password={password}
            contest={contest}
            judge={judge}
            onBack={goToContestHome}
            onSaved={loadContest}
          />
        )}
      </section>
    </Layout>
  )
}

function TableOfContents({ contest }) {
  const entries = [
    { id: 'gb-judges', label: 'Pick your name' },
    { id: 'gb-leaderboard', label: 'Leaderboard' },
    contest.rules?.length ? { id: 'gb-rules', label: 'Rules' } : null,
    { id: 'gb-rubric', label: 'Rubric guide' },
  ].filter(Boolean)

  return (
    <nav className="gingerbread-toc" aria-label="On this page">
      <h3>On this page</h3>
      <ol>
        {entries.map((entry) => (
          <li key={entry.id}>
            <a href={`#${entry.id}`}>{entry.label}</a>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function Rules({ rules }) {
  if (!rules?.length) return null
  return (
    <div id="gb-rules" className="gingerbread-block">
      <h3>Rules</h3>
      <ul className="facts">
        {rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
    </div>
  )
}

const DEFAULT_LEVEL_NAMES = ['Rough', 'Passable', 'Good', 'Outstanding']

function RubricGuide({ contest }) {
  const levelNames = contest.level_names?.length ? contest.level_names : DEFAULT_LEVEL_NAMES
  const totalPoints = contest.categories.reduce((sum, c) => sum + c.max, 0)

  return (
    <div id="gb-rubric" className="gingerbread-block">
      <h3>Rubric guide</h3>
      <p className="gingerbread-hint">
        {contest.categories.length} categories, {totalPoints} points in all. The descriptions are
        guidelines, so judges can give any score in between.
      </p>
      <div className="rubric-list">
        {contest.categories.map((category) => (
          <article key={category.name} className="card rubric-card">
            <div className="rubric-head">
              <h4>{category.name}</h4>
              <span className="chip">{category.max} pts</span>
            </div>
            <p className="muted">{category.description}</p>
            <dl className="rubric-levels">
              {category.levels.map((level, index) =>
                level ? (
                  <div key={index}>
                    <dt>{levelNames[index] ?? ''}</dt>
                    <dd>{level}</dd>
                  </div>
                ) : null,
              )}
            </dl>
          </article>
        ))}
      </div>
    </div>
  )
}

function NamePicker({ builders, password, onPick, onChanged }) {
  return (
    <div id="gb-judges" className="gingerbread-block">
      <h3>Who are you?</h3>
      <p className="gingerbread-hint">Click your name to fill in your ballots.</p>
      <div className="gingerbread-names">
        {builders.map((b) => (
          <button key={b.name} type="button" onClick={() => onPick(b.name)}>
            <span className="gingerbread-name">{b.name}</span>
            <span className="gingerbread-hint">
              {b.houses_judged} {b.houses_judged === 1 ? 'house' : 'houses'} judged
            </span>
          </button>
        ))}
      </div>
      <ParticipantEditor builders={builders} password={password} onChanged={onChanged} />
    </div>
  )
}

const normalizeName = (name) => name.trim().replace(/\s+/g, ' ').toLowerCase()

function ParticipantEditor({ builders, password, onChanged }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  const typed = normalizeName(name)
  const existing = typed ? builders.find((b) => normalizeName(b.name) === typed) : null

  function handleSubmit(event) {
    event.preventDefault()
    if (!typed) return

    let request
    if (existing) {
      const ok = window.confirm(
        `Remove ${existing.name} from the contest? Their ballots, and any ballots for their house, will be cleared too.`,
      )
      if (!ok) return
      const params = new URLSearchParams({ name: existing.name })
      request = api(`/gingerbread/participants?${params}`, password, { method: 'DELETE' }).then(
        (res) => {
          const cleared = res.ballots_cleared
          return `Removed ${res.name}${cleared ? ` and cleared ${cleared} ${cleared === 1 ? 'ballot' : 'ballots'}` : ''}.`
        },
      )
    } else {
      request = api('/gingerbread/participants', password, {
        method: 'POST',
        body: JSON.stringify({ name }),
      }).then((res) => `Added ${res.name}.`)
    }

    setBusy(true)
    setMessage(null)
    request
      .then((text) => {
        setMessage({ ok: true, text })
        setName('')
        return onChanged()
      })
      .catch((err) => setMessage({ ok: false, text: err.message }))
      .finally(() => setBusy(false))
  }

  return (
    <form onSubmit={handleSubmit} className="contact-form participant-editor">
      <label>
        Add or remove a participant
        <div className="inline-row">
          <input
            type="text"
            maxLength={40}
            placeholder="Full name"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setMessage(null)
            }}
          />
          <button
            type="submit"
            className={existing ? 'btn btn-danger' : 'btn'}
            disabled={busy || !typed}
          >
            {busy ? 'Saving...' : existing ? `Remove ${existing.name}` : 'Add participant'}
          </button>
        </div>
      </label>
      <p className="gingerbread-hint">
        Type a new name to add someone. Typing a current participant's name removes them.
      </p>
      {message && <p className={message.ok ? 'success' : 'error'}>{message.text}</p>}
    </form>
  )
}

function formatScore(value) {
  if (value === null || value === undefined) return '—'
  return Number.isInteger(value) ? value : value.toFixed(1)
}

function Leaderboard({ contest }) {
  const ranked = [...contest.builders].sort(
    (a, b) => (a.place ?? Infinity) - (b.place ?? Infinity) || a.name.localeCompare(b.name),
  )

  return (
    <div id="gb-leaderboard" className="gingerbread-block">
      <h3>Leaderboard</h3>
      <p className="gingerbread-hint">
        Ballots in: {contest.ballots_counted} of {contest.ballots_expected}. Each house needs{' '}
        {contest.judges_per_house} ballots before it gets a score.
      </p>
      <table className="gingerbread-table">
        <thead>
          <tr>
            <th>Place</th>
            <th>Builder</th>
            <th>House</th>
            <th>Ballots</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {ranked.map((b) => (
            <tr key={b.name}>
              <td>{b.place ?? '—'}</td>
              <td>{b.name}</td>
              <td>{b.house_name || '—'}</td>
              <td>{b.ballots_received}</td>
              <td>{formatScore(b.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const blankScores = (count) => Array(count).fill('')

function JudgePanel({ password, contest, judge, onBack, onSaved }) {
  const { categories } = contest
  const [ballots, setBallots] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [house, setHouse] = useState('')
  const [scores, setScores] = useState(() => blankScores(categories.length))
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    api(`/gingerbread/ballots?judge=${encodeURIComponent(judge)}`, password)
      .then(setBallots)
      .catch((err) => setLoadError(err.message))
  }, [judge, password])

  const houses = contest.builders.filter((b) => b.name !== judge)
  const ballotFor = (name) => ballots?.find((b) => b.house === name)

  function pickHouse(name) {
    setHouse(name)
    setMessage(null)
    const existing = ballotFor(name)
    setScores(
      existing
        ? existing.scores.map((s) => (s === null ? '' : String(s)))
        : blankScores(categories.length),
    )
  }

  function setScore(index, value) {
    setScores((prev) => prev.map((s, i) => (i === index ? value : s)))
    setMessage(null)
  }

  function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    api('/gingerbread/ballots', password, {
      method: 'PUT',
      body: JSON.stringify({
        judge,
        house,
        scores: scores.map((s) => (s === '' ? null : Number(s))),
      }),
    })
      .then((saved) => {
        setBallots((prev) => [...(prev ?? []).filter((b) => b.house !== saved.house), saved])
        setMessage({ ok: true, text: statusMessage(saved.status) })
        onSaved()
      })
      .catch((err) => setMessage({ ok: false, text: err.message }))
      .finally(() => setSaving(false))
  }

  function handleReset() {
    if (!window.confirm(`Reset your ballot for ${house}? This clears all of its scores.`)) return
    setResetting(true)
    setMessage(null)
    const params = new URLSearchParams({ judge, house })
    api(`/gingerbread/ballots?${params}`, password, { method: 'DELETE' })
      .then(() => {
        setBallots((prev) => (prev ?? []).filter((b) => b.house !== house))
        setScores(blankScores(categories.length))
        setMessage({ ok: true, text: `Ballot for ${house} reset. It no longer counts.` })
        onSaved()
      })
      .catch((err) => setMessage({ ok: false, text: err.message }))
      .finally(() => setResetting(false))
  }

  const busy = saving || resetting
  const filled = scores.filter((s) => s !== '')
  const runningTotal = filled.reduce((sum, s) => sum + Number(s), 0)
  const selected = contest.builders.find((b) => b.name === house)

  return (
    <div className="gingerbread-block">
      <h3>{judge}'s ballots</h3>
      <p className="gingerbread-hint">
        Not {judge}?{' '}
        <button type="button" className="link-button" onClick={onBack}>
          Pick a different name
        </button>
      </p>

      {loadError && <p className="error">{loadError}</p>}
      {!ballots && !loadError && <p>Loading your ballots...</p>}

      {ballots && (
        <>
          <p className="gingerbread-hint">
            {ballots.length === 0
              ? `Pick a house to judge. Each person judges ${contest.judges_per_house}.`
              : `You've started ${ballots.length} ${ballots.length === 1 ? 'ballot' : 'ballots'}. Pick one to change it, or pick a new house.`}
          </p>

          {ballots.length > 0 && (
            <ul className="gingerbread-ballot-list">
              {ballots.map((b) => (
                <li key={b.house}>
                  <button type="button" onClick={() => pickHouse(b.house)}>
                    {b.house}: {formatScore(b.total)} pts · {b.status}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleSubmit} className="contact-form gingerbread-ballot">
            <label>
              House to judge
              <select value={house} onChange={(e) => pickHouse(e.target.value)} required>
                <option value="" disabled>
                  Choose a builder...
                </option>
                {houses.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                    {b.house_name ? `: ${b.house_name}` : ''}
                    {ballotFor(b.name) ? ' (your ballot)' : ''}
                  </option>
                ))}
              </select>
            </label>

            {selected && (
              <>
                {selected.theme && (
                  <p className="gingerbread-hint">Theme: {selected.theme}</p>
                )}
                {categories.map((category, index) => (
                  <div key={category.name} className="gingerbread-category">
                    <label>
                      {category.name} (0–{category.max})
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={category.max}
                        step={1}
                        value={scores[index]}
                        onChange={(e) => setScore(index, e.target.value)}
                      />
                    </label>
                    <details>
                      <summary>{category.description}</summary>
                      <ul>
                        {category.levels.filter(Boolean).map((level) => (
                          <li key={level}>{level}</li>
                        ))}
                      </ul>
                    </details>
                  </div>
                ))}

                <p className="gingerbread-total">
                  Total: {runningTotal} / {categories.reduce((sum, c) => sum + c.max, 0)}
                  {filled.length < categories.length &&
                    ` (${categories.length - filled.length} left to score)`}
                </p>

                <div className="actions">
                  <button type="submit" className="btn" disabled={busy}>
                    {saving ? 'Saving...' : ballotFor(house) ? 'Update ballot' : 'Save ballot'}
                  </button>
                  {ballotFor(house) && (
                    <button type="button" className="btn btn-ghost" disabled={busy} onClick={handleReset}>
                      {resetting ? 'Resetting...' : 'Reset ballot'}
                    </button>
                  )}
                </div>
              </>
            )}

            {message && (
              <p className={message.ok ? 'success' : 'error'}>
                {message.text}
              </p>
            )}
          </form>
        </>
      )}
    </div>
  )
}

function statusMessage(status) {
  if (status === 'Counted') return 'Saved. This ballot counts.'
  if (status === 'Incomplete') return "Saved. Score all six categories so it counts (use 0 if a house earns nothing)."
  return `Saved. Status: ${status}`
}

export default GingerbreadPage
