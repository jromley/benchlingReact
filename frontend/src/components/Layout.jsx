import { useEffect } from 'react'
import Navbar from './Navbar'
import Footer from './Footer'

function Layout({ title, children }) {
  useEffect(() => {
    document.title = title ? `${title} · Romley` : 'Romley'
  }, [title])

  return (
    <div id="top">
      <Navbar />
      <main>{children}</main>
      <Footer />
    </div>
  )
}

export function PageHeader({ kicker, title, children }) {
  return (
    <header className="page-hd">
      <div className="wrap">
        {kicker && <p className="kicker">{kicker}</p>}
        <h1>
          {title}
          <span className="dot">.</span>
        </h1>
        {children && <p className="dek">{children}</p>}
      </div>
    </header>
  )
}

export default Layout
