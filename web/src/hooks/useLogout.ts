import { logout } from '../api/client'
import { useAction } from './useServer'
export function useLogout(onSuccess: () => void) {
  const { busy, error, run } = useAction(logout)
  return {
    busy,
    error: error ? 'Could not log out. Check your connection and try again.' : '',
    signOut: async () => {
      try {
        await run()
      } catch {
        return
      }
      onSuccess()
    },
  }
}
