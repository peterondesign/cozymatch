import { useEffect } from 'react'
import './contact.css'

export function ContactPage() {
  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Contact — Cozy Matcha Café'

    if (!document.querySelector('script[src="https://tally.so/widgets/embed.js"]')) {
      const script = document.createElement('script')
      script.async = true
      script.src = 'https://tally.so/widgets/embed.js'
      document.head.appendChild(script)
    }

    return () => {
      document.title = previousTitle
    }
  }, [])

  return (
    <main className="cozy-contact-page">
      <iframe
        data-tally-src="https://tally.so/r/810XRA?transparentBackground=1"
        width="100%"
        height="100%"
        frameBorder="0"
        marginHeight={0}
        marginWidth={0}
        title="Cozy Matcha Cafe"
      />
    </main>
  )
}
