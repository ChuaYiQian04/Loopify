import { Browse } from '../components/Browse';
import { useSession } from '../session';
export default function Favourites() {
  const { user } = useSession();
  return <Browse key={user?.id ?? 'guest'} saved />;
}
