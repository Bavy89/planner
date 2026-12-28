import type { Timestamp } from "firebase/firestore";

export type Role = "admin" | "user";

export type ThemeChoice = "light" | "dark" | "auto";

export interface UserProfile {
  id: string;
  name: string;
  nickname: string;
  phone: string;
  email: string;
  role: Role;
  active: boolean;
  signature: string;
  /** Logo i signaturen som PNG data-URL, eller tom. */
  signatureLogo: string;
  theme: ThemeChoice;
  /** Profilbilde som JPEG data-URL, eller tom. */
  photo: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  vehicle: string;
  notes: string;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type AppointmentType = "mote" | "service" | "utlan" | "provekjoring" | "notat" | "annet";

export const APPOINTMENT_TYPES: { value: AppointmentType; label: string }[] = [
  { value: "mote", label: "Møte" },
  { value: "service", label: "Service" },
  { value: "utlan", label: "Utlån" },
  { value: "provekjoring", label: "Prøvekjøring" },
  { value: "notat", label: "Notat" },
  { value: "annet", label: "Annet" },
];

export function typeLabel(t: AppointmentType): string {
  return APPOINTMENT_TYPES.find((x) => x.value === t)?.label ?? t;
}

export interface Appointment {
  id: string;
  title: string;
  type: AppointmentType;
  start: Date;
  end: Date;
  customerId: string | null;
  customerName: string;
  /** Hentes alltid fra kunden, lagres ikke på avtalen. */
  customerEmail: string;
  vehicle: string;
  assignedTo: string | null;
  assignedName: string;
  notes: string;
  createdBy: string;
  lastEmailSentAt: Date | null;
}

export interface EmailLog {
  id: string;
  appointmentId: string;
  customerId: string;
  customerName: string;
  /** Kommaseparerte adresser. */
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  sentByName: string;
  sentAt: Date | null;
}

/** En kunde eller avtale i mappen «Slettet». */
export interface TrashItem {
  kind: "customer" | "appointment";
  id: string;
  title: string;
  vehicle: string;
  customerName: string;
  /** Tidspunkter i millisekunder. */
  start: number | null;
  expiresAt: number;
  deletedByName: string;
}
