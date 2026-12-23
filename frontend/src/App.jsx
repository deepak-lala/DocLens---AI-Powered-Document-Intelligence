import { AuthProvider, useAuth } from "./AuthContext";
import AuthPage from "./AuthPage";
import Dashboard from "./Dashboard";
import { DocLensLogo } from "./components/Icons";

function AppContent() {
  const { user, loading, logout } = useAuth();
  const isDevPreview =
    import.meta.env.DEV &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("preview") === "dashboard";

  if (isDevPreview) {
    return (
      <Dashboard
        previewMode
        user={{ name: "Preview User", email: "preview@doclens.local" }}
        onLogout={() => {
          window.location.href = "/";
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="boot-screen" role="status" aria-label="Loading DocLens">
        <DocLensLogo size={34} />
        <div className="loading-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return <Dashboard user={user} onLogout={logout} />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
