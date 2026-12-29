import { useT } from '../i18n'
import { useGoogleButton, type Props } from '../hooks/useGoogleButton'
export function GoogleButton(props: Props) {
  const t = useT()
  const { busy, verification } = props
  const { host, failed } = useGoogleButton(props)
  return (
    <div className="google-login" inert={busy}>
      <div ref={host} />
      {failed && <small>{t("Google sign-in is unavailable. Try again later.")}</small>}
      {!verification && <span>{t("or use email")}</span>}
    </div>
  )
}
