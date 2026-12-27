import { Text } from 'react-native';
import { Page, s } from '../components/ui';
export default function Policies() {
  return (
    <Page back title="Terms and privacy">
      <Text style={s.sectionLabel}>Loopify development preview</Text>
      <Text accessibilityRole="header" style={s.heading}>
        Using the marketplace
      </Text>
      <Text style={[s.body, s.ruleRow]}>
        Describe items accurately. Only list items you own and can legally sell. Report scams,
        harassment and prohibited items from the listing or member profile.
      </Text>
      <Text accessibilityRole="header" style={s.heading}>
        Orders and payments
      </Text>
      <Text style={[s.body, s.ruleRow]}>
        Payments and refunds are simulated. Never send bank details or passwords in chat. An
        accepted offer lasts 24 hours. Checkout reserves items for 15 minutes.
      </Text>
      <Text accessibilityRole="header" style={s.heading}>
        What others can see
      </Text>
      <Text style={[s.body, s.ruleRow]}>
        Your display name, photo, bio, seller activity and published reviews can appear publicly.
        Sellers receive delivery information to fulfil paid orders. Moderators can review reported
        activity.
      </Text>
      <Text accessibilityRole="header" style={s.heading}>
        Your data
      </Text>
      <Text style={[s.body, s.ruleRow]}>
        Manage your profile and addresses in Account. Account settings lets you review blocks and
        reports or delete your account. Orders, conversations, reviews and moderation records may
        remain after deletion.
      </Text>
    </Page>
  );
}
