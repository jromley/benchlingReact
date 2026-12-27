import { useCallback, useEffect, useState } from 'react'
import Layout from './Layout'
import {
  GINGERBREAD_PASSWORD_KEY,
  GINGERBREAD_PATH,
  gingerbreadApi as api,
} from '../gingerbreadApi'

const UNLOCK_URL = '/projects#gingerbread'

function judgeFromUrl() {
  return new URLSearchParams(window.location.search).get('judge')
}

function GingerbreadPage() {
  const [password] = useState(() => sessionStorage.getItem(GINGERBREAD_PASSWORD_KEY) ?? '')
  const [contest, setContest] = useState(null)
  const [error, setError] = useState(null)
  const [judge, setJudge] = useState(judgeFromUrl)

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

  function selectJudge(name) {
    setJudge(name)
    const url = name ? `${GINGERBREAD_PATH}?judge=${encodeURIComponent(name)}` : GINGERBREAD_PATH
    window.history.replaceState(null, '', url)
    window.scrollTo(0, 0)
  }

  const judgeIsBuilder = contest?.builders.some((b) => b.name === judge)

  return (
    <Layout title="Gingerbread">
      <section className="gingerbread wrap">
        <a className="gingerbread-back" href="/projects">
          ← Personal Projects
        </a>
        <h2>
          Gingerbread House Xtreme Home Makeover<span className="dot">.</span>
        </h2>

        {!contest && !error && <p className="muted">Loading the contest...</p>}
        {error && <p className="error">{error}</p>}

        {contest && !judgeIsBuilder && (
          <>
            <NamePicker builders={contest.builders} onPick={selectJudge} />
            <Leaderboard contest={contest} />
          </>
        )}

        {contest && judgeIsBuilder && (
          <JudgePanel
            key={judge}
            password={password}
            contest={contest}
            judge={judge}
            onBack={() => selectJudge(null)}
            onSaved={loadContest}
          />
        )}
      </section>
    </Layout>
  )
}

function NamePicker({ builders, onPick }) {
  return (
    <div className="gingerbread-block">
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
    </div>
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
    <div className="gingerbread-block">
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

  const filled = scores.filter((s) => s !== '')
  const runningTotal = filled.reduce((sum, s) => sum + Number(s), 0)
  const selected = contest.builders.find((b) => b.name === house)

  return (
    <div className="gingerbread-block">
      <button type="button" className="gingerbread-back" onClick={onBack}>
        ← Not {judge}?
      </button>
      <h3>{judge}'s ballots</h3>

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

                <button type="submit" className="btn" disabled={saving}>
                  {saving ? 'Saving...' : ballotFor(house) ? 'Update ballot' : 'Save ballot'}
                </button>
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
