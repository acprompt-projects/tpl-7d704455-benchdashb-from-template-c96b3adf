import { useState } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';

export default function DashboardShell({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="shell">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="shell__main">
        <Header onMenuToggle={() => setSidebarOpen((o) => !o)} />
        <main className="shell__content">{children}</main>
      </div>
    </div>
  );
}