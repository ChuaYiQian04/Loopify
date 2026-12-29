import { userService, type BlockTarget } from '../services/userService';
import { useAction, useServerQuery } from './useServer';

export function useBlockStatus(id: number) {
  return useServerQuery(['blocks', id], () => userService.blocked(id));
}
export function useBlockUser(target: BlockTarget, blocked: boolean) {
  const action = useAction(userService.setBlock, ['blocks', 'chat', 'cart'], true);
  return {
    busy: action.busy,
    error: action.error,
    reset: action.reset,
    confirm: (onSuccess: () => void) => action.submit({ target, block: !blocked }, { onSuccess }),
  };
}
