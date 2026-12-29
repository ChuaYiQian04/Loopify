import { adminData } from '../services/admin'
import { useData } from './useServer'
export function useAdminData<T>(path: string) {
  return useData(['admin', path], (signal) => adminData<T>(path, signal))
}
