
import { useState, useEffect } from "react";
import { checkBackendHealth, setAuthToken } from "./services/api";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";

function App() {
  const [auth, setAuth] = useState({
    token: null,
    user: null,
  });

  const [showRegister, setShowRegister] = useState(false);
  const [backendStatus, setBackendStatus] = useState("checking");

  useEffect(() => {
    let isMounted = true;

    const checkBackend = async () => {
      try {
        const data = await checkBackendHealth();

        if (isMounted) {
          setBackendStatus(
            data.success ? "connected" : "disconnected"
          );
        }
      } catch (error) {
        console.error("Backend connection failed:", error);

        if (isMounted) {
          setBackendStatus("disconnected");
        }
      }
    };

    checkBackend();

    const intervalId = setInterval(checkBackend, 15000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, []);

  const handleLogin = (token, user) => {
    setAuthToken(token);
    setAuth({ token, user });
  };

  const handleLogout = () => {
    setAuthToken(null);
    setAuth({ token: null, user: null });
  };

  return (
    <>
      {auth.token ? (
        <Dashboard user={auth.user} onLogout={handleLogout} />
      ) : showRegister ? (
        <Register onBackToLogin={() => setShowRegister(false)} />
      ) : (
        <Login
          onLogin={handleLogin}
          onShowRegister={() => setShowRegister(true)}
        />
      )}

      <div
        style={{
          position: "fixed",
          bottom: "14px",
          right: "14px",
          padding: "9px 14px",
          borderRadius: "8px",
          background: "#111c2e",
          color: "#ffffff",
          fontSize: "12px",
          zIndex: 9999,
          border: "1px solid #263750",
        }}
      >
        {backendStatus === "checking" && "◌ Checking backend..."}
        {backendStatus === "connected" && "🟢 Backend Connected"}
        {backendStatus === "disconnected" && "🔴 Backend Disconnected"}
      </div>
    </>
  );
}

export default App;
