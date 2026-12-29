import { useCart, useCheckout } from './usePurchase';
import { useAddresses } from './useAccount';
import { useState } from 'react';
import { accountError } from '../utils/errors';
import { stale } from '../utils/errors';
import { groupCart, type Choice } from '../purchase';

export function useBasket(placed: (ids: number[]) => void) {
  const cart = useCart();
  const book = useAddresses();
  const { run: place, busy } = useCheckout();
  const [excluded, exclude] = useState<number[]>([]);
  const [choices, choose] = useState<Record<number, Choice>>({});
  const [review, show] = useState(false);
  const [error, report] = useState('');
  function reload() {
    cart.refresh();
    book.refresh();
    show(false);
  }
  const groups = groupCart(cart.data ?? [], excluded, choices, book.data ?? []);
  const selected = groups.filter((g) => g.selected.length);
  const lines = selected.flatMap((g) => g.selected);
  const ready =
    lines.length > 0 &&
    lines.length <= 50 &&
    selected.every((g) => g.ready) &&
    !cart.loading &&
    !book.loading;
  const subtotal = selected.reduce((sum, g) => sum + Math.round(g.subtotal * 100), 0) / 100;
  const shipping = selected.reduce((sum, g) => sum + Math.round(g.shipping * 100), 0) / 100;
  async function submit() {
    if (!ready || busy) return;
    const body = {
      items: lines.map(({ listingId, price, version, offerId }) => ({
        listingId,
        price,
        version,
        offerId,
      })),
      deliveries: selected.map((g) => g.delivery),
    };
    report('');
    try {
      const orders = await place(body);
      placed(orders.map((o) => o.id));
    } catch (e) {
      if (stale(e)) {
        report('Your cart or delivery details changed. Check the updated items before ordering.');
        reload();
      } else report(accountError(e));
    }
  }

  return {
    cart,
    book,
    busy,
    exclude,
    choices,
    choose,
    review,
    show,
    error,
    report,
    reload,
    groups,
    selected,
    lines,
    ready,
    subtotal,
    shipping,
    submit,
  };
}
