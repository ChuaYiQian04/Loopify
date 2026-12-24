import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { displayName } from './app.json';

export default function App() {
  return (
    <View style={styles.screen}>
      <StatusBar barStyle="dark-content" />
      <Text style={styles.title}>{displayName}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAFBFA' },
  title: { fontFamily: 'Inter-SemiBold', fontSize: 26, color: '#285943' },
});
