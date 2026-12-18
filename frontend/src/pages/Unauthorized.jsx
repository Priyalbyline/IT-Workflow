import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import usePageTitle from '../hooks/usePageTitle';

export default function Unauthorized() {
  const { dashPath } = useAuth();
  usePageTitle('Access Denied');
  return (
    <main className="dashboard-error-page">
      <div className="dashboard-error-card">
        <ShieldOff size={28} />
        <h1>Access Denied</h1>
        <p>You do not have permission to view this page.</p>
        <Link to={dashPath} className="button-primary" style={{ textDecoration: 'none' }}>
          Go to my dashboard
        </Link>
      </div>
    </main>
  );
}
