import { useState } from 'react'
import { stacksAPI, getErrorMessage } from '../../lib/api'
import { RepoHit } from '../../types'

export default function RepoScanner() {
  const [url, setUrl] = useState('')
  const [hits, setHits] = useState<RepoHit[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const scan = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setHits(null)
    try {
      setHits(await stacksAPI.scanRepo(url))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs space-y-3">
      <h2 className="text-base font-semibold text-[#111111]">Scan a public GitHub repo</h2>
      <form onSubmit={scan} className="flex flex-wrap gap-2">
        <input
          type="url"
          required
          aria-label="Public GitHub repo URL"
          placeholder="https://github.com/owner/repo"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-gray-200 text-sm font-mono focus:outline-none focus:border-gray-400"
        />
        <button disabled={busy} className="px-5 py-2.5 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-black transition disabled:opacity-50">
          {busy ? 'Scanning…' : 'Scan repo'}
        </button>
      </form>
      {error && <p role="alert" className="text-sm text-gray-600">{error}</p>}
      {hits?.length === 0 && <p className="text-sm text-gray-600">No known matches. This does not mean your code is safe.</p>}
      <ul className="text-sm text-gray-600">
        {hits?.map((h, i) => (
          <li key={i} className="mt-2 break-all">
            <b>{h.api}</b>: {h.title}
            <br />
            {h.file}:{h.line} ({h.term})
            {h.days_left !== null &&
              (h.days_left < 0 ? ' · deadline passed' : ` · ${h.days_left} days left`)}
          </li>
        ))}
      </ul>
    </section>
  )
}
