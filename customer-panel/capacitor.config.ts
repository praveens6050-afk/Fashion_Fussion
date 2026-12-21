import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'in.fashionfussion.app',
  appName: 'Fashion Fussion',
  webDir: 'dist',
  server: {
    url: 'https://www.fashionfussion.in',
    cleartext: false,
    allowNavigation: ['www.fashionfussion.in', 'fashionfussion.in']
  },
  android: {
    allowMixedContent: false
  }
};

export default config;
