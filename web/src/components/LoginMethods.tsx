import { useT } from '../i18n'
import { actions } from '../hooks/useLoginMethods'
import { type Props, useLoginMethods } from '../hooks/useLoginMethods'
import { Button } from './Button'
import { Field } from './Field'
import { GoogleButton } from './GoogleButton'
import './LoginMethods.css'

export function LoginMethods({ email, signedOut, allowDeletion = false }: Props) {
  const t = useT()
  const {
    methods,
    loadError,
    reload,
    action,
    credential,
    verify,
    error,
    busy,
    choose,
    deleting,
    needsGoogle,
    needsNew,
    save,
  } = useLoginMethods({ signedOut })
  if (!methods)
    return loadError ? (
      <p role="alert">
        {t("Could not load login methods.")} <Button onClick={reload}>{t("Retry")}</Button>
      </p>
    ) : (
      <p role="status">{t("Loading login methods...")}</p>
    )

  if (!action)
    return (
      <section className="login-methods" aria-label={t("Login methods")}>
        <div className="account-row">
          <div>
            <h3>{t("Password")}</h3>
            <p>{methods.hasPassword ? t('Enabled') : t('Not set')}</p>
          </div>
          <Button onClick={() => choose(methods.hasPassword ? 'password' : 'set-password')}>
            {methods.hasPassword ? t('Change password') : t('Set password')}
          </Button>
        </div>
        <div className="account-row">
          <div>
            <h3>Google</h3>
            <p>{methods.googleLinked ? t('Connected') : t('Not connected')}</p>
          </div>
          {methods.hasPassword && (
            <Button onClick={() => choose(methods.googleLinked ? 'disconnect' : 'connect')}>
              {methods.googleLinked ? t('Disconnect Google') : t('Connect Google')}
            </Button>
          )}
        </div>
        {!methods.hasPassword && <p>{t("Set a Loopify password before disconnecting Google.")}</p>}
        {allowDeletion && (
          <div className="account-row danger-zone">
            <div>
              <h3>{t("Danger zone")}</h3>
              <p>{t("Account deletion is permanent.")}</p>
            </div>
            <Button className="delete-account" onClick={() => choose('delete')}>
              {t("Delete account")}
            </Button>
          </div>
        )}
      </section>
    )

  return (
    <form className="login-methods" onSubmit={save}>
      {deleting ? (
        <>
          <h3>{t("Delete your Loopify account?")}</h3>
          <p>
            {t("You’ll permanently lose access to")} <strong>{email}</strong> {t("on Loopify. We’ll remove your profile details, addresses, favourites, cart and unsold listings.")}
          </p>
          <p>
            {t("Orders, messages, reviews and moderation records will remain. Finish any open orders and refunds first.")}
          </p>
          <Field label={t("Type DELETE to confirm")} name="confirmation" autoComplete="off" />
        </>
      ) : (
        <>
          <h3>{t(actions[action])}</h3>
          <p>{t("Saving signs you out on all devices.")}</p>
        </>
      )}
      {action !== 'set-password' && !(deleting && needsGoogle) && (
        <Field label={t("Current password")} name="currentPassword" autoComplete="current-password" />
      )}
      {needsNew && (
        <>
          <Field
            label={t("New password")}
            name="password"
            autoComplete="new-password"
            hint={t("Use at least 12 characters.")}
          />
          <Field label={t("Confirm password")} name="confirm" autoComplete="new-password" />
        </>
      )}
      {needsGoogle &&
        (credential ? (
          <p role="status">
            {t("Google account selected.")} {deleting ? t('Confirm deletion below.') : t('Save to verify it.')}
          </p>
        ) : (
          <div>
            <p>{t("Choose the Google account for")} {email}.</p>
            <GoogleButton
              verification
              creating={false}
              busy={busy}
              onCredential={async (value) => verify(value)}
            />
          </div>
        ))}
      {error && <p role="alert">{t(error)}</p>}
      <div className="form-actions">
        <Button disabled={busy} onClick={() => choose()}>
          {t("Cancel")}
        </Button>
        <Button
          variant="primary"
          className={deleting ? 'delete-account' : ''}
          type="submit"
          disabled={busy || (needsGoogle && !credential)}
        >
          {busy ? (deleting ? t('Deleting…') : t('Saving...')) : actions[action]}
        </Button>
      </div>
    </form>
  )
}
