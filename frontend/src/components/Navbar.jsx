import { NAV_LINKS } from '../siteLinks'

function isCurrent(href) {
  const path = window.location.pathname.replace(/\/+$/, '')
  return path === href || path.startsWith(`${href}/`)
}

function Navbar() {
  return (
    <header className="hd">
      <div className="wrap">
        <a className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">
            JR
          </span>
          Josh Romley
        </a>
        <nav className="nav" aria-label="Main">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} aria-current={isCurrent(link.href) ? 'page' : undefined}>
              {link.label}
            </a>
          ))}
        </nav>
        <a className="btn btn-small" href="/#contact">
          Get in touch
        </a>
      </div>
    </header>
  )
}

export default Navbar
