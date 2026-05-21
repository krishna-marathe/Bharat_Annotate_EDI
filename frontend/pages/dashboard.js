/**
 * dashboard.js - Dashboard page for VisionForge AI
 * Admin: see annotators, their work, analytics, upload images.
 * Annotator: personal stats, daily challenge, start annotating.
 */
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Navbar from '../components/Navbar';
import api, { getUser, isLoggedIn } from '../utils/api';
import { FiImage, FiCheckCircle, FiClock, FiStar, FiZap, FiAward, FiTarget, FiUpload, FiUsers, FiEye } from 'react-icons/fi';
import toast from 'react-hot-toast';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export default function Dashboard() {
  const router = useRouter();
  const user = typeof window !== 'undefined' ? getUser() : null;
  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState(null);
  const [challenge, setChallenge] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  // Admin-specific state
  const [annotators, setAnnotators] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [selectedAnnotator, setSelectedAnnotator] = useState(null);
  const [annotatorWork, setAnnotatorWork] = useState([]);
  const [loadingWork, setLoadingWork] = useState(false);

  const isAdmin = profile?.role === 'admin';

  useEffect(() => {
    if (!isLoggedIn()) { router.push('/'); return; }
    fetchData();
  }, []);

  async function fetchData() {
    try {
      const [profileRes, statsRes] = await Promise.all([
        api.get('/api/auth/me'),
        api.get('/api/dashboard/stats'),
      ]);
      setProfile(profileRes.data);
      setStats(statsRes.data);

      // Fetch role-specific data
      if (profileRes.data.role === 'admin') {
        const [usersRes, analyticsRes] = await Promise.all([
          api.get('/api/admin/users'),
          api.get('/api/admin/analytics'),
        ]);
        setAnnotators(usersRes.data.users.filter(u => u.role === 'annotator'));
        setAnalytics(analyticsRes.data);
      } else {
        const challengeRes = await api.get('/api/rewards/daily-challenge');
        setChallenge(challengeRes.data);
      }
    } catch (e) {
      toast.error('Could not load dashboard data');
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload(e) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    const formData = new FormData();
    for (const f of files) formData.append('files', f);
    try {
      const res = await api.post('/api/images/upload', formData);
      toast.success(`Uploaded ${res.data.uploaded} image(s)!`);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function viewAnnotatorWork(username) {
    setSelectedAnnotator(username);
    setLoadingWork(true);
    try {
      const res = await api.get(`/api/admin/annotator/${username}/work`);
      setAnnotatorWork(res.data.annotations || []);
    } catch {
      toast.error('Could not load annotator work');
      setAnnotatorWork([]);
    } finally {
      setLoadingWork(false);
    }
  }

  const challengePct = challenge ? Math.round((challenge.current / challenge.target) * 100) : 0;

  return (
    <>
      <Head>
        <title>Dashboard – VisionForge AI</title>
      </Head>
      <div className="page-wrapper">
        <Navbar />
        <main className="main-content">
          {loading ? (
            <div className="flex-center" style={{ height: 400 }}>
              <div className="spinner" />
            </div>
          ) : (
            <div className="animate-fade-in">
              {/* Header */}
              <div style={styles.header}>
                <div>
                  <h1 style={{ fontSize: '1.7rem' }}>
                    Welcome back, <span className="gradient-text">{profile?.username}</span> 👋
                  </h1>
                  <p className="text-muted" style={{ marginTop: '0.25rem' }}>
                    {new Date().toLocaleDateString('en-IN', { weekday:'long', year:'numeric', month:'long', day:'numeric' })}
                    {isAdmin && <span className="badge badge-orange" style={{ marginLeft: '0.5rem' }}>Admin</span>}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', flexWrap:'wrap' }}>
                  {isAdmin && (
                    <label style={{ cursor: 'pointer' }}>
                      <input type="file" multiple accept="image/*" onChange={handleUpload} style={{ display: 'none' }} />
                      <div className="btn btn-secondary" id="upload-btn">
                        {uploading ? <span className="spinner" style={{width:16,height:16,borderWidth:2}} /> : <FiUpload />}
                        <span>{uploading ? 'Uploading…' : 'Upload Images'}</span>
                      </div>
                    </label>
                  )}
                  {!isAdmin && (
                    <button className="btn btn-primary" onClick={() => router.push('/annotate')} id="start-annotating-btn">
                      <FiZap /> Start Annotating
                    </button>
                  )}
                </div>
              </div>

              {/* Platform Stats (both roles) */}
              <section style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ marginBottom: '0.75rem' }}>Platform Overview</h3>
                <div className="stat-grid stagger">
                  {[
                    { icon: <FiImage />, label: 'Total Images',     value: stats?.total_images || 0,     color: '#f97316' },
                    { icon: <FiClock />, label: 'Pending',         value: stats?.pending_images || 0,   color: '#eab308' },
                    { icon: <FiCheckCircle />, label: 'Annotated', value: stats?.annotated_images || 0, color: '#22c55e' },
                    { icon: <FiStar />,  label: 'Finalized',       value: stats?.finalized_images || 0, color: '#8b5cf6' },
                    { icon: <FiUsers />, label: 'Annotators',      value: stats?.total_annotators || 0, color: '#06b6d4' },
                    { icon: <FiTarget />, label: 'Total Annotations', value: stats?.total_annotations || 0, color: '#fb923c' },
                  ].map(s => (
                    <div key={s.label} className="stat-card animate-fade-in">
                      <div style={{ color: s.color, marginBottom:'0.5rem', fontSize:'1.3rem' }}>{s.icon}</div>
                      <div className="stat-value" style={{ color: s.color }}>{s.value.toLocaleString()}</div>
                      <div className="stat-label">{s.label}</div>
                    </div>
                  ))}
                </div>
              </section>

              {/* ─── ADMIN VIEW ─── */}
              {isAdmin && (
                <>
                  {/* Annotators Table */}
                  <section style={{ marginBottom: '1.5rem' }}>
                    <h3 style={{ marginBottom: '0.75rem' }}><FiUsers style={{ verticalAlign: 'middle' }} /> Annotators</h3>
                    {annotators.length === 0 ? (
                      <div className="card" style={{ padding: '2rem', textAlign: 'center' }}>
                        <p className="text-muted">No annotators registered yet.</p>
                      </div>
                    ) : (
                      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                        <table style={styles.table}>
                          <thead>
                            <tr>
                              <th style={styles.th}>Annotator</th>
                              <th style={styles.th}>Email</th>
                              <th style={styles.th}>Annotations</th>
                              <th style={styles.th}>Correct</th>
                              <th style={styles.th}>Accuracy</th>
                              <th style={styles.th}>Trust Score</th>
                              <th style={styles.th}>Points</th>
                              <th style={styles.th}>Streak</th>
                              <th style={styles.th}>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {annotators.map(a => {
                              const accuracy = a.total_annotations > 0
                                ? Math.round((a.correct_annotations / a.total_annotations) * 100)
                                : 0;
                              const trustPct = Math.round((a.trust_score || 0.5) * 100);
                              return (
                                <tr key={a.username} style={styles.tr}>
                                  <td style={styles.td}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                      <div style={styles.avatarSmall}>{a.username[0].toUpperCase()}</div>
                                      <strong>{a.username}</strong>
                                    </div>
                                  </td>
                                  <td style={styles.td}><span className="text-muted">{a.email}</span></td>
                                  <td style={styles.td}>{a.total_annotations || 0}</td>
                                  <td style={styles.td}>{a.correct_annotations || 0}</td>
                                  <td style={styles.td}>
                                    <span style={{ color: accuracy >= 70 ? '#4ade80' : accuracy >= 40 ? '#eab308' : '#f87171', fontWeight: 700 }}>
                                      {accuracy}%
                                    </span>
                                  </td>
                                  <td style={styles.td}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                      <div style={{ ...styles.miniBar, width: 50 }}>
                                        <div style={{ ...styles.miniBarFill, width: `${trustPct}%`, background: trustPct >= 70 ? '#22c55e' : trustPct >= 40 ? '#eab308' : '#ef4444' }} />
                                      </div>
                                      <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{trustPct}%</span>
                                    </div>
                                  </td>
                                  <td style={styles.td}><span style={{ color: '#fb923c', fontWeight: 700 }}>{a.points || 0}</span></td>
                                  <td style={styles.td}>🔥 {a.daily_streak || 0}</td>
                                  <td style={styles.td}>
                                    <button
                                      className="btn btn-sm"
                                      style={{ background: 'rgba(139,92,246,0.15)', color: '#a78bfa', border: '1px solid rgba(139,92,246,0.3)', fontSize: '0.78rem' }}
                                      onClick={() => viewAnnotatorWork(a.username)}
                                    >
                                      <FiEye /> View Work
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {/* Annotator Work Modal */}
                  {selectedAnnotator && (
                    <section style={{ marginBottom: '1.5rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                        <h3>📋 Work by <span className="gradient-text">{selectedAnnotator}</span></h3>
                        <button className="btn btn-sm btn-secondary" onClick={() => setSelectedAnnotator(null)}>✕ Close</button>
                      </div>
                      {loadingWork ? (
                        <div className="card flex-center" style={{ padding:'2rem' }}><div className="spinner" /></div>
                      ) : annotatorWork.length === 0 ? (
                        <div className="card" style={{ padding:'2rem', textAlign:'center' }}>
                          <p className="text-muted">No annotations submitted yet by this annotator.</p>
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem' }}>
                          {annotatorWork.map((ann, idx) => (
                            <div key={idx} className="card" style={{ padding: '0.75rem' }}>
                              {ann.image_filename && (
                                <div style={{ position: 'relative', marginBottom: '0.5rem', borderRadius: 8, overflow: 'hidden' }}>
                                  <img
                                    src={`${API_URL}/images/${ann.image_filename}`}
                                    alt="Annotated"
                                    style={{ width: '100%', display: 'block' }}
                                  />
                                  {/* Bounding box overlays */}
                                  <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
                                    {(ann.boxes || []).map((box, bi) => {
                                      const colors = ['#f97316','#8b5cf6','#06b6d4','#22c55e','#eab308','#ef4444','#f472b6','#34d399'];
                                      const color = colors[bi % colors.length];
                                      // boxes stored as percentage or pixel coords — render as percentage of image
                                      const x = (box.x || 0) * 100;
                                      const y = (box.y || 0) * 100;
                                      const w = (box.width || box.w || 0) * 100;
                                      const h = (box.height || box.h || 0) * 100;
                                      return (
                                        <g key={bi}>
                                          <rect
                                            x={`${x}%`} y={`${y}%`}
                                            width={`${w}%`} height={`${h}%`}
                                            fill="none" stroke={color} strokeWidth="2"
                                          />
                                          <rect
                                            x={`${x}%`} y={`${Math.max(y - 4, 0)}%`}
                                            width={`${Math.max(w, 8)}%`} height="4.5%"
                                            fill={color} rx="2"
                                          />
                                          <text
                                            x={`${x + 0.5}%`} y={`${Math.max(y - 0.8, 3.5)}%`}
                                            fill="#fff" fontSize="10" fontWeight="700"
                                            fontFamily="system-ui"
                                          >
                                            {box.label || 'unknown'}
                                          </text>
                                        </g>
                                      );
                                    })}
                                  </svg>
                                </div>
                              )}
                              <div style={{ fontSize: '0.82rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                                  <span className="text-muted">Boxes drawn:</span>
                                  <strong>{ann.box_count || 0}</strong>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                                  <span className="text-muted">Labels:</span>
                                  <span style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                    {(ann.labels || []).map((l, li) => {
                                      const colors = ['#f97316','#8b5cf6','#06b6d4','#22c55e','#eab308'];
                                      return (
                                        <span key={li} style={{
                                          background: `${colors[li % colors.length]}22`,
                                          color: colors[li % colors.length],
                                          border: `1px solid ${colors[li % colors.length]}44`,
                                          borderRadius: 6, padding: '0.1rem 0.4rem', fontSize: '0.75rem',
                                        }}>{l}</span>
                                      );
                                    })}
                                  </span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                  <span className="text-muted">Submitted:</span>
                                  <span>{ann.submitted_at ? new Date(ann.submitted_at).toLocaleDateString() : '—'}</span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  )}

                  {/* Analytics Summary */}
                  {analytics && (
                    <section>
                      <h3 style={{ marginBottom: '0.75rem' }}>📊 Annotation Quality</h3>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
                        <div className="card" style={{ textAlign: 'center', padding:'1.25rem' }}>
                          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#22c55e' }}>
                            {analytics.annotation_stats?.total_annotated_images || 0}
                          </div>
                          <div className="text-muted" style={{ fontSize: '0.82rem' }}>Images Annotated</div>
                        </div>
                        <div className="card" style={{ textAlign: 'center', padding:'1.25rem' }}>
                          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#06b6d4' }}>
                            {(analytics.annotation_stats?.avg_annotators || 0).toFixed(1)}
                          </div>
                          <div className="text-muted" style={{ fontSize: '0.82rem' }}>Avg Annotators/Image</div>
                        </div>
                        <div className="card" style={{ textAlign: 'center', padding:'1.25rem' }}>
                          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#fb923c' }}>
                            {(analytics.annotation_stats?.avg_boxes_per_image || 0).toFixed(1)}
                          </div>
                          <div className="text-muted" style={{ fontSize: '0.82rem' }}>Avg Boxes/Image</div>
                        </div>
                        <div className="card" style={{ textAlign: 'center', padding:'1.25rem' }}>
                          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#8b5cf6' }}>
                            {stats?.finalized_images || 0}
                          </div>
                          <div className="text-muted" style={{ fontSize: '0.82rem' }}>Finalized (Labeled)</div>
                        </div>
                      </div>
                    </section>
                  )}
                </>
              )}

              {/* ─── ANNOTATOR VIEW ─── */}
              {!isAdmin && (
                <div style={styles.twoCol}>
                  {/* Profile card */}
                  <div className="card">
                    <h3 style={{ marginBottom: '1rem' }}>Your Profile</h3>
                    <div style={styles.profileAvatar}>{profile?.username?.[0]?.toUpperCase()}</div>
                    <h4 style={{ textAlign:'center', marginBottom:'0.25rem' }}>{profile?.username}</h4>
                    <p style={{ textAlign:'center', color:'#94a3b8', fontSize:'0.85rem', marginBottom:'1.25rem' }}>{profile?.email}</p>

                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.75rem', marginBottom:'1rem' }}>
                      {[
                        { label: '🏆 Points',      value: (profile?.points || 0).toLocaleString() },
                        { label: '🔥 Streak',      value: `${profile?.daily_streak || 0} days` },
                        { label: '✅ Correct',     value: profile?.correct_annotations || 0 },
                        { label: '📝 Total',       value: profile?.total_annotations || 0 },
                      ].map(s => (
                        <div key={s.label} style={styles.miniStat}>
                          <div style={{ fontSize:'0.75rem', color:'#94a3b8' }}>{s.label}</div>
                          <div style={{ fontWeight:700, fontSize:'1.1rem' }}>{s.value}</div>
                        </div>
                      ))}
                    </div>

                    {/* Trust Score */}
                    <div style={{ marginBottom:'0.5rem' }}>
                      <div style={{ display:'flex', justifyContent:'space-between', marginBottom:'0.4rem' }}>
                        <span style={{ fontSize:'0.85rem', color:'#94a3b8' }}>Trust Score</span>
                        <span style={{ fontWeight:700, color: (profile?.trust_score || 0.5) >= 0.7 ? '#22c55e' : (profile?.trust_score || 0.5) >= 0.4 ? '#eab308' : '#ef4444' }}>
                          {Math.round((profile?.trust_score || 0.5) * 100)}%
                        </span>
                      </div>
                      <div className="progress-bar">
                        <div className="progress-bar-fill" style={{ width:`${Math.round((profile?.trust_score || 0.5) * 100)}%` }} />
                      </div>
                    </div>

                    {/* Badges */}
                    {profile?.badges?.length > 0 && (
                      <div style={{ marginTop:'1rem' }}>
                        <p style={{ fontSize:'0.8rem', color:'#94a3b8', marginBottom:'0.4rem' }}>Badges</p>
                        <div style={{ display:'flex', flexWrap:'wrap', gap:'0.4rem' }}>
                          {profile.badges.map((b, i) => (
                            <span key={i} title={b.description || b.name} style={styles.badge}>
                              {b.icon || '🏅'} {b.name || b.key}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Daily challenge + quick tips */}
                  <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
                    {/* Daily Challenge */}
                    <div className="card animate-glow">
                      <div style={{ display:'flex', alignItems:'center', gap:'0.5rem', marginBottom:'1rem' }}>
                        <span style={{ fontSize:'1.5rem' }}>🎯</span>
                        <h3 style={{ margin:0 }}>Daily Challenge</h3>
                        {challenge?.completed && <span className="badge badge-green">✅ Done!</span>}
                      </div>
                      <p style={{ color:'#94a3b8', fontSize:'0.88rem', marginBottom:'0.75rem' }}>
                        Annotate {challenge?.target || 5} images today and earn{' '}
                        <strong style={{ color:'#fb923c' }}>+{challenge?.reward_points || 20} bonus points</strong>!
                      </p>
                      <div style={{ display:'flex', justifyContent:'space-between', marginBottom:'0.5rem', fontSize:'0.85rem' }}>
                        <span className="text-muted">{challenge?.current || 0} / {challenge?.target || 5} annotated</span>
                        <span style={{ fontWeight:600, color: challengePct >= 100 ? '#22c55e':'#f97316' }}>{challengePct}%</span>
                      </div>
                      <div className="progress-bar" style={{ height:10 }}>
                        <div className="progress-bar-fill" style={{ width:`${Math.min(challengePct,100)}%` }} />
                      </div>
                      {!challenge?.completed && (
                        <button className="btn btn-primary btn-full mt-2" onClick={() => router.push('/annotate')} id="daily-challenge-btn">
                          <FiZap /> Annotate Now
                        </button>
                      )}
                    </div>

                    {/* Scoring guide */}
                    <div className="card">
                      <h4 style={{ marginBottom:'0.75rem' }}>⚡ How Points Work</h4>
                      <div style={{ display:'flex', flexDirection:'column', gap:'0.5rem' }}>
                        {[
                          { emoji:'✅', label:'Submit annotation',      pts:'+10' },
                          { emoji:'🎯', label:'Matches majority vote',  pts:'+15' },
                          { emoji:'🔥', label:'Daily challenge bonus',  pts:'+20' },
                          { emoji:'❌', label:'Conflicts with majority', pts:'-5'  },
                        ].map(r => (
                          <div key={r.label} style={{ display:'flex', justifyContent:'space-between', fontSize:'0.85rem' }}>
                            <span>{r.emoji} {r.label}</span>
                            <span style={{ fontWeight:700, color: r.pts.startsWith('+') ? '#4ade80':'#f87171' }}>{r.pts}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </>
  );
}

const styles = {
  header: {
    display:'flex', justifyContent:'space-between', alignItems:'flex-start',
    flexWrap:'wrap', gap:'1rem', marginBottom:'2rem',
  },
  twoCol: { display:'grid', gridTemplateColumns:'1fr 1fr', gap:'1rem', alignItems:'start' },
  profileAvatar: {
    width:72, height:72, borderRadius:'50%',
    background:'linear-gradient(135deg,#f97316,#8b5cf6)',
    display:'flex', alignItems:'center', justifyContent:'center',
    fontWeight:900, fontSize:'2rem', margin:'0 auto 0.75rem',
  },
  miniStat: {
    background:'rgba(255,255,255,0.04)', borderRadius:10,
    padding:'0.75rem', textAlign:'center',
  },
  badge: {
    background:'rgba(249,115,22,0.12)', color:'#fb923c',
    border:'1px solid rgba(249,115,22,0.25)', borderRadius:'100px',
    padding:'0.2rem 0.6rem', fontSize:'0.78rem',
  },
  // Admin table styles
  table: {
    width:'100%', borderCollapse:'collapse', fontSize:'0.85rem',
  },
  th: {
    padding:'0.75rem 1rem', textAlign:'left', fontSize:'0.75rem',
    textTransform:'uppercase', letterSpacing:'0.05em', color:'#94a3b8',
    borderBottom:'1px solid rgba(255,255,255,0.08)',
    background:'rgba(255,255,255,0.02)',
  },
  td: {
    padding:'0.65rem 1rem', borderBottom:'1px solid rgba(255,255,255,0.05)',
  },
  tr: {
    transition: 'background 0.15s',
  },
  avatarSmall: {
    width:28, height:28, borderRadius:'50%',
    background:'linear-gradient(135deg,#f97316,#8b5cf6)',
    display:'flex', alignItems:'center', justifyContent:'center',
    fontWeight:800, fontSize:'0.75rem', flexShrink:0,
  },
  miniBar: {
    height:6, borderRadius:3, background:'rgba(255,255,255,0.08)', overflow:'hidden',
  },
  miniBarFill: {
    height:'100%', borderRadius:3, transition:'width 0.3s',
  },
};
