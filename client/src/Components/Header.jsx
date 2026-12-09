
import { Bell, Search } from "lucide-react";

function Header({ activePage }) {
  return (
    <header className="topbar">
      <div>
        <h3>{activePage}</h3>
        <p>Welcome to your quality workspace</p>
      </div>

      <div className="header-actions">
        <button className="icon-button" aria-label="Search">
          <Search size={19} />
        </button>

        <button className="icon-button notification" aria-label="Notifications">
          <Bell size={19} />
          <span></span>
        </button>

        <div className="profile">
          <div className="avatar">N</div>
          <div>
            <strong>QA Admin</strong>
            <small>Administrator</small>
          </div>
        </div>
      </div>
    </header>
  );
}

export default Header;
