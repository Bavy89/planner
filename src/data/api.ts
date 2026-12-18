import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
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
import { httpsCallable } from "firebase/functions";
import { auth, db, functions } from "../firebase";
import type { Appointment, AppointmentType, Customer, EmailLog, Role, UserProfile } from "./types";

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
    assignedTo: x.assignedTo ?? null,
    assignedName: x.assignedName ?? "",
    notes: x.notes ?? "",
    createdBy: x.createdBy ?? "",
    lastEmailSentAt: toDate(x.lastEmailSentAt),
  };
}

function mapUser(d: QueryDocumentSnapshot<DocumentData>): UserProfile {
  const x = d.data();
  return { id: d.id, name: x.name ?? "", email: x.email ?? "", role: x.role ?? "user", active: x.active !== false };
}

function mapEmail(d: QueryDocumentSnapshot<DocumentData>): EmailLog {
  const x = d.data();
  return {
    id: d.id,
    appointmentId: x.appointmentId ?? "",
    customerId: x.customerId ?? "",
    customerName: x.customerName ?? "",
    to: x.to ?? "",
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

export function useAppointments(from: Date, to: Date) {
  const q = query(
    collection(db, "appointments"),
    where("start", ">=", Timestamp.fromDate(from)),
    where("start", "<", Timestamp.fromDate(to)),
    orderBy("start"),
  );
  return useLiveQuery(q, mapAppointment, `appts:${from.getTime()}:${to.getTime()}`);
}

export function useCustomerAppointments(customerId: string | undefined) {
  const q = customerId
    ? query(collection(db, "appointments"), where("customerId", "==", customerId), orderBy("start", "desc"), limit(100))
    : null;
  return useLiveQuery(q, mapAppointment, `cust-appts:${customerId}`);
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

export async function deleteCustomer(id: string) {
  await deleteDoc(doc(db, "customers", id));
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

export async function deleteAppointment(id: string) {
  await deleteDoc(doc(db, "appointments", id));
}

// ---------- Cloud Functions ----------

export async function sendAppointmentEmail(appointmentId: string, message: string) {
  const fn = httpsCallable<{ appointmentId: string; message: string }, { id: string; to: string }>(
    functions,
    "sendAppointmentEmail",
  );
  return (await fn({ appointmentId, message })).data;
}

export async function createUser(input: { name: string; email: string; password: string; role: Role }) {
  const fn = httpsCallable<typeof input, { uid: string }>(functions, "createUser");
  return (await fn(input)).data;
}

export async function updateUser(input: { uid: string; role?: Role; active?: boolean }) {
  const fn = httpsCallable<typeof input, { ok: boolean }>(functions, "updateUser");
  return (await fn(input)).data;
}

/** Gjør Firebase-feil om til en kort norsk melding. */
export function errorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? "";
  const msg = ((e as { message?: string })?.message ?? "").replace(/\s*\[\d+\]$/, "");
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-email":
      return "Feil e-post eller passord.";
    case "auth/too-many-requests":
      return "For mange forsøk. Vent litt og prøv igjen.";
    case "auth/user-disabled":
      return "Brukeren er deaktivert.";
    case "auth/network-request-failed":
    case "unavailable":
      return "Ingen kontakt med serveren. Sjekk nettverket.";
    case "permission-denied":
    case "functions/permission-denied":
      return msg && code.startsWith("functions/") ? msg : "Du har ikke tilgang til dette.";
  }
  if (code.startsWith("functions/") && msg) return msg;
  return "Noe gikk galt. Prøv igjen.";
}
