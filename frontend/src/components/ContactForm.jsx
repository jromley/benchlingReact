import { useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

function ContactForm() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('') // honeypot, hidden from humans
  const [status, setStatus] = useState('idle') // idle | sending | sent | error
  const [errorText, setErrorText] = useState(null)

  function handleSubmit(event) {
    event.preventDefault()
    setStatus('sending')
    setErrorText(null)

    fetch(`${API_URL}/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, message, website }),
    })
      .then((res) => {
        if (res.status === 429) throw new Error("You've sent a few messages already. Please try again later.")
        if (!res.ok) throw new Error(`Request failed: ${res.status}`)
        return res.json()
      })
      .then(() => {
        setStatus('sent')
        setEmail('')
        setMessage('')
      })
      .catch((err) => {
        setStatus('error')
        setErrorText(err.message)
      })
  }

  if (status === 'sent') {
    return <p>Thanks for reaching out! I'll get back to you soon.</p>
  }

  return (
    <form onSubmit={handleSubmit} className="contact-form">
      <label>
        Your email
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        Message
        <textarea
          required
          rows={4}
          maxLength={5000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ position: 'absolute', left: '-9999px' }}
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
      />
      <button type="submit" className="btn" disabled={status === 'sending'}>
        {status === 'sending' ? 'Sending...' : 'Send'}
      </button>
      {status === 'error' && <p className="error">Error: {errorText}</p>}
    </form>
  )
}

export default ContactForm
