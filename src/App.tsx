// import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home/Home';
import { IncidentReportForm } from './pages/Incident Report/IncidentReportForm';

export default function App() {
  return (
    <div className="app-container">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/incident-report" element={<IncidentReportForm />} />
      </Routes>
    </div>
  );
}