import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { HttpError } from "./errors.js";

/**
 * Firebase Admin for Vercel-funksjonene.
 * I produksjon: sett FIREBASE_SERVICE_ACCOUNT til hele JSON-nøkkelen for en tjenestekonto.
 * Lokalt mot emulatorer: sett FIRESTORE_EMULATOR_HOST og FIREBASE_AUTH_EMULATOR_HOST + FIREBASE_PROJECT_ID.
 */
function app(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (raw) {
    let sa: { project_id?: string; client_email?: string; private_key?: string };
    try {
      sa = JSON.parse(raw);
    } catch {
      throw new HttpError(500, "Oppsettfeil: FIREBASE_SERVICE_ACCOUNT i Vercel er ikke gyldig JSON. Lim inn hele innholdet i nøkkelfilen.");
    }
    if (!sa.project_id || !sa.client_email || !sa.private_key) {
      throw new HttpError(500, "Oppsettfeil: FIREBASE_SERVICE_ACCOUNT mangler project_id, client_email eller private_key.");
    }
    return initializeApp({
      credential: cert({
        projectId: sa.project_id,
        clientEmail: sa.client_email,
        privateKey: sa.private_key.replace(/\\n/g, "\n"),
      }),
      projectId: sa.project_id,
    });
  }
  if (process.env.FIRESTORE_EMULATOR_HOST) return initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });
  throw new HttpError(500, "Oppsettfeil: FIREBASE_SERVICE_ACCOUNT mangler i Vercel (Settings → Environment Variables). Deploy på nytt etterpå.");
}

export const adminAuth = () => getAuth(app());
export const db = () => getFirestore(app());
