import greenHillLogo from "../../assets/ISMPlog.jpeg";
import "./Home.css";

export function Home() {
  return (
<main className="home-page">
      <header className="home-header">
        <div className="home-brand">
          <img
            src={greenHillLogo}
            alt="GreenHill Schools"
            className="home-brand-logo"/>
          <div className="home-brand-info">
            <h2 className="home-brand-name">GreenHill Schools</h2>
            <span className="home-brand-subtitle">ISMP</span>
          </div>
        </div>
        <button
          type="button"
          className="profile-button"
          aria-label="Profile">👤</button>
      </header>
    <section className="welcome-section">
       <p className="welcome-label">Hello, welcome back!</p>
       <h1>What do you need help with today?</h1>
    </section>
  <section
     className="home-search"
     aria-label="Search for an Incident">
     <label htmlFor="incident-search">Search for an Incident </label>
     <div className="search-wrapper">
        <span className="search-icon" aria-hidden="true">⌕</span>
        <input id="incident-search" type="search" placeholder="Search for a department..."/>
     </div>
    </section>
    <section className="action-section">
     <div className="section-heading">
        <h2>How can we help?</h2>
     </div>
     <div className="action-grid">
        <button type="button" className="action-card action-card--incident">
        <span className="action-card-icon" aria-hidden="true">⚠</span>
        <span className="action-card-content">
            <strong>Report Incident</strong>
            <span>Something isn't right?</span>
        </span>
        <span className="action-card-arrow" aria-hidden="true"> → </span>
        </button>
        <button type="button" className="action-card action-card--service">
        <span className="action-card-icon"aria-hidden="true"> ＋</span>
        <span className="action-card-content">
            <strong>Request Service</strong>
            <span> Need something? </span>
        </span>
        <span className="action-card-arrow" aria-hidden="true"> → </span>
        </button>
     </div>
    </section>
</main>
  );
}
