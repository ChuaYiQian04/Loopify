import { useT } from '../i18n';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { Page, Button, color, s } from '../components/ui';
import { navigation } from '../navigation';

const topics = [
  [
    'Buying guide',
    [
      [
        'How do I buy an item?',
        'Open a listing to check its condition and delivery options. Use Message seller to ask questions. Add the item to your cart and check out. You get one order per seller, each with its own simulated payment.',
      ],
      [
        'Does an offer reserve the item?',
        'An accepted price lasts 24 hours. Other buyers can still check out first. Once you place an order, the item is reserved for 15 minutes while you pay.',
      ],
      [
        'When should I confirm receipt?',
        'Check the item first. Open My orders after delivery or collection to confirm receipt and leave a review.',
      ],
    ],
  ],
  [
    'Selling guide',
    [
      [
        'How do I list something?',
        'Go to Account, then My listings. Create one listing per item. Include clear photos, measurements, any signs of wear and your price in RM. Choose courier delivery, self-pickup or both.',
      ],
      [
        'What happens after a sale?',
        'Check the sale in My orders before handing over the item. For courier orders, enter tracking details when you ship. For pickup, arrange a public meeting place in Messages and mark the item ready.',
      ],
    ],
  ],
  [
    'Shipping and pickup',
    [
      [
        'How are delivery fees calculated?',
        'Self-pickup is free. For courier delivery, you pay the highest courier fee once per seller. Check the breakdown at checkout.',
      ],
      [
        'Where can I find tracking details?',
        'Open My orders and find the purchase. Tracking details appear once the seller marks the order as shipped.',
      ],
    ],
  ],
  [
    'Cancellations and refunds',
    [
      [
        'Can I cancel an unpaid order?',
        'Open the unpaid purchase in My orders and confirm cancellation. Unpaid reservations also expire automatically.',
      ],
      [
        'Can I get a refund?',
        'Before fulfilment, check the payment details for a refund option. Refunds are simulated. For issues after delivery, contact the seller in Messages. Reporting an item does not start a refund.',
      ],
    ],
  ],
  [
    'Community guidelines',
    [
      [
        'How can I report a problem?',
        'Open a listing or seller profile to report it. Track reports in Account settings. To stop unwanted messages, block the member from their seller profile or the conversation.',
      ],
      [
        'How can I trade safely?',
        'Describe defects honestly, keep conversations on Loopify and respect other members. Never share passwords or bank details. Loopify is a portfolio project and all payments are simulated.',
      ],
    ],
  ],
  [
    'Account and privacy',
    [
      [
        'How do I reset my password?',
        'Select Forgot password on the login screen. Use the link in your email within 15 minutes. On mobile, choose Use reset link and paste the complete link.',
      ],
      [
        'How do I delete my account?',
        'Finish open orders and refunds first. Open Account settings and choose Delete account. Type DELETE and verify your password or Google account. You permanently lose access. Orders, messages, reviews and moderation records remain.',
      ],
    ],
  ],
] as const;

export default function Help() {
  const t = useT();
  const [open, select] = useState('');
  return (
    <Page back title={t('Help Centre')}>
      {topics.map(([title, questions]) => (
        <View key={title} style={s.group}>
          <Text accessibilityRole="header" style={s.heading}>
            {t(title)}
          </Text>
          {questions.map(([question, answer]) => {
            const expanded = open === question;
            const Arrow = expanded ? ChevronUp : ChevronDown;
            return (
              <View key={question} style={s.ruleRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(question)}
                  accessibilityState={{ expanded }}
                  style={({ pressed }) => [s.row, pressed && s.pressed]}
                  onPress={() => select(expanded ? '' : question)}
                >
                  <Text style={[s.strong, s.grow]}>{t(question)}</Text>
                  <View style={s.icon}>
                    <Arrow size={18} color={color.green} />
                  </View>
                </Pressable>
                {expanded && <Text style={s.body}>{t(answer)}</Text>}
              </View>
            );
          })}
        </View>
      ))}
      <Button
        kind="secondary"
        label={t('Terms and privacy')}
        onPress={() => navigation.navigate('Policies')}
      />
    </Page>
  );
}
