import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.reable.app',
  appName: 'Reable',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    iosScheme: 'capacitor',
    androidScheme: 'https'
  }
};

export default config;

