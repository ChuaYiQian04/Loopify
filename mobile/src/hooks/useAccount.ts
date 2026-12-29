import { useQueryClient } from '@tanstack/react-query';
import { userService } from '../services/userService';
import { authService } from '../services/authService';
import { useSession } from '../session';
import { useServerQuery, useAction } from './useServer';

export function useAddresses() {
  return useServerQuery(['addresses'], userService.addresses);
}
export function useSaveAddress() {
  return useAction(userService.saveAddress, ['addresses'], true);
}
export function useDeleteAddress() {
  return useAction(userService.deleteAddress, ['addresses'], true);
}
export function useProfileEditor() {
  const { user, updateUser } = useSession();
  const client = useQueryClient();
  const save = useAction(userService.updateProfile, ['catalogue', 'profile']);
  async function update(form?: FormData) {
    const latest = form
      ? await save.run(form)
      : await client.fetchQuery({ queryKey: [user?.id, 'profile'], queryFn: userService.profile });
    updateUser(latest);
    return latest;
  }
  return update;
}
export function useSecurity() {
  const { signOut } = useSession();
  const methods = useServerQuery(['security'], userService.methods);
  const blocks = useServerQuery(['blocks', 'list'], userService.blocks);
  const reports = useServerQuery(['reports'], userService.reports);
  const security = useAction(authService.security);
  const change = useAction(userService.setBlock, ['blocks', 'chat', 'cart'], true);
  async function save(input: Parameters<typeof authService.security>[0]) {
    await security.run(input);
    await signOut().catch(() => {});
  }
  return {
    methods,
    blocks,
    reports,
    save,
    unblockUser: (userId: number) => change.run({ target: { userId }, block: false }),
  };
}
export function useReport() {
  return useAction(userService.report, ['reports']);
}
export function useProviders() {
  return useServerQuery(['providers'], authService.providers, { staleTime: 60000 });
}
export function useResetPassword() {
  return useAction(authService.reset);
}
