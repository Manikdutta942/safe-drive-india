// Capacitor configuration for packaging Safe Drive India as a native Android APK
const capacitorConfig = {
  appId: 'com.safedriveindia.app',
  appName: 'Safe Drive India',
  webDir: 'dist',
  bundledWebRuntime: false,
  android: {
    allowMixedContent: false,
    backgroundColor: '#0B0F17',
    webContentsDebuggingEnabled: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default capacitorConfig;
