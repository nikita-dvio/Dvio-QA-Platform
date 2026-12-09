
import {
  LayoutDashboard,
  Globe,
  ScanSearch,
  FileText,
  History,
  Settings,
  ShieldCheck
} from "lucide-react";

const menuItems = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Website Scanner", icon: Globe },
  { name: "QA Testing", icon: ScanSearch },
  { name: "Reports", icon: FileText },
  { name: "Scan History", icon: History },
];

function Sidebar({ activePage, setActivePage }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">
          <ShieldCheck size={24} />
        </div>
        <div>
          <h2>DViO QA</h2>
          <span>QUALITY INTELLIGENCE</span>
        </div>
      </div>

      <p className="menu-label">WORKSPACE</p>

      <nav className="sidebar-menu">
        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.name}
              className={`nav-item ${
                activePage === item.name ? "active" : ""
              }`}
              onClick={() => setActivePage(item.name)}
            >
              <Icon size={19} />
              <span>{item.name}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-bottom">
        <button
          className={`nav-item ${
            activePage === "Settings" ? "active" : ""
          }`}
          onClick={() => setActivePage("Settings")}
        >
          <Settings size={19} />
          <span>Settings</span>
        </button>

        <div className="sidebar-version">
          <span className="status-dot"></span>
          System operational
          <small>Version 1.0.0</small>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
