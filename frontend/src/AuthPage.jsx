import { useState } from "react";
import { register, login } from "./apiClient";
import { useAuth } from "./AuthContext";
import {
  DocLensLogo,
  FileTextIcon,
  LayersIcon,
  ShieldCheckIcon,
  EyeIcon,
  EyeOffIcon,
  AlertCircleIcon,
} from "./components/Icons";
import "./Auth.css";

export default function AuthPage() {
  const { loginSuccess } = useAuth();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();

    if (mode === "register" && !trimmedName) {
      setError("Please enter your name.");
      return;
    }
    if (!normalizedEmail) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      const result =
        mode === "login"
          ? await login(normalizedEmail, password)
          : await register(trimmedName, normalizedEmail, password);
      loginSuccess(result.token, result.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-brand-panel" aria-label="About DocLens">
        <DocLensLogo size={32} subtitle />

        <div className="auth-brand-content">
          <div className="auth-kicker">Document Q&amp;A Workspace</div>
          <h2 className="auth-headline">
            Your Documents.
            <br />
            Your Knowledge.
            <br />
            One Conversation.
          </h2>
          <p className="auth-description">
            Upload your PDF, TXT, or Markdown files and ask direct questions.
            DocLens retrieves the most relevant passages and delivers clear,
            grounded answers with source references.
          </p>

          <div className="auth-features">
            <div className="auth-feature">
              <div className="auth-feature-icon">
                <FileTextIcon size={17} />
              </div>
              <div>
                <h3>Grounded in your files</h3>
                <p>
                  Answers are pulled directly from your selected PDF, TXT, or
                  Markdown document with referenced excerpts.
                </p>
              </div>
            </div>

            <div className="auth-feature">
              <div className="auth-feature-icon">
                <LayersIcon size={17} />
              </div>
              <div>
                <h3>Per-document chat history</h3>
                <p>
                  Switch cleanly between uploaded documents while keeping every
                  past question and answer organized.
                </p>
              </div>
            </div>

            <div className="auth-feature">
              <div className="auth-feature-icon">
                <ShieldCheckIcon size={17} />
              </div>
              <div>
                <h3>Private user workspace</h3>
                <p>
                  Your uploaded documents and conversation history stay scoped
                  exclusively to your account.
                </p>
              </div>
            </div>
          </div>
        </div>

        <footer className="auth-panel-footer">
          <div>© Deepak Kumar Gupta. All rights reserved.</div>
          <div>
            <strong>Built by Deepak Kumar Gupta</strong>
          </div>
        </footer>
      </aside>

      <main className="auth-form-panel">
        <div className="auth-mobile-brand">
          <DocLensLogo size={32} />
          <p>Your Documents. Your Knowledge. One Conversation.</p>
        </div>

        <div className="auth-card">
          <div className="auth-card-header">
            <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
            <p className="auth-subtitle">
              {mode === "login"
                ? "Sign in to access your DocLens workspace."
                : "Get started with your private document library."}
            </p>
          </div>

          <div className="auth-mode-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              className={`auth-mode-tab ${mode === "login" ? "active" : ""}`}
              onClick={() => switchMode("login")}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              className={`auth-mode-tab ${mode === "register" ? "active" : ""}`}
              onClick={() => switchMode("register")}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            {mode === "register" && (
              <div className="field">
                <label htmlFor="name">Full name</label>
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  required
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="password-input-wrap">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="auth-error" role="alert">
                <AlertCircleIcon size={16} />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" className="auth-btn" disabled={loading}>
              {loading && <span className="spinner spinner-light" aria-hidden="true" />}
              {loading
                ? mode === "login"
                  ? "Signing in..."
                  : "Creating account..."
                : mode === "login"
                  ? "Sign In"
                  : "Create Account"}
            </button>
          </form>

          <p className="auth-toggle">
            {mode === "login" ? "New to DocLens?" : "Already have an account?"}{" "}
            <button
              type="button"
              onClick={() => switchMode(mode === "login" ? "register" : "login")}
            >
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </div>

        <footer className="auth-mobile-footer">
          <div>© Deepak Kumar Gupta. All rights reserved.</div>
          <div>Built by Deepak Kumar Gupta</div>
        </footer>
      </main>
    </div>
  );
}
