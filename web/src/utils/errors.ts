import axios from 'axios'
export function describeError(e: unknown) {
  if (axios.isAxiosError(e)) {
    const response = e.response
    if (response?.status === 409)
      return 'This record changed. Reload the page to see the latest version.'
    if (response?.status === 413) return 'Choose photos smaller than 5 MB each.'
    if (response?.status === 403) return 'Your account does not have permission for this action.'
    const errors: Record<string, string> = response?.data?.errors ?? {}
    const first = Object.entries(errors)[0]
    if (first) return first[0] + ' — ' + first[1]
  }
  return 'Could not complete your request. Please try again.'
}
