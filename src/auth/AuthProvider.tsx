import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../firebase";
import type { UserProfile } from "../data/types";
import { syncTheme } from "../lib/theme";

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u);
        setAuthLoading(false);
      }),
    [],
  );

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    setProfileLoading(true);
    return onSnapshot(
      doc(db, "users", user.uid),
      (snap) => {
        const x = snap.data();
        setProfile(
          x
            ? {
                id: snap.id,
                name: x.name ?? user.email ?? "",
                nickname: x.nickname ?? "",
                phone: x.phone ?? "",
                email: x.email ?? "",
                role: x.role ?? "user",
                active: x.active !== false,
                signature: x.signature ?? "",
                signatureLogo: x.signatureLogo ?? "",
                theme: x.theme ?? "light",
                photo: x.photo ?? "",
              }
            : null,
        );
        setProfileLoading(false);
      },
      () => {
        setProfile(null);
        setProfileLoading(false);
      },
    );
  }, [user]);

  // Temaet følger brukeren, også når det endres på en annen enhet.
  const theme = profile?.theme;
  useEffect(() => {
    if (theme) syncTheme(theme);
  }, [profile?.id, theme]);

  const value: AuthState = {
    user,
    profile,
    loading: authLoading || profileLoading,
    logout: () => signOut(auth),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth må brukes inne i AuthProvider");
  return ctx;
}
