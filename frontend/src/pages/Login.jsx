import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { errorMessage } from "../api";
import { useAuth } from "../AuthContext";
import { Alert, Button, Card, Input } from "../components/ui";

const DEMO_ACCOUNTS = [
  { role: "Admin", email: "admin@stockflow.com", password: "Admin@123" },
  { role: "Manager", email: "manager@stockflow.com", password: "Manager@123" },
  { role: "Staff", email: "staff@stockflow.com", password: "Staff@123" },
];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-semibold text-slate-900">
            Stock<span className="text-indigo-600">Flow</span>
          </h1>
          <p className="mt-2 text-sm text-slate-500">Inventory & Order Management System</p>
        </div>

        <Card className="p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <Alert message={error} />
            <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign in"}
            </Button>
          </form>

          <div className="mt-6 border-t border-slate-200 pt-5">
            <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-400">Demo accounts</p>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((d) => (
                <button
                  key={d.role}
                  type="button"
                  onClick={() => { setEmail(d.email); setPassword(d.password); }}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:border-indigo-300 hover:bg-indigo-50"
                >
                  {d.role}
                </button>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
