import { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { auth, db } from "../firebase";
import type { Crop } from "../lib/images";
import type { Appointment, AppointmentType, Customer, EmailLog, Role, ThemeChoice, TrashItem, UserProfile } from "./types";

// ---------- Mapping ----------

const toDate = (v: unknown): Date | null => (v instanceof Timestamp ? v.toDate() : null);

function mapCustomer(d: QueryDocumentSnapshot<DocumentData>): Customer {
  const x = d.data();
  return {
    id: d.id,
    name: x.name ?? "",
    email: x.email ?? "",
    phone: x.phone ?? "",
    vehicle: x.vehicle ?? "",
    notes: x.notes ?? "",
    createdBy: x.createdBy ?? "",
    createdAt: x.createdAt,
    updatedAt: x.updatedAt,
  };
}

function mapAppointment(d: QueryDocumentSnapshot<DocumentData>): Appointment {
  const x = d.data();
  return {
    id: d.id,
    title: x.title ?? "",
    type: x.type ?? "annet",
    start: toDate(x.start) ?? new Date(),
    end: toDate(x.end) ?? new Date(),
    customerId: x.customerId ?? null,
    customerName: x.customerName ?? "",
    customerEmail: "",
    vehicle: "",
    assignedTo: x.assignedTo ?? null,
    assignedName: x.assignedName ?? "",
    notes: x.notes ?? "",
    createdBy: x.createdBy ?? "",
    lastEmailSentAt: toDate(x.lastEmailSentAt),
  };
}

function mapUser(d: QueryDocumentSnapshot<DocumentData>): UserProfile {
  const x = d.data();
  return {
    id: d.id,
    name: x.name ?? "",
    nickname: x.nickname ?? "",
    phone: x.phone ?? "",
    email: x.email ?? "",
    role: x.role ?? "user",
    active: x.active !== false,
    signature: x.signature ?? "",
    signatureLogo: x.signatureLogo ?? "",
    theme: x.theme ?? "light",
    photo: x.photo ?? "",
  };
}

function mapEmail(d: QueryDocumentSnapshot<DocumentData>): EmailLog {
  const x = d.data();
  return {
    id: d.id,
    appointmentId: x.appointmentId ?? "",
    customerId: x.customerId ?? "",
    customerName: x.customerName ?? "",
    to: x.to ?? "",
    cc: x.cc ?? "",
    bcc: x.bcc ?? "",
    subject: x.subject ?? "",
    sentByName: x.sentByName ?? "",
    sentAt: toDate(x.sentAt),
  };
}

// ---------- Live-spørringer ----------

interface LiveState<T> {
  data: T[];
  loading: boolean;
  error: Error | null;
}

function useLiveQuery<T>(
  q: Query<DocumentData> | null,
  map: (d: QueryDocumentSnapshot<DocumentData>) => T,
  key: string,
): LiveState<T> {
  const [state, setState] = useState<LiveState<T>>({ data: [], loading: true, error: null });
  useEffect(() => {
    if (!q) {
      setState({ data: [], loading: false, error: null });
      return;
    }
    setState((s) => ({ ...s, loading: true }));
    return onSnapshot(
      q,
      (snap) => setState({ data: snap.docs.map(map), loading: false, error: null }),
      (error) => {
        console.error(error);
        setState({ data: [], loading: false, error });
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

export function useCustomers() {
  return useLiveQuery(query(collection(db, "customers"), orderBy("name")), mapCustomer, "customers");
}

export function useUsers() {
  return useLiveQuery(query(collection(db, "users"), orderBy("name")), mapUser, "users");
}

/**
 * Fyller inn ferske opplysninger fra kunden og den ansvarlige, så alle visninger viser det samme.
 * Navnene som er lagret på avtalen brukes bare hvis kunden eller brukeren er slettet.
 */
function useWithDetails(appts: LiveState<Appointment>): LiveState<Appointment> {
  const customers = useCustomers().data;
  const users = useUsers().data;
  const data = useMemo(() => {
    const customerById = new Map(customers.map((c) => [c.id, c]));
    const userById = new Map(users.map((u) => [u.id, u]));
    return appts.data.map((a) => {
      const c = customerById.get(a.customerId ?? "");
      return {
        ...a,
        customerName: c?.name ?? a.customerName,
        customerEmail: c?.email ?? "",
        vehicle: c?.vehicle ?? "",
        assignedName: userById.get(a.assignedTo ?? "")?.name ?? a.assignedName,
      };
    });
  }, [appts.data, customers, users]);
  return { ...appts, data };
}

export function useAppointments(from: Date, to: Date) {
  const q = query(
    collection(db, "appointments"),
    where("start", ">=", Timestamp.fromDate(from)),
    where("start", "<", Timestamp.fromDate(to)),
    orderBy("start"),
  );
  return useWithDetails(useLiveQuery(q, mapAppointment, `appts:${from.getTime()}:${to.getTime()}`));
}

export function useCustomerAppointments(customerId: string | undefined) {
  const q = customerId
    ? query(collection(db, "appointments"), where("customerId", "==", customerId), orderBy("start", "desc"), limit(100))
    : null;
  return useWithDetails(useLiveQuery(q, mapAppointment, `cust-appts:${customerId}`));
}

export function useCustomerEmails(customerId: string | undefined) {
  const q = customerId
    ? query(collection(db, "emails"), where("customerId", "==", customerId), orderBy("sentAt", "desc"), limit(50))
    : null;
  return useLiveQuery(q, mapEmail, `cust-emails:${customerId}`);
}

// ---------- Kunder ----------

export interface CustomerInput {
  name: string;
  email: string;
  phone: string;
  vehicle: string;
  notes: string;
}

export async function createCustomer(input: CustomerInput): Promise<string> {
  const ref = await addDoc(collection(db, "customers"), {
    ...input,
    createdBy: auth.currentUser!.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateCustomer(id: string, input: Partial<CustomerInput>) {
  await updateDoc(doc(db, "customers", id), { ...input, updatedAt: serverTimestamp() });
}

/** Flyttes til «Slettet» i 7 dager. */
export async function deleteCustomer(id: string) {
  await callApi("trash", { action: "delete", kind: "customer", id });
}

// ---------- Avtaler ----------

export interface AppointmentInput {
  title: string;
  type: AppointmentType;
  start: Date;
  end: Date;
  customerId: string | null;
  customerName: string;
  assignedTo: string | null;
  assignedName: string;
  notes: string;
}

function apptPayload(input: AppointmentInput) {
  return {
    ...input,
    start: Timestamp.fromDate(input.start),
    end: Timestamp.fromDate(input.end),
    updatedAt: serverTimestamp(),
  };
}

export async function createAppointment(input: AppointmentInput): Promise<string> {
  const ref = await addDoc(collection(db, "appointments"), {
    ...apptPayload(input),
    createdBy: auth.currentUser!.uid,
    createdAt: serverTimestamp(),
    lastEmailSentAt: null,
  });
  return ref.id;
}

export async function updateAppointment(id: string, input: AppointmentInput) {
  await updateDoc(doc(db, "appointments", id), apptPayload(input));
}

/** Flyttes til «Slettet» i 7 dager. */
export async function deleteAppointment(id: string) {
  await callApi("trash", { action: "delete", kind: "appointment", id });
}

// ---------- Serverfunksjoner (Vercel /api) ----------

class ApiError extends Error {
  code = "api";
}

async function callApi<T>(path: string, body: unknown): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new ApiError("Du må være logget inn.");
  return post<T>(path, body, await user.getIdToken());
}

async function post<T>(path: string, body: unknown, token?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Ingen kontakt med serveren. Sjekk nettverket.");
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(data.error || `Serverfeil (${res.status}). Se loggen i Vercel.`);
  return data as T;
}

/** Mappen «Slettet». */
export function listTrash() {
  return callApi<{ items: TrashItem[] }>("trash", { action: "list" });
}

export function restoreFromTrash(kind: TrashItem["kind"], id: string) {
  return callApi<{ ok: boolean }>("trash", { action: "restore", kind, id });
}

/** Sender lenke for nytt passord. Brukes før innlogging. */
export function requestPasswordReset(email: string) {
  return post<{ ok: boolean }>("request-password-reset", { email });
}

export interface AppointmentEmailInput {
  appointmentId: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  message: string;
}

export function sendAppointmentEmail(input: AppointmentEmailInput) {
  return callApi<{ id: string; to: string[]; cc: string[]; bcc: string[] }>("send-appointment-email", input);
}

export interface MyProfileInput {
  name: string;
  nickname: string;
  phone: string;
  signature: string;
}

/** Lagrer innlogget brukers egne profilfelt (navn, kallenavn, telefon, signatur – jf. firestore.rules). */
export async function updateMyProfile(input: MyProfileInput) {
  await updateDoc(doc(db, "users", auth.currentUser!.uid), { ...input });
}

/** Lagrer logoen i signaturen (PNG data-URL), eller fjerner den med tom streng. */
export function saveSignatureLogo(image: string) {
  return callApi<{ ok: boolean }>("save-signature-logo", { image });
}

/** Lagrer profilbildet: ferdig utsnitt, originalen og hvor utsnittet er (JPEG data-URL-er). */
export function saveProfilePhoto(input: { image: string; source: string; crop: Crop }) {
  return callApi<{ ok: boolean }>("save-profile-photo", input);
}

export function removeProfilePhoto() {
  return callApi<{ ok: boolean }>("save-profile-photo", { image: "" });
}

/** Originalen bak eget profilbilde. source er null for bilder lagret før utsnitt kunne justeres. */
export function getProfilePhoto() {
  return callApi<{ source: string | null; crop: Crop | null }>("get-profile-photo", {});
}

/** Lagrer temavalget på innlogget bruker. */
export function saveTheme(theme: ThemeChoice) {
  return callApi<{ ok: boolean }>("save-theme", { theme });
}

export function createUser(input: { name: string; email: string; password: string; role: Role }) {
  return callApi<{ uid: string }>("create-user", input);
}

export function updateUser(input: { uid: string; role?: Role; active?: boolean }) {
  return callApi<{ ok: boolean }>("update-user", input);
}

export function deleteUser(uid: string) {
  return callApi<{ ok: boolean }>("delete-user", { uid });
}

/** Gjør Firebase-feil om til en kort norsk melding. */
export function errorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? "";
  const msg = (e as { message?: string })?.message ?? "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-email":
      return "Feil e-post eller passord.";
    case "auth/too-many-requests":
      return "For mange forsøk. Vent litt og prøv igjen.";
    case "auth/expired-action-code":
    case "auth/invalid-action-code":
    case "auth/missing-code":
    case "auth/argument-error":
      return "Lenken er brukt eller utløpt. Be om en ny på innloggingssiden.";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "Passordet er for svakt. Velg et annet.";
    case "auth/user-disabled":
      return "Brukeren er deaktivert.";
    case "auth/network-request-failed":
    case "unavailable":
      return "Ingen kontakt med serveren. Sjekk nettverket.";
    case "permission-denied":
      return "Du har ikke tilgang til dette.";
    case "api":
      return msg;
  }
  return "Noe gikk galt. Prøv igjen.";
}
