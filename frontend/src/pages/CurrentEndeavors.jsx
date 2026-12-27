import { useEffect, useState } from 'react'
import Layout, { PageHeader } from '../components/Layout'
import { LINKEDIN_URL } from '../siteLinks'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

function CurrentEndeavors() {
  const [resumeDoc, setResumeDoc] = useState(null)
  const [documentError, setDocumentError] = useState(null)

  useEffect(() => {
    fetch(`${API_URL}/documents`)
      .then((res) => res.json())
      .then((docs) => setResumeDoc(docs[0] ?? null))
      .catch((err) => setDocumentError(err.message))
  }, [])

  const resumeDownload = resumeDoc && `${API_URL}/documents/${resumeDoc.id}/file?download=true`

  return (
    <Layout title="Current Endeavors">
      <PageHeader kicker="Now" title="Current Endeavors">
        What I'm working on day to day, plus my resume and where to find me.
      </PageHeader>

      <section className="sec">
        <div className="wrap two">
          <article className="card role">
            <div className="meta">
              <span className="chip chip-live">Current role</span>
              <span>March 2024 – present</span>
            </div>
            <h3>Data Security Consultant</h3>
            <p className="role-org">Axis Technology, LLC</p>
            <ul className="facts">
              <li>
                Architected and led a Salesforce subsetting and migration platform that cut
                developer environment provisioning from about a week to about a day.
              </li>
              <li>
                Built automated data masking and snapshotting pipelines that keep sensitive
                data compliant for enterprise clients, cutting manual work from days to under
                an hour.
              </li>
              <li>
                Java 21 and Spring Boot, PostgreSQL, a JavaScript frontend, Docker and Podman,
                with cloud integrations across Azure and AWS.
              </li>
            </ul>
          </article>

          <aside className="stack">
            <div className="card">
              <h3>Resume</h3>
              <p className="muted">My full work history, education, and skills on one page.</p>
              <div className="actions">
                {resumeDownload && (
                  <a className="btn" href={resumeDownload} download>
                    Download PDF
                  </a>
                )}
                <a className="btn btn-ghost" href="#resume">
                  View below ↓
                </a>
              </div>
            </div>
            <div className="card">
              <h3>LinkedIn</h3>
              <p className="muted">The best place to connect professionally.</p>
              <div className="actions">
                <a className="btn" href={LINKEDIN_URL} target="_blank" rel="noreferrer">
                  Connect on LinkedIn ↗
                </a>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <section id="resume" className="sec">
        <div className="wrap">
          <div className="sechd">
            <h2>Resume</h2>
            {resumeDownload && (
              <a href={resumeDownload} download>
                Download PDF →
              </a>
            )}
          </div>
          {documentError && <p className="error">Error: {documentError}</p>}
          {resumeDoc && (
            <div className="frame">
              <iframe title={resumeDoc.filename} src={`${API_URL}/documents/${resumeDoc.id}/file#zoom=75`} />
            </div>
          )}
        </div>
      </section>
    </Layout>
  )
}

export default CurrentEndeavors
