
import { useState } from "react";
import {
  BrainCircuit,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  BarChart3,
  LockKeyhole,
  LoaderCircle,
  CheckCircle2,
} from "lucide-react";
import { API_URL } from "../services/api";
import "./AuthPage.css";

export default function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (mode === "signup" && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (mode === "signup" && password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    setLoading(true);

    try {
      const endpoint =
        mode === "signup" ? "/api/auth/register" : "/api/auth/login";

      const payload =
        mode === "signup"
          ? { name: name.trim(), email: email.trim(), password }
          : { email: email.trim(), password };

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail || "Something went wrong. Please try again."
        );
      }

      onAuthenticated(result);
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Unable to connect to InsightIQ. Please check your internet connection or try again."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setError("");
    setPassword("");
    setConfirmPassword("");
  }

  return (
    <div className="auth-page">
      <div className="auth-background-glow glow-one"></div>
      <div className="auth-background-glow glow-two"></div>

      <header className="auth-header">
        <div className="auth-brand">
          <div className="auth-brand-icon">
            <BrainCircuit size={23} />
          </div>
          <div>
            <strong>InsightIQ</strong>
            <span>AI DATA ANALYST</span>
          </div>
        </div>

        <div className="auth-header-right">
          <span>Intelligence starts with your data.</span>
          <div className="auth-secure-label">
            <ShieldCheck size={15} />
            Secure workspace
          </div>
        </div>
      </header>

      <main className="auth-main">
        <section className="auth-showcase">
          <div className="auth-showcase-content">
            <div className="auth-pill">
              <Sparkles size={14} />
              YOUR PERSONAL AI DATA ANALYST
            </div>

            <h1>
              Make your data
              <br />
              <span>think smarter.</span>
            </h1>

            <p className="auth-showcase-description">
              Transform raw information into meaningful insights.
              Explore your datasets, discover patterns, and make
              confident decisions with AI.
            </p>

            <div className="auth-feature-list">
              <div className="auth-feature">
                <div className="auth-feature-icon">
                  <BarChart3 size={19} />
                </div>
                <div>
                  <strong>Intelligent analytics</strong>
                  <span>Understand your data in seconds.</span>
                </div>
              </div>

              <div className="auth-feature">
                <div className="auth-feature-icon">
                  <Sparkles size={19} />
                </div>
                <div>
                  <strong>AI-powered conversations</strong>
                  <span>Ask questions in natural language.</span>
                </div>
              </div>

              <div className="auth-feature">
                <div className="auth-feature-icon">
                  <LockKeyhole size={19} />
                </div>
                <div>
                  <strong>Your personal workspace</strong>
                  <span>Access your account whenever you return.</span>
                </div>
              </div>
            </div>

            <div className="auth-showcase-footer">
              <div className="auth-footer-line"></div>
              <span>DATA · INTELLIGENCE · DECISIONS</span>
            </div>
          </div>

          <div className="auth-visual-card">
            <div className="auth-visual-top">
              <span>INSIGHTIQ ANALYTICS</span>
              <span className="auth-live-dot">LIVE</span>
            </div>

            <div className="auth-visual-title">
              <span>Performance overview</span>
              <strong>+28.6%</strong>
            </div>

            <div className="auth-visual-chart">
              {[34, 48, 39, 64, 52, 76, 61, 88, 69, 96, 78, 100].map(
                (height, index) => (
                  <div className="auth-chart-column" key={index}>
                    <div style={{ height: `${height}%` }}></div>
                  </div>
                )
              )}
            </div>

            <div className="auth-visual-bottom">
              <div>
                <span>AI ANALYSIS</span>
                <strong>Ready to explore</strong>
              </div>
              <div className="auth-visual-check">
                <CheckCircle2 size={19} />
              </div>
            </div>
          </div>
        </section>

        <section className="auth-form-section">
          <div className="auth-form-card">
            <div className="auth-form-heading">
              <div className="auth-form-icon">
                <BrainCircuit size={22} />
              </div>

              <span className="auth-form-eyebrow">
                {mode === "login" ? "WELCOME BACK" : "GET STARTED"}
              </span>

              <h2>
                {mode === "login"
                  ? "Welcome back."
                  : "Create your account."}
              </h2>

              <p>
                {mode === "login"
                  ? "Sign in to continue to your workspace."
                  : "Join InsightIQ and start exploring your data."}
              </p>
            </div>

            <div className="auth-mode-switch">
              <button
                type="button"
                className={mode === "login" ? "selected" : ""}
                onClick={() => changeMode("login")}
              >
                Sign in
              </button>

              <button
                type="button"
                className={mode === "signup" ? "selected" : ""}
                onClick={() => changeMode("signup")}
              >
                Create account
              </button>
            </div>

            <form className="auth-form" onSubmit={handleSubmit}>
              {mode === "signup" && (
                <div className="auth-field">
                  <label htmlFor="auth-name">Full name</label>
                  <input
                    id="auth-name"
                    type="text"
                    placeholder="Enter your name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="name"
                    minLength={2}
                    maxLength={80}
                    required
                  />
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="auth-email">Email address</label>
                <input
                  id="auth-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="auth-password">Password</label>
                <div className="auth-password-wrapper">
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    required
                  />

                  <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {mode === "signup" && (
                <div className="auth-field">
                  <label htmlFor="auth-confirm-password">
                    Confirm password
                  </label>
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(event) =>
                      setConfirmPassword(event.target.value)
                    }
                    autoComplete="new-password"
                    required
                  />
                </div>
              )}

              {error && (
                <div className="auth-error">
                  <span>!</span>
                  {error}
                </div>
              )}

              <button
                className="auth-submit-button"
                type="submit"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <LoaderCircle className="auth-spinner" size={18} />
                    Please wait...
                  </>
                ) : (
                  <>
                    {mode === "login" ? "Sign in to workspace" : "Create account"}
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>

            <div className="auth-form-security">
              <ShieldCheck size={16} />
              Your account is protected with secure authentication.
            </div>
          </div>

          <p className="auth-copyright">
            © 2026 InsightIQ. Built for smarter decisions.
          </p>
        </section>
      </main>
    </div>
  );
}
