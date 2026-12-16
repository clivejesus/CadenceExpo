import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.cadence.focus',
  appName: 'Kade',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
