
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LockKeyhole, UserRound, Workflow } from "lucide-react";
import api from "../services/api";

export default function Login() {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/auth/login", {
        loginId,
        password
      });

      localStorage.setItem("token", response.data.token);

      const role = response.data.user.role;

      const routes = {
        admin: "/admin/dashboard",
        manager: "/manager/dashboard",
        team_lead: "/team-lead/dashboard",
        employee: "/employee/dashboard"
      };

      const destination = routes[role];

      if (!destination) {
        throw new Error("Your account has an unsupported role");
      }

      navigate(destination, { replace: true });

    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Login failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">

        <div className="login-logo">
          <Workflow size={34} />
        </div>

        <h1>IT Workflow</h1>
        <p className="login-subtitle">
          Sign in to your workspace
        </p>

        <form onSubmit={handleLogin}>
          <label>Employee ID / Email</label>

          <div className="login-input">
            <UserRound size={19} />
            <input
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              placeholder="Enter employee ID or email"
              required
            />
          </div>

          <label>Password</label>

          <div className="login-input">
            <LockKeyhole size={19} />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
          </div>

          {error && <div className="login-error">{error}</div>}

          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="login-footer">
          Secure employee workflow management
        </p>

      </div>
    </div>
  );
}
