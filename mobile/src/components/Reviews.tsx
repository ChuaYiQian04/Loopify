import { useT } from '../i18n';
import { useReview } from '../hooks/usePurchase';
import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Star } from 'lucide-react-native';
import { stamp } from '../format';
import type { Order, Review } from '../purchase';
import { Button, Field, s, color } from './ui';

export function ReviewRow({ title, review }: { title: string; review: Review }) {
  return (
    <View style={s.fieldGroup}>
      <View style={s.between}>
        <Text style={[s.strong, s.grow]}>{title}</Text>
        <Text style={s.status}>★ {review.rating}/5</Text>
      </View>
      {!!review.comment && <Text style={s.body}>{review.comment}</Text>}
      <Text style={s.muted}>{stamp(review.createdAt)}</Text>
    </View>
  );
}

export function OrderReview({ order }: { order: Order }) {
  const t = useT();
  const [open, show] = useState(false);
  const [rating, rate] = useState(0);
  const [comment, write] = useState('');
  const { busy, error, submit: send } = useReview(order.id);
  function submit() {
    if (rating && !busy)
      send({ rating, comment: comment.trim() || null }, { onSuccess: () => show(false) });
  }
  return (
    <>
      {order.receivedReview && (
        <ReviewRow title={t('Review received')} review={order.receivedReview} />
      )}
      {order.myReview ? (
        <ReviewRow title={t('Your review')} review={order.myReview} />
      ) : order.reviewed ? (
        <Text style={s.muted}>{t('Review submitted')}</Text>
      ) : open ? (
        <View style={s.group}>
          <Text style={s.strong}>{t('Rate this transaction')}</Text>
          <View style={s.row}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                accessibilityLabel={n + (n === 1 ? t(' star') : t(' stars'))}
                accessibilityRole="button"
                accessibilityState={{ selected: n === rating }}
                style={({ pressed }) => [s.icon, pressed && s.secondary]}
                disabled={busy}
                onPress={() => rate(n)}
              >
                <Star
                  size={25}
                  color={color.green}
                  fill={n <= rating ? color.green : 'transparent'}
                />
              </Pressable>
            ))}
          </View>
          <Field
            label={t('Review (optional)')}
            multiline
            maxLength={2000}
            editable={!busy}
            value={comment}
            onChangeText={write}
          />
          <Text style={s.muted}>{t('Reviews are public. You can submit once per order.')}</Text>
          {!!error && (
            <Text style={s.error} accessibilityRole="alert">
              {t(error)}
            </Text>
          )}
          <Button label={t('Submit review')} onPress={submit} disabled={!rating || busy} />
          <Button kind="plain" label={t('Cancel')} disabled={busy} onPress={() => show(false)} />
        </View>
      ) : (
        <Button label={t('Leave review')} onPress={() => show(true)} />
      )}
    </>
  );
}
