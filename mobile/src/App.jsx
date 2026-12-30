import { useState } from "react";
import { setToken } from "./api.js";
import Admin from "./screens/Admin.jsx";
import Employee from "./screens/Employee.jsx";
import Login from "./screens/Login.jsx";

export default function App() {
  const [user, setUser] = useState(null); // kept in memory only: closing the app logs out

  const login = (session) => {
    setToken(session.token);
    setUser(session);
  };
  const logout = () => {
    setToken("");
    setUser(null);
  };

  if (!user) return <Login onLogin={login} />;
  return (
    <>
      <header>
        <b>Site Checklist</b>
        <span>{user.name} ({user.role === "admin" ? "Admin" : "Staff"})</span>
        <button onClick={logout}>Log out</button>
      </header>
      <main>{user.role === "admin" ? <Admin /> : <Employee user={user} />}</main>
    </>
  );
}
