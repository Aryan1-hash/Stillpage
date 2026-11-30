import { getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'

const appOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim(),
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim(),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim(),
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
}
export const hasFirebase = Boolean(appOptions.apiKey && appOptions.appId && appOptions.projectId)
const appCheckSiteKey = import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY?.trim()
const useDebugProvider = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG === 'true'
let protectedApp: FirebaseApp | undefined

export function getLocalInferenceApp(): FirebaseApp {
  if (!hasFirebase) throw new Error('Firebase is not configured.')
  return getApps().find(app => app.name === 'stillpage-private')
    ?? initializeApp(appOptions, 'stillpage-private')
}

export function getCloudApp(): FirebaseApp {
  if (!hasFirebase) throw new Error('Firebase is not configured.')
  if (protectedApp) return protectedApp
  const app = getApps().find(candidate => candidate.name === 'stillpage-cloud')
    ?? initializeApp(appOptions, 'stillpage-cloud')
  if (useDebugProvider) {
    Object.assign(globalThis, { FIREBASE_APPCHECK_DEBUG_TOKEN: true })
  }
  if (appCheckSiteKey || useDebugProvider) {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey || 'local-debug'),
      isTokenAutoRefreshEnabled: false,
    })
  }
  protectedApp = app
  return app
}
