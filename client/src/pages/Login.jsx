
import { useState } from "react";
import {
  ShieldCheck,
  Eye,
  EyeOff,
  LockKeyhole,
} from "lucide-react";
import api from "../services/api";

function Login({ onLogin, onShowRegister }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await api.post("/auth/login", {
        email: email.trim(),
        password,
      });

      const { token, user } = response.data;

      if (!token || !user) {
        throw new Error("Invalid response from server.");
      }

      onLogin(token, user);
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.message ||
        "Unable to sign in. Please try again.";

      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <ShieldCheck size={30} />
        </div>

        <h1>DViO QA</h1>
        <p className="login-subtitle">
          Website Intelligence & Quality Assurance
        </p>

        <div className="login-heading">
          <h2>Welcome back</h2>
          <p>Sign in to access your QA workspace.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <label>Email address</label>
          <input
            type="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />

          <label>Password</label>
          <div className="password-field">
            <LockKeyhole size={17} />
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label="Toggle password visibility"
            >
              {showPassword ? (
                <EyeOff size={18} />
              ) : (
                <Eye size={18} />
              )}
            </button>
          </div>

          {error && (
            <p role="alert" className="login-error">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="primary-button login-button"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="login-footer">
  Secure workspace · DViO QA
</p>

<p className="login-footer">
  Don't have an account?{" "}
  <button
    type="button"
    onClick={onShowRegister}
    style={{
      color: "#60a5fa",
      background: "none",
      border: "none",
      cursor: "pointer",
      fontWeight: "600",
    }}
  >
    Create Account
  </button>
</p>
      </div>
    </div>
  );
}

export default Login;
