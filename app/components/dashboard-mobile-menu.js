'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

export default function DashboardMobileMenu({ isSuperAdmin }) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!menuRef.current?.contains(event.target)) setIsOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const closeMenu = () => setIsOpen(false);

  return (
    <div className="dashboard-mobile-menu" ref={menuRef}>
      <button
        className="dashboard-menu-toggle"
        type="button"
        aria-label={isOpen ? 'Close dashboard menu' : 'Open dashboard menu'}
        aria-controls="mobile-dashboard-nav"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span />
        <span />
        <span />
      </button>
      <nav
        className="dashboard-mobile-nav"
        id="mobile-dashboard-nav"
        aria-label="Mobile business dashboard"
        hidden={!isOpen}
      >
        <Link prefetch={true} href="/dashboard" onClick={closeMenu}>Overview</Link>
        <Link prefetch={true} href="/dashboard/page" onClick={closeMenu}>Page Editor</Link>
        <Link prefetch={true} href="/dashboard/qr" onClick={closeMenu}>QR Codes</Link>
        <Link prefetch={true} href="/dashboard/analytics" onClick={closeMenu}>Analytics</Link>
        {isSuperAdmin && <Link href="/dashboard/admin" onClick={closeMenu}>Superadmin</Link>}
      </nav>
    </div>
  );
}
