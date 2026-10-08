import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './Home.css';
import { 
  Search, AlertTriangle, Wrench, Eye, ArrowRight, 
  ChevronRight, Home as HomeIcon, ClipboardList, Bell, User, Ticket 
} from 'lucide-react';

const Home: React.FC = () => {
  const [ticketNumber, setTicketNumber] = useState('');
  const navigate = useNavigate(); 
  
  const faqs = [
    { category: 'Report', title: 'How do I report an incident?', bgImage: 'https://images.unsplash.com/photo-1555421689-d68471e189f2?auto=format&fit=crop&q=80&w=400' },
    { category: 'Services', title: 'How to request a service?', bgImage: 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&q=80&w=400' },
    { category: 'Security', title: 'What are the security procedures?', bgImage: 'https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&q=80&w=400' },
    { category: 'Transport', title: 'What are the bus schedules?', bgImage: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&q=80&w=400' },
    { category: 'Administration', title: 'How do I reach the admin?', bgImage: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&q=80&w=400' },
    { category: 'Student Life', title: 'What are the student rules?', bgImage: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&q=80&w=400' },
  ];

  return (
    <div className="home-wrapper">
      {/* Header */}
      <header className="header">
        <div className="brand">
          <div className="logo">G</div>
          <div className="brand-text">
            <h1>GreenHill Schools</h1>
            <p>ISMP</p>
          </div>
        </div>
        <div className="profile-pic">
          <img src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=150" alt="Profile" />
          <div className="status-dot"></div>
        </div>
      </header>

      {/* Greeting */}
      <h2 className="greeting">What do you need help with today?</h2>

      {/* Track Ticket Section */}
      <div className="track-section">
        <label className="track-label">Track Ticket</label>
        <div className="track-input-group">
          <Ticket size={20} className="ticket-icon" />
          <input 
            type="text" 
            placeholder="Enter ticket number..." 
            value={ticketNumber}
            onChange={(e) => setTicketNumber(e.target.value)}
          />
          <button className="track-btn">
            Track <Search size={16} />
          </button>
        </div>
      </div>

      {/* Action Cards Container */}
      <div className="action-cards">
        
        {/* Dark Card */}
        <div className="card card-dark" onClick={() => navigate('/report-incident')} style={{cursor: 'pointer'}}>
          <div className="icon-wrapper">
            <AlertTriangle size={24} strokeWidth={2.5} />
          </div>
          <h3>Report<br/>Incident</h3>
          <p>Something isn't right? Let us know.</p>
          <div className="card-footer">
            <div className="learn-more">
              <Eye size={16} /> Learn more
            </div>
            <button className="arrow-btn">
              <ArrowRight size={18} />
            </button>
          </div>
        </div>

        {/* Light Card */}
        <div className="card card-light">
          <div className="icon-wrapper">
            <Wrench size={24} strokeWidth={2.5} />
          </div>
          <h3>Request<br/>Service</h3>
          <p>Need something done? Submit a request.</p>
          <div className="card-footer">
            <div className="learn-more">
              <Eye size={16} /> Learn more
            </div>
            <button className="arrow-btn">
              <ArrowRight size={18} />
            </button>
          </div>
        </div>

      </div>

      {/* FAQs Section */}
      <div className="faqs-header">
        <h2>FAQs</h2>
        <a href="#" className="view-all">View all <ChevronRight size={16} /></a>
      </div>

      <div className="faqs-grid">
        {faqs.map((faq, index) => (
          <div key={index} className="faq-item">
            <div className="faq-label">{faq.category}</div>
            <div className="faq-image-container">
              <img src={faq.bgImage} alt={faq.title} />
              <div className="faq-overlay">
                <span>{faq.title}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Navigation */}
      <nav className="bottom-nav">
        <Link to="/" className="nav-item active">
          <HomeIcon size={24} />
          <span>Home</span>
        </Link>
        <Link to="/requests" className="nav-item">
          <ClipboardList size={24} />
          <span>Requests</span>
        </Link>
        <Link to="/notifications" className="nav-item">
          <Bell size={24} />
          <span>Notifications</span>
        </Link>
        <Link to="/profile" className="nav-item">
          <User size={24} />
          <span>Profile</span>
        </Link>
      </nav>

    </div>
  );
};

export default Home;