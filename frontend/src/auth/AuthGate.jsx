
import { useCallback, useEffect, useState } from "react";
import AuthPage from "../components/AuthPage";
import { API_URL } from "../services/api";

const TOKEN_KEY = "insightiq_token";
const USER_KEY = "insightiq_user";

export default function AuthGate({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    async function checkSession() {
      const token = localStorage.getItem(TOKEN_KEY);

      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          clearSession();
          return;
        }

        const result = await response.json();

        if (result.user) {
          setUser(result.user);
          localStorage.setItem(
            USER_KEY,
            JSON.stringify(result.user)
          );
        } else {
          clearSession();
        }
      } catch (error) {
        console.error("Session verification failed:", error);
        clearSession();
      } finally {
        setLoading(false);
      }
    }

    checkSession();
  }, [clearSession]);

  useEffect(() => {
    function handleLogout() {
      clearSession();
    }

    window.addEventListener("insightiq:logout", handleLogout);

    return () => {
      window.removeEventListener("insightiq:logout", handleLogout);
    };
  }, [clearSession]);

  function handleAuthenticated(result) {
    localStorage.setItem(TOKEN_KEY, result.access_token);
    localStorage.setItem(USER_KEY, JSON.stringify(result.user));
    setUser(result.user);
  }

  if (loading) {
    return (
      <div className="auth-loading">
        <div className="auth-loading-spinner" />
        <p>Loading your workspace...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuthenticated={handleAuthenticated} />;
  }

  return children;
}
