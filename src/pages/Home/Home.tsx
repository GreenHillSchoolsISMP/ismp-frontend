import greenHillLogo from "../../assets/ISMPlog.jpeg";
import "./Home.css";
const incidentCategories = [
  {
    name: "ICT",
    description: "Report ICT and technology-related incidents.",
    icon: "💻",
  },
  {
    name: "Transport",
    description: "Report transport-related incidents.",
    icon: "🚌",
  },
  {
    name: "Administration",
    description: "Report administration-related incidents.",
    icon: "📋",
  },
  {
    name: "Student Affairs",
    description: "Report student affairs-related incidents.",
    icon: "🎓",
  },
  {
    name: "Security",
    description: "Report security-related incidents.",
    icon: "🛡️",
  },
  {
    name: "Facilities Management",
    description: "Report facilities and maintenance incidents.",
    icon: "🏢",
  },
  {
    name: "Human Resource Management",
    description: "Report HR-related incidents.",
    icon: "👥",
  },
  {
    name: "Marketing and Communication",
    description: "Report marketing and communication incidents.",
    icon: "📢",
  },
  {
    name: "Boarding and Pastoral",
    description: "Report boarding and pastoral incidents.",
    icon: "🏠",
  },
];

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
    <section className="categories-section">
  <div className="section-heading">
    <h2>Incident Categories</h2>

    <button
      type="button"
      className="view-all-button"
    >
      View all
    </button>
  </div>

  <div className="category-grid">
    {incidentCategories.map((category) => (
      <article
        key={category.name}
        className="category-card"
      >
        <div
          className="category-image"
          aria-hidden="true"
        >
          {category.icon}
        </div>

        <h3>{category.name}</h3>

        <p>{category.description}</p>
      </article>
    ))}
  </div>
</section>
<nav
  className="bottom-navigation"
  aria-label="Main navigation">
  ...
</nav>
</main>
  );
}
