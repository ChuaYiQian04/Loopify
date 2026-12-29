import { actions } from '../hooks/useLoginMethods'
import { type Props, useLoginMethods } from '../hooks/useLoginMethods'
import { Button } from './Button'
import { Field } from './Field'
import { GoogleButton } from './GoogleButton'
import './LoginMethods.css'

export function LoginMethods({ email, signedOut, allowDeletion = false }: Props) {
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
        Could not load login methods. <Button onClick={reload}>Retry</Button>
      </p>
    ) : (
      <p role="status">Loading login methods...</p>
    )

  if (!action)
    return (
      <section className="login-methods" aria-label="Login methods">
        <div className="account-row">
          <div>
            <h3>Password</h3>
            <p>{methods.hasPassword ? 'Enabled' : 'Not set'}</p>
          </div>
          <Button onClick={() => choose(methods.hasPassword ? 'password' : 'set-password')}>
            {methods.hasPassword ? 'Change password' : 'Set password'}
          </Button>
        </div>
        <div className="account-row">
          <div>
            <h3>Google</h3>
            <p>{methods.googleLinked ? 'Connected' : 'Not connected'}</p>
          </div>
          {methods.hasPassword && (
            <Button onClick={() => choose(methods.googleLinked ? 'disconnect' : 'connect')}>
              {methods.googleLinked ? 'Disconnect Google' : 'Connect Google'}
            </Button>
          )}
        </div>
        {!methods.hasPassword && <p>Set a Loopify password before disconnecting Google.</p>}
        {allowDeletion && (
          <div className="account-row danger-zone">
            <div>
              <h3>Danger zone</h3>
              <p>Account deletion is permanent.</p>
            </div>
            <Button className="delete-account" onClick={() => choose('delete')}>
              Delete account
            </Button>
          </div>
        )}
      </section>
    )

  return (
    <form className="login-methods" onSubmit={save}>
      {deleting ? (
        <>
          <h3>Delete your Loopify account?</h3>
          <p>
            You’ll permanently lose access to <strong>{email}</strong> on Loopify. We’ll remove your
            profile details, addresses, favourites, cart and unsold listings.
          </p>
          <p>
            Orders, messages, reviews and moderation records will remain. Finish any open orders and
            refunds first.
          </p>
          <Field label="Type DELETE to confirm" name="confirmation" autoComplete="off" />
        </>
      ) : (
        <>
          <h3>{actions[action]}</h3>
          <p>Saving signs you out on all devices.</p>
        </>
      )}
      {action !== 'set-password' && !(deleting && needsGoogle) && (
        <Field label="Current password" name="currentPassword" autoComplete="current-password" />
      )}
      {needsNew && (
        <>
          <Field
            label="New password"
            name="password"
            autoComplete="new-password"
            hint="Use at least 12 characters."
          />
          <Field label="Confirm password" name="confirm" autoComplete="new-password" />
        </>
      )}
      {needsGoogle &&
        (credential ? (
          <p role="status">
            Google account selected. {deleting ? 'Confirm deletion below.' : 'Save to verify it.'}
          </p>
        ) : (
          <div>
            <p>Choose the Google account for {email}.</p>
            <GoogleButton
              verification
              creating={false}
              busy={busy}
              onCredential={async (value) => verify(value)}
            />
          </div>
        ))}
      {error && <p role="alert">{error}</p>}
      <div className="form-actions">
        <Button disabled={busy} onClick={() => choose()}>
          Cancel
        </Button>
        <Button
          variant="primary"
          className={deleting ? 'delete-account' : ''}
          type="submit"
          disabled={busy || (needsGoogle && !credential)}
        >
          {busy ? (deleting ? 'Deleting…' : 'Saving...') : actions[action]}
        </Button>
      </div>
    </form>
  )
}
