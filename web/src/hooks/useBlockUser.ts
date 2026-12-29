import { blocked, type BlockTarget, setBlock } from '../services/moderation'
import { useAction, useData } from './useServer'
export function useBlockStatus(id: number) {
  return useData(['blocks', id], (signal) => blocked(id, signal))
}
export function useBlockUser(target: BlockTarget, blocked: boolean) {
  const action = useAction(setBlock, 'blocks', 'cart', 'chat')
  return {
    ...action,
    confirm: (onSuccess: () => void) => action.submit([target, !blocked], onSuccess),
  }
}
