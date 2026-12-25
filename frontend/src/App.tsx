import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Shell from "./components/Shell";
import { useAuth } from "./stores/authStore";
import { useSim } from "./stores/simulationStore";
import { Spinner } from "./components/ui";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Builder from "./pages/Builder";
import HardwareLibrary from "./pages/HardwareLibrary";
import Compatibility from "./pages/Compatibility";
import CableManagement from "./pages/CableManagement";
import TestingLab from "./pages/TestingLab";
import Troubleshooting from "./pages/Troubleshooting";
import Learning from "./pages/Learning";
import Challenges from "./pages/Challenges";
import MyBuilds from "./pages/MyBuilds";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import Admin from "./pages/Admin";

function RequireAuth({ children }: { children: JSX.Element }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center"><Spinner label="Restoring session…" /></div>;
  }
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return children;
}

function RequireAdmin({ children }: { children: JSX.Element }) {
  const { user } = useAuth();
  if (user?.role !== "admin") return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  const init = useAuth((s) => s.init);
  const user = useAuth((s) => s.user);
  const loadCatalog = useSim((s) => s.loadCatalog);

  useEffect(() => { void init(); }, [init]);
  useEffect(() => { if (user) void loadCatalog(); }, [user, loadCatalog]);

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth><Shell /></RequireAuth>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/builder" element={<Builder />} />
        <Route path="/hardware" element={<HardwareLibrary />} />
        <Route path="/compatibility" element={<Compatibility />} />
        <Route path="/cables" element={<CableManagement />} />
        <Route path="/testing" element={<TestingLab />} />
        <Route path="/troubleshooting" element={<Troubleshooting />} />
        <Route path="/learning" element={<Learning />} />
        <Route path="/challenges" element={<Challenges />} />
        <Route path="/builds" element={<MyBuilds />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/admin" element={<RequireAdmin><Admin /></RequireAdmin>} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
