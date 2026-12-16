import { Capacitor } from '@capacitor/core'

// What the app needs from the fingerprint of the phone. The real one talks to the system; the
// tests and the web use another one, so nothing else depends on the plugin.
export type Biometrics = {
  // Whether this device has a fingerprint (or another strong biometry) ready to use.
  isAvailable: () => Promise<boolean>
  // Asks the system to check it. It never throws: a cancel or a failure is just false, and the
  // PIN is always there as the way in.
  authenticate: (prompt: { reason: string; cancel: string }) => Promise<boolean>
}

// The web and the desktop have no fingerprint.
export const noBiometrics: Biometrics = {
  isAvailable: async () => false,
  authenticate: async () => false,
}

// The fingerprint of the phone. The plugin is loaded only on the phone, so it is not part of the
// code the web and the desktop download.
export function createDeviceBiometrics(): Biometrics {
  if (!Capacitor.isNativePlatform()) return noBiometrics
  return {
    async isAvailable() {
      try {
        const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth')
        const result = await BiometricAuth.checkBiometry()
        return result.strongBiometryIsAvailable
      } catch {
        return false
      }
    },
    async authenticate({ reason, cancel }) {
      try {
        const { BiometricAuth, AndroidBiometryStrength } =
          await import('@aparajita/capacitor-biometric-auth')
        await BiometricAuth.authenticate({
          reason,
          cancelTitle: cancel,
          allowDeviceCredential: false,
          androidBiometryStrength: AndroidBiometryStrength.strong,
        })
        return true
      } catch {
        return false
      }
    },
  }
}
