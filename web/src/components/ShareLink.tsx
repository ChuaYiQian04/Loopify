import { useState } from 'react'
import { Copy, Share2, Check } from 'lucide-react'
import { Button } from './Button'

export function ShareLink({ path, title }: { path: string; title: string }) {
  const url = new URL(path, window.location.origin).href
  const [state, set] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      set('copied')
    } catch {
      set('manual')
    }
  }
  async function share() {
    try {
      await navigator.share({ title, url })
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) set('manual')
    }
  }
  return (
    <div className="share-link">
      {typeof navigator.share === 'function' && (
        <Button onClick={share}>
          <Share2 />
          Share
        </Button>
      )}
      <Button onClick={copy}>
        {state === 'copied' ? <Check /> : <Copy />}
        <span aria-live="polite">{state === 'copied' ? 'Link copied' : 'Copy link'}</span>
      </Button>
      {state === 'manual' && (
        <input readOnly aria-label="Link to copy" value={url} onFocus={(e) => e.target.select()} />
      )}
    </div>
  )
}
