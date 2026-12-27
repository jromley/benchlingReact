const NAV_LINKS = [
  { href: '/#about', label: 'About' },
  { href: '/#resume', label: 'Resume' },
  { href: '/#ai-integration', label: 'AI' },
  { href: '/gingerbread', label: 'Gingerbread' },
]

function Navbar() {
  return (
    <header className="hd">
      <div className="wrap">
        <a className="brand" href="/#top">
          <span className="brand-mark" aria-hidden="true">
            JR
          </span>
          Josh Romley
        </a>
        <nav className="nav" aria-label="Main">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href}>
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
