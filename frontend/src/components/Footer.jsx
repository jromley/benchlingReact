const LINKEDIN_URL = 'https://www.linkedin.com/in/josh-romley-061a435a/'

function Footer() {
  return (
    <footer className="ft">
      <div className="wrap">
        <div>
          <a className="brand" href="/#top">
            <span className="brand-mark" aria-hidden="true">
              JR
            </span>
            Josh Romley
          </a>
          <p className="ft-tag">From cloud infrastructure to apps people actually use.</p>
          <p className="ft-copy">© {new Date().getFullYear()} Josh Romley</p>
        </div>
        <div>
          <h4>Site</h4>
          <ul>
            <li><a href="/#about">About</a></li>
            <li><a href="/#resume">Resume</a></li>
            <li><a href="/#ai-integration">AI integration</a></li>
          </ul>
        </div>
        <div>
          <h4>Say hi</h4>
          <ul>
            <li><a href={LINKEDIN_URL} target="_blank" rel="noreferrer">LinkedIn</a></li>
            <li><a href="/#contact">Contact form</a></li>
          </ul>
        </div>
      </div>
    </footer>
  )
}

export default Footer
