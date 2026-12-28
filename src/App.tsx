import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthProvider";
import { Layout } from "./components/Layout";
import { CalendarPage } from "./pages/CalendarPage";
import { CustomerDetail } from "./pages/CustomerDetail";
import { CustomersPage } from "./pages/CustomersPage";
import { Dashboard } from "./pages/Dashboard";
import { Login } from "./pages/Login";
import { NewPassword } from "./pages/NewPassword";
import { NoAccess } from "./pages/NoAccess";
import { ProfilePage } from "./pages/ProfilePage";
import { TrashPage } from "./pages/TrashPage";
import { UsersPage } from "./pages/UsersPage";

function Gate() {
  const { user, profile, loading } = useAuth();
  if (loading) return <div className="center-fill">Laster</div>;
  if (!user) return <Login />;
  if (!profile || !profile.active) return <NoAccess />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="kalender" element={<CalendarPage />} />
        <Route path="kunder" element={<CustomersPage />} />
        <Route path="kunder/:id" element={<CustomerDetail />} />
        <Route path="profil" element={<ProfilePage />} />
        <Route path="brukere" element={<UsersPage />} />
        <Route path="slettet" element={<TrashPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="nytt-passord" element={<NewPassword />} />
          <Route path="*" element={<Gate />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
