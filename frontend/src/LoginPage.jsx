import { useState } from "react";
import { Command, LockKeyhole, LogIn } from "lucide-react";
import { taskApi } from "./api/taskApi";
import "./LoginPage.css";

export default function LoginPage({
  setupRequired,
  setupAvailable,
  connectionError,
  onAuthenticated,
}) {
  const [loginId, setLoginId] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const session =
        setupRequired
          ? await taskApi.setupAdmin({ name, password })
          : await taskApi.login({ loginId, password });
      taskApi.setToken(session.token);
      onAuthenticated(session.user);
    } catch (requestError) {
      setError(taskApi.getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  const isSetup = setupRequired;

  return (
    <main className="auth-page">
      <section className="auth-card">
        <a className="auth-brand" href="/" aria-label="TaskHub home">
          <span className="brand-mark"><Command size={17} strokeWidth={2.6} /></span>
          <span>task<span>hub</span></span>
        </a>
        <div className="auth-icon"><LockKeyhole size={21} /></div>
        <p className="auth-eyebrow">{isSetup ? "FIRST-TIME SETUP" : "TEAM WORKSPACE"}</p>
        <h1>{isSetup ? "Create your admin account" : "Welcome back"}</h1>
        <p className="auth-description">
          {isSetup
            ? "Set up the administrator account to start managing your team."
            : "Sign in with the account ID provided by your administrator."}
        </p>

        {connectionError && <p className="auth-error" role="alert">{connectionError}</p>}

        {isSetup && !setupAvailable ? (
          <p className="auth-error" role="alert">
            Admin setup is unavailable. Seed the database with an Admin account, then reload this page.
          </p>
        ) : (
          <form className="auth-form" onSubmit={submit}>
            {isSetup ? (
              <label>
                Your name
                <input
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Name"
                  required
                />
              </label>
            ) : (
              <label>
                Account ID
                <input
                  autoCapitalize="characters"
                  autoComplete="username"
                  value={loginId}
                  onChange={(event) => setLoginId(event.target.value)}
                  placeholder="ADM-0001 or EMP-0001"
                  required
                />
              </label>
            )}
            <label>
              Password
              <input
                autoComplete={isSetup ? "new-password" : "current-password"}
                type="password"
                minLength={isSetup ? 10 : undefined}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={isSetup ? "At least 10 characters" : "Enter your password"}
                required
              />
            </label>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button
              className="auth-submit"
              type="submit"
              disabled={submitting || (isSetup && !setupAvailable)}
            >
              <LogIn size={17} />
              {submitting
                ? "Please wait…"
                : isSetup
                  ? "Create admin account"
                  : "Sign in"}
            </button>
          </form>
        )}

        {!setupRequired && (
          <p className="auth-help">
            Need an account? Ask your administrator to create one for you.
          </p>
        )}
      </section>
    </main>
  );
}
