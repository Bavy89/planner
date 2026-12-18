import { ShieldAlert } from "lucide-react";
import { useAuth } from "../auth/AuthProvider";

export function NoAccess() {
  const { user, logout } = useAuth();
  return (
    <div className="login">
      <div className="login__card">
        <div className="row">
          <ShieldAlert size={20} strokeWidth={1.75} className="text-danger" />
          <h1 className="t-heading-md">Ingen tilgang</h1>
        </div>
        <p className="t-body muted">
          {user?.email} er ikke aktivert i systemet. Be en administrator om å gi deg tilgang.
        </p>
        <button type="button" className="btn btn--secondary" onClick={logout}>
          Logg ut
        </button>
      </div>
    </div>
  );
}
