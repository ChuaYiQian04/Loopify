import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { googleClientId } from '../session'

type GoogleId = {
  initialize: (options: {
    client_id: string
    callback: (response: { credential: string }) => void
  }) => void
  renderButton: (
    node: HTMLElement,
    options: { text: string; shape: string; size: string; width: number },
  ) => void
}

let library: Promise<GoogleId> | undefined
function loadGoogle() {
  if (!library) {
    library = new Promise<GoogleId>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.onload = () => {
        const id = (window as Window & { google?: { accounts: { id: GoogleId } } }).google?.accounts.id
        if (id) resolve(id)
        else reject()
      }
      script.onerror = () => {
        library = undefined
        script.remove()
        reject()
      }
      document.head.appendChild(script)
    })
  }
  return library
}

type Props = { verification?: boolean; creating: boolean; busy: boolean; onCredential: (credential: string) => Promise<void> }
export function GoogleButton({ verification, creating, busy, onCredential }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const receive = useEffectEvent((credential: string) => {
    if (!busy) void onCredential(credential)
  })
  useEffect(() => {
    const controller = new AbortController()
    const node = host.current!
    async function render() {
      const clientId = await googleClientId(controller.signal)
      if (controller.signal.aborted) return
      if (!clientId) {
        if (verification) setFailed(true)
        return
      }
      const id = await loadGoogle()
      if (controller.signal.aborted) return
      id.initialize({
        client_id: clientId,
        callback: ({ credential }) => {
          if (!controller.signal.aborted) receive(credential)
        },
      })
      id.renderButton(node, {
        text: verification ? 'continue_with' : creating ? 'signup_with' : 'signin_with',
        shape: 'pill',
        size: 'large',
        width: Math.min(360, node.clientWidth),
      })
    }
    render().catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => {
      controller.abort()
      node.replaceChildren()
    }
  }, [creating, verification])
  return (
    <div className="google-login" inert={busy}>
      <div ref={host} />
      {failed && <small>Google sign-in is unavailable. Try again later.</small>}
      {!verification && <span>or use email</span>}
    </div>
  )
}
