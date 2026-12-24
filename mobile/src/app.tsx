import { APP_NAME } from '@shared/app-info'
import { StatusBar } from 'expo-status-bar'
import { StyleSheet, Text, View } from 'react-native'

export function App() {
  return (
    <View style={styles.page}>
      <Text accessibilityRole="header">{APP_NAME}</Text>
      <StatusBar style="auto" />
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' },
})
