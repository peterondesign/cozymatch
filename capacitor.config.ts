import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.cozymatcha.cafe',
  appName: 'Cozy Matcha Café',
  webDir: 'dist',
  ios: {
    contentInset: 'always',
    allowsLinkPreview: false,
    scrollEnabled: false,
    backgroundColor: '#f3d19c',
  },
  server: {
    iosScheme: 'capacitor',
  },
}

export default config
