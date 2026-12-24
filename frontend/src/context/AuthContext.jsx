import { createContext, useContext, useEffect, useState } from "react";
import { loginUser, sendHeartbeat } from "../services/authService";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let sending = false;
    let active = true;
    const heartbeat = async () => {
      if (!active || sending || document.visibilityState !== "visible" || !navigator.onLine) return;
      sending = true;
      try {
        await sendHeartbeat();
      } catch {
        // A later heartbeat retries when connectivity recovers.
      } finally {
        sending = false;
      }
    };
    heartbeat();
    const interval = setInterval(heartbeat, 60000);
    document.addEventListener("visibilitychange", heartbeat);
    window.addEventListener("online", heartbeat);
    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", heartbeat);
      window.removeEventListener("online", heartbeat);
    };
  }, [token]);

  useEffect(() => {
    const storedToken = localStorage.getItem("npbc_token");
    const storedUser = localStorage.getItem("npbc_user");

    if (storedToken && storedUser) {
      try {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
      } catch (error) {
        console.error("Unable to restore login:", error);
        localStorage.removeItem("npbc_token");
        localStorage.removeItem("npbc_user");
      }
    }

    setLoading(false);
  }, []);

  const login = async (email, password) => {
    const data = await loginUser(email, password);

    localStorage.setItem("npbc_token", data.token);
    localStorage.setItem("npbc_user", JSON.stringify(data.user));

    setToken(data.token);
    setUser(data.user);

    return data;
  };

  const logout = () => {
    localStorage.removeItem("npbc_token");
    localStorage.removeItem("npbc_user");

    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        logout,
        isAuthenticated: !!token && !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  return useContext(AuthContext);
};
