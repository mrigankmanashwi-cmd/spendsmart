import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

// Component composition: Layout renders shared chrome and <Outlet/> for the page.
export default function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="shell">
      <header className="topbar">
        <strong className="brand">SpendSmart</strong>
        <nav>
          <NavLink to="/" end>Expenses</NavLink>
          <NavLink to="/summary">Summary</NavLink>
          <NavLink to="/assistant">Ask</NavLink>
        </nav>
        <div className="who">
          <span>{user.name}</span>
          <button className="link" onClick={logout}>Log out</button>
        </div>
      </header>
      <main><Outlet /></main>
    </div>
  );
}
