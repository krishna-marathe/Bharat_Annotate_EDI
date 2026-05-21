/**
 * Navbar.js - Top navigation bar for VisionForge AI
 * Shows logo, nav links, language selector, user info, and logout.
 */
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useLanguage, SUPPORTED_LANGS } from '../context/LanguageContext';
import { logout, getUser } from '../utils/api';
import { FiGrid, FiImage, FiAward, FiSettings, FiLogOut, FiGlobe, FiMenu, FiX } from 'react-icons/fi';

export default function Navbar() {
  const { lang, setLang, currentLang } = useLanguage();
  const [showLang, setShowLang] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState(null);
  const router = useRouter();

  useEffect(() => {
    setUser(getUser());
  }, []);

  function handleLogout() {
    logout();
    router.push('/');
  }

  const navLinks = [
    { href: '/dashboard',   label: 'Dashboard',    icon: <FiGrid /> },
    ...(user?.role !== 'admin' ? [
      { href: '/annotate',    label: 'Annotate',     icon: <FiImage /> },
      { href: '/leaderboard', label: 'Leaderboard',  icon: <FiAward /> },
    ] : []),
    ...(user?.role === 'admin' ? [{ href: '/admin', label: 'Admin', icon: <FiSettings /> }] : []),
  ];

  return (
    <nav style={styles.nav}>
      <div style={styles.inner}>
        {/* Logo */}
        <a href="/dashboard" style={styles.logo}>
          <span style={styles.logoIcon}>🇮🇳</span>
          <span style={{ background: 'linear-gradient(135deg,#f97316,#8b5cf6)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', fontWeight: 800 }}>
            VisionForge AI
          </span>
        </a>

        {/* Desktop nav links */}
        <div style={styles.links} className="nav-links">
          {navLinks.map(link => (
            <a
              key={link.href}
              href={link.href}
              style={{
                ...styles.link,
                ...(router.pathname === link.href ? styles.linkActive : {}),
              }}
            >
              {link.icon}
              <span>{link.label}</span>
            </a>
          ))}
        </div>

        {/* Right side */}
        <div style={styles.right}>
          {/* Language Switcher */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setShowLang(!showLang)}
              style={styles.langBtn}
              aria-label="Change language"
            >
              <FiGlobe />
              <span>{currentLang.native}</span>
            </button>
            {showLang && (
              <div style={styles.langDropdown}>
                {SUPPORTED_LANGS.map(l => (
                  <button
                    key={l.code}
                    onClick={() => { setLang(l.code); setShowLang(false); }}
                    style={{
                      ...styles.langItem,
                      ...(l.code === lang ? styles.langItemActive : {}),
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{l.native}</span>
                    <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>{l.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {user && (
            <div style={styles.userInfo}>
              <div style={styles.avatar}>{user.username[0].toUpperCase()}</div>
              <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{user.username}</span>
            </div>
          )}

          <button onClick={handleLogout} style={styles.logoutBtn} aria-label="Logout">
            <FiLogOut />
            <span className="logout-label">Logout</span>
          </button>

          {/* Mobile menu toggle */}
          <button onClick={() => setMobileOpen(!mobileOpen)} style={styles.mobileToggle}>
            {mobileOpen ? <FiX size={22} /> : <FiMenu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div style={styles.mobileMenu}>
          {navLinks.map(link => (
            <a key={link.href} href={link.href} style={styles.mobileLink} onClick={() => setMobileOpen(false)}>
              {link.icon}
              <span>{link.label}</span>
            </a>
          ))}
        </div>
      )}

      <style jsx global>{`
        @media (max-width: 768px) {
          .nav-links { display: none !important; }
          .logout-label { display: none; }
        }
      `}</style>
    </nav>
  );
}

const styles = {
  nav: {
    position: 'sticky', top: 0, zIndex: 100,
    background: 'rgba(10,10,15,0.85)',
    backdropFilter: 'blur(20px)',
    borderBottom: '1px solid rgba(255,255,255,0.07)',
    padding: '0 1.5rem',
  },
  inner: {
    maxWidth: 1280, margin: '0 auto',
    display: 'flex', alignItems: 'center',
    height: 62, gap: '1.5rem',
  },
  logo: {
    display: 'flex', alignItems: 'center', gap: '0.5rem',
    fontSize: '1.15rem', textDecoration: 'none', flexShrink: 0,
  },
  logoIcon: { fontSize: '1.4rem' },
  links: { display: 'flex', alignItems: 'center', gap: '0.25rem', flex: 1 },
  link: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    padding: '0.45rem 0.85rem', borderRadius: 10,
    fontSize: '0.9rem', fontWeight: 500,
    color: 'rgba(255,255,255,0.6)',
    textDecoration: 'none',
    transition: 'all 0.2s',
  },
  linkActive: { background: 'rgba(249,115,22,0.15)', color: '#fb923c' },
  right: { display: 'flex', alignItems: 'center', gap: '0.75rem', marginLeft: 'auto' },
  langBtn: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
    color: '#fff', padding: '0.4rem 0.8rem', borderRadius: 8,
    fontSize: '0.85rem', cursor: 'pointer', fontFamily: 'inherit',
  },
  langDropdown: {
    position: 'absolute', right: 0, top: '110%',
    background: '#1a1a26', border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: 12, padding: '0.5rem',
    display: 'flex', flexDirection: 'column', gap: 2,
    width: 200, zIndex: 200, boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
  },
  langItem: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    background: 'transparent', border: 'none', color: '#fff',
    padding: '0.5rem 0.75rem', borderRadius: 8,
    fontSize: '0.9rem', cursor: 'pointer', fontFamily: 'inherit',
    textAlign: 'left', width: '100%',
  },
  langItemActive: { background: 'rgba(249,115,22,0.15)', color: '#fb923c' },
  userInfo: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  avatar: {
    width: 34, height: 34, borderRadius: '50%',
    background: 'linear-gradient(135deg,#f97316,#8b5cf6)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 800, fontSize: '0.9rem',
  },
  logoutBtn: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)',
    color: '#f87171', padding: '0.4rem 0.8rem',
    borderRadius: 8, cursor: 'pointer', fontSize: '0.85rem', fontFamily: 'inherit',
  },
  mobileToggle: {
    display: 'none', background: 'transparent', border: 'none',
    color: '#fff', cursor: 'pointer', padding: '0.4rem',
    '@media (maxWidth: 768px)': { display: 'block' },
  },
  mobileMenu: {
    display: 'flex', flexDirection: 'column',
    borderTop: '1px solid rgba(255,255,255,0.07)',
    padding: '1rem 0',
  },
  mobileLink: {
    display: 'flex', alignItems: 'center', gap: '0.6rem',
    padding: '0.75rem 1.5rem', color: 'rgba(255,255,255,0.8)',
    textDecoration: 'none', fontSize: '1rem',
  },
};
