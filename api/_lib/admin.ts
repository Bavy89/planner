import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

/**
 * Firebase Admin for Vercel-funksjonene.
 * I produksjon: sett FIREBASE_SERVICE_ACCOUNT til hele JSON-nøkkelen for en tjenestekonto.
 * Lokalt mot emulatorer: sett FIRESTORE_EMULATOR_HOST og FIREBASE_AUTH_EMULATOR_HOST + FIREBASE_PROJECT_ID.
 */
function app(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (raw) {
    const sa = JSON.parse(raw);
    return initializeApp({ credential: cert(sa), projectId: sa.project_id });
  }
  return initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });
}

export const adminAuth = () => getAuth(app());
export const db = () => getFirestore(app());
