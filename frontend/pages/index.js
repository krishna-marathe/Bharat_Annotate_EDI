/**
 * index.js - Login/Register landing page for VisionForge AI
 * Features hero section, login form, and registration form.
 * Redirects authenticated users to dashboard.
 */
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import toast from 'react-hot-toast';
import api, { saveAuth, isLoggedIn } from '../utils/api';
import { useLanguage } from '../context/LanguageContext';

export default function LoginPage() {
  const [mode, setMode] = useState('login');  // 'login' | 'register'
  const [form, setForm] = useState({ username: '', email: '', password: '', role: 'annotator' });
  const [loading, setLoading] = useState(false);
  const [adminExists, setAdminExists] = useState(true); // assume exists until checked
  const router = useRouter();
  const { lang } = useLanguage();

  useEffect(() => {
    if (isLoggedIn()) router.push('/dashboard');
  }, []);

  // Check if admin exists when switching to register mode
  useEffect(() => {
    if (mode === 'register') {
      api.get('/api/auth/admin-exists')
        .then(res => setAdminExists(res.data.exists))
        .catch(() => setAdminExists(true));
    }
  }, [mode]);

  function handleChange(e) {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const res = await api.post(endpoint, form);
      saveAuth(res.data);
      toast.success(`Welcome, ${res.data.username}! 🎉`);
      router.push('/dashboard');
    } catch (err) {
      const msg = err.response?.data?.detail || 'Something went wrong. Please try again.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Head>
        <title>VisionForge AI – Multilingual AI Annotation Platform</title>
        <meta name="description" content="AI-powered multilingual image annotation platform for Indian datasets. Annotate, vote, and earn rewards." />
      </Head>

      <div style={styles.page}>
        {/* Left Hero Panel */}
        <div style={styles.hero}>
          <div style={styles.heroInner}>
            <div style={styles.heroLogo}>🇮🇳</div>
            <h1 style={styles.heroTitle}>
              <span style={{ background: 'linear-gradient(135deg,#f97316,#8b5cf6,#06b6d4)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>
                VisionForge AI
              </span>
            </h1>
            <p style={styles.heroSub}>Multilingual AI Human Annotation Platform</p>
            <p style={styles.heroDesc}>
              Empowering India with high-quality AI training data across 10 languages.
              Annotate images, earn rewards, and build the future of AI together.
            </p>

            <div style={styles.features}>
              {[
                { icon: '🤖', title: 'AI-Assisted', desc: 'YOLOv8 suggests labels automatically' },
                { icon: '🗳️', title: 'Majority Voting', desc: 'Consensus from multiple annotators' },
                { icon: '🌐', title: '10 Languages', desc: 'Hindi, Tamil, Telugu & more' },
                { icon: '🏆', title: 'Reward System', desc: 'Points, badges & leaderboard' },
              ].map(f => (
                <div key={f.title} style={styles.featureCard}>
                  <span style={{ fontSize: '1.5rem' }}>{f.icon}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{f.title}</div>
                    <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.5)' }}>{f.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Auth Panel */}
        <div style={styles.authPanel}>
          <div style={styles.authBox}>
            <h2 style={{ fontWeight: 800, marginBottom: '0.25rem' }}>
              {mode === 'login' ? 'Welcome Back 👋' : 'Join VisionForge AI 🚀'}
            </h2>
            <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '2rem' }}>
              {mode === 'login' ? 'Sign in to continue annotating.' : 'Create your account to get started.'}
            </p>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Username</label>
                <input
                  name="username" value={form.username} onChange={handleChange}
                  className="form-input" placeholder="e.g. arjun_annotator" required
                  autoComplete="username"
                />
              </div>

              {mode === 'register' && (
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input
                    name="email" value={form.email} onChange={handleChange}
                    className="form-input" type="email" placeholder="you@example.com" required
                    autoComplete="email"
                  />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  name="password" value={form.password} onChange={handleChange}
                  className="form-input" type="password" placeholder="••••••••" required
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                />
              </div>

              {mode === 'register' && !adminExists && (
                <div className="form-group">
                  <label className="form-label">Role</label>
                  <select name="role" value={form.role} onChange={handleChange} className="form-select">
                    <option value="annotator">Annotator</option>
                    <option value="admin">Admin (only 1 allowed)</option>
                  </select>
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-full btn-lg" disabled={loading} id="auth-submit-btn">
                {loading ? <span className="spinner" style={{ width:20,height:20,borderWidth:2 }} /> : null}
                {loading ? 'Please wait…' : (mode === 'login' ? 'Login' : 'Create Account')}
              </button>
            </form>

            <div style={styles.switchMode}>
              {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}
              {' '}
              <button onClick={() => setMode(mode === 'login' ? 'register' : 'login')} style={styles.switchBtn}>
                {mode === 'login' ? 'Sign up' : 'Sign in'}
              </button>
            </div>

            {/* Demo credentials hint */}
            <div style={styles.demoHint}>
              <strong>Demo:</strong> Register with any username/email to get started instantly.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

const styles = {
  page: { display: 'grid', gridTemplateColumns: '1fr 1fr', minHeight: '100vh' },
  hero: {
    background: 'linear-gradient(135deg,#0a0a0f 0%,#1a0a2e 50%,#0a1a2e 100%)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '3rem 2rem', position: 'relative', overflow: 'hidden',
  },
  heroInner: { maxWidth: 480, position: 'relative', zIndex: 1 },
  heroLogo: { fontSize: '4rem', marginBottom: '1rem' },
  heroTitle: { fontSize: 'clamp(2.2rem,4vw,3.2rem)', fontWeight: 900, lineHeight: 1.1, marginBottom: '0.5rem' },
  heroSub: { fontSize: '1.1rem', color: '#94a3b8', marginBottom: '1rem' },
  heroDesc: { color: 'rgba(255,255,255,0.55)', fontSize: '0.95rem', lineHeight: 1.7, marginBottom: '2rem' },
  features: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' },
  featureCard: {
    display: 'flex', alignItems: 'flex-start', gap: '0.6rem',
    background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 12, padding: '0.85rem',
  },
  authPanel: {
    background: '#0d0d16', display: 'flex',
    alignItems: 'center', justifyContent: 'center', padding: '3rem 2rem',
  },
  authBox: {
    width: '100%', maxWidth: 420,
    background: '#12121a', border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 20, padding: '2.5rem',
  },
  switchMode: { textAlign: 'center', marginTop: '1.5rem', color: '#94a3b8', fontSize: '0.9rem' },
  switchBtn: {
    background: 'none', border: 'none', color: '#fb923c',
    cursor: 'pointer', fontWeight: 700, fontSize: '0.9rem', fontFamily: 'inherit',
  },
  demoHint: {
    marginTop: '1rem', padding: '0.75rem 1rem',
    background: 'rgba(6,182,212,0.08)', border: '1px solid rgba(6,182,212,0.2)',
    borderRadius: 10, fontSize: '0.8rem', color: '#22d3ee', textAlign: 'center',
  },
};
