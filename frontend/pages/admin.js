/**
 * admin.js - Admin panel for VisionForge AI
 * Admin can: view all images, monitor annotation quality, manage users.
 */
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Navbar from '../components/Navbar';
import api, { getUser, isLoggedIn } from '../utils/api';
import toast from 'react-hot-toast';
import { FiTrash2, FiUsers, FiImage, FiBarChart2, FiRefreshCw, FiUpload } from 'react-icons/fi';

export default function AdminPage() {
  const router = useRouter();
  const [tab, setTab] = useState('images');      // 'images' | 'users' | 'analytics'
  const [images, setImages] = useState([]);
  const [users, setUsers] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    if (!isLoggedIn()) { router.push('/'); return; }
    const u = getUser();
    if (u?.role !== 'admin') { router.push('/dashboard'); return; }
    fetchTab(tab);
  }, []);

  async function fetchTab(t) {
    setLoading(true);
    try {
      if (t === 'images') {
        const res = await api.get('/api/admin/images', { params: { limit: 100, status: statusFilter || undefined } });
        setImages(res.data.images || []);
      } else if (t === 'users') {
        const res = await api.get('/api/admin/users');
        setUsers(res.data.users || []);
      } else if (t === 'analytics') {
        const res = await api.get('/api/admin/analytics');
        setAnalytics(res.data);
      }
    } catch (e) {
      toast.error('Failed to load data: ' + (e.response?.data?.detail || e.message));
    } finally {
      setLoading(false);
    }
  }

  function switchTab(t) {
    setTab(t);
    fetchTab(t);
  }

  async function deleteImage(id) {
    if (!confirm('Delete this image and all its annotations?')) return;
    try {
      await api.delete(`/api/admin/images/${id}`);
      toast.success('Image deleted');
      setImages(prev => prev.filter(i => i._id !== id));
    } catch { toast.error('Delete failed'); }
  }

  async function changeRole(username, role) {
    try {
      await api.put(`/api/admin/users/${username}/role`, null, { params: { role } });
      toast.success(`${username} role → ${role}`);
      fetchTab('users');
    } catch { toast.error('Role change failed'); }
  }

  async function handleBulkUpload(e) {
    const files = e.target.files;
    if (!files || !files.length) return;
    setUploading(true);
    const fd = new FormData();
    for (const f of files) fd.append('files', f);
    try {
      const res = await api.post('/api/images/upload', fd);
      toast.success(`Uploaded ${res.data.uploaded} image(s)!`);
      fetchTab('images');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  const diffColor = { easy: '#22c55e', medium: '#06b6d4', hard: '#f97316' };
  const statusColor = { pending: '#eab308', in_progress: '#06b6d4', annotated: '#8b5cf6', final: '#22c55e' };

  return (
    <>
      <Head><title>Admin Panel – VisionForge AI</title></Head>
      <div className="page-wrapper">
        <Navbar />
        <main className="main-content">
          <div style={styles.header}>
            <div>
              <h1>⚙️ Admin Panel</h1>
              <p className="text-muted mt-1">Manage dataset, monitor quality, view analytics.</p>
            </div>
            <div style={{ display:'flex', gap:'0.75rem' }}>
              <label style={{ cursor:'pointer' }}>
                <input type="file" multiple accept="image/*" onChange={handleBulkUpload} style={{ display:'none' }} />
                <div className="btn btn-primary" id="admin-upload-btn">
                  {uploading ? <span className="spinner" style={{width:16,height:16,borderWidth:2}} /> : <FiUpload />}
                  {uploading ? 'Uploading…' : 'Upload Dataset'}
                </div>
              </label>
              <button className="btn btn-secondary" onClick={() => fetchTab(tab)} id="admin-refresh-btn">
                <FiRefreshCw /> Refresh
              </button>
            </div>
          </div>

          {/* Tab bar */}
          <div style={styles.tabs}>
            {[
              { key:'images',    label:'Images',    icon:<FiImage /> },
              { key:'users',     label:'Users',     icon:<FiUsers /> },
              { key:'analytics', label:'Analytics', icon:<FiBarChart2 /> },
            ].map(t => (
              <button
                key={t.key}
                onClick={() => switchTab(t.key)}
                style={{ ...styles.tab, ...(tab === t.key ? styles.tabActive : {}) }}
                id={`admin-tab-${t.key}`}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex-center" style={{ height:300 }}><div className="spinner" /></div>
          ) : (
            <div className="animate-fade-in">
              {/* ── IMAGES TAB ── */}
              {tab === 'images' && (
                <div className="card" style={{ padding:0, overflow:'hidden' }}>
                  <div style={{ padding:'1rem 1.25rem', borderBottom:'1px solid rgba(255,255,255,0.06)', display:'flex', gap:'0.5rem', flexWrap:'wrap', alignItems:'center' }}>
                    <span style={{ fontWeight:600 }}>Filter:</span>
                    {['', 'pending', 'in_progress', 'annotated', 'final'].map(s => (
                      <button
                        key={s}
                        onClick={() => { setStatusFilter(s); fetchTab('images'); }}
                        className="btn btn-sm"
                        style={{ background: statusFilter===s ? 'rgba(249,115,22,0.2)':'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', color: statusFilter===s?'#fb923c':'#94a3b8' }}
                      >
                        {s || 'All'}
                      </button>
                    ))}
                    <span style={{ marginLeft:'auto', color:'#94a3b8', fontSize:'0.85rem' }}>{images.length} images</span>
                  </div>
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Filename</th>
                          <th>Status</th>
                          <th>Difficulty</th>
                          <th>Annotations</th>
                          <th>Uploaded By</th>
                          <th>Uploaded</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {images.map(img => (
                          <tr key={img._id}>
                            <td>
                              <span style={{ fontSize:'0.82rem', fontFamily:'monospace', color:'#94a3b8' }}>
                                {img.original_name || img.filename}
                              </span>
                            </td>
                            <td>
                              <span className="badge" style={{ background:`${statusColor[img.status]}22`, color:statusColor[img.status]||'#94a3b8', border:`1px solid ${statusColor[img.status]}44` }}>
                                {img.status}
                              </span>
                            </td>
                            <td>
                              <span style={{ fontWeight:600, color:diffColor[img.difficulty]||'#94a3b8' }}>
                                {img.difficulty}
                              </span>
                            </td>
                            <td><span style={{ fontWeight:700 }}>{img.annotation_count || 0}</span> / 3</td>
                            <td>{img.uploaded_by}</td>
                            <td style={{ fontSize:'0.8rem', color:'#94a3b8' }}>
                              {img.uploaded_at ? new Date(img.uploaded_at).toLocaleDateString('en-IN') : '—'}
                            </td>
                            <td>
                              <button
                                onClick={() => deleteImage(img._id)}
                                className="btn btn-sm btn-danger"
                                title="Delete image"
                              >
                                <FiTrash2 />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {images.length === 0 && (
                      <div style={{ textAlign:'center', padding:'3rem', color:'#475569' }}>
                        No images found. Upload some to get started!
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── USERS TAB ── */}
              {tab === 'users' && (
                <div className="card" style={{ padding:0, overflow:'hidden' }}>
                  <div style={{ padding:'1rem 1.25rem', borderBottom:'1px solid rgba(255,255,255,0.06)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                    <span style={{ fontWeight:600 }}>{users.length} registered users</span>
                  </div>
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>User</th>
                          <th>Role</th>
                          <th>Points</th>
                          <th>Trust Score</th>
                          <th>Annotations</th>
                          <th>Badges</th>
                          <th>Change Role</th>
                        </tr>
                      </thead>
                      <tbody>
                        {users.map(u => (
                          <tr key={u._id}>
                            <td>
                              <div style={{ display:'flex', alignItems:'center', gap:'0.6rem' }}>
                                <div style={{ width:30,height:30,borderRadius:'50%',background:'linear-gradient(135deg,#f97316,#8b5cf6)',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:'0.8rem' }}>
                                  {u.username[0].toUpperCase()}
                                </div>
                                <div>
                                  <div style={{ fontWeight:600, fontSize:'0.9rem' }}>{u.username}</div>
                                  <div style={{ fontSize:'0.75rem', color:'#94a3b8' }}>{u.email}</div>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className={`badge badge-${u.role==='admin'?'orange':'cyan'}`}>{u.role}</span>
                            </td>
                            <td style={{ fontWeight:700, color:'#fb923c' }}>{(u.points||0).toLocaleString()}</td>
                            <td>
                              <span style={{ color:(u.trust_score||0.5)>=0.7?'#4ade80':'#eab308', fontWeight:600 }}>
                                {Math.round((u.trust_score||0.5)*100)}%
                              </span>
                            </td>
                            <td>{u.total_annotations||0}</td>
                            <td>
                              {(u.badges||[]).slice(0,4).map((b,i) => (
                                <span key={i} title={b.name} style={{ fontSize:'1rem', marginRight:2 }}>{b.icon||'🏅'}</span>
                              ))}
                            </td>
                            <td>
                              <select
                                value={u.role}
                                onChange={e => changeRole(u.username, e.target.value)}
                                className="form-select"
                                style={{ fontSize:'0.82rem', padding:'0.25rem 0.5rem', width:'auto' }}
                              >
                                <option value="annotator">Annotator</option>
                                <option value="admin">Admin</option>
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ── ANALYTICS TAB ── */}
              {tab === 'analytics' && analytics && (
                <div style={{ display:'flex', flexDirection:'column', gap:'1.25rem' }}>
                  <div className="stat-grid stagger">
                    {[
                      { label:'Avg Annotators per Image', value:(analytics.annotation_stats?.avg_annotators||0).toFixed(1), color:'#f97316' },
                      { label:'Avg Boxes per Image',      value:(analytics.annotation_stats?.avg_boxes_per_image||0).toFixed(1), color:'#8b5cf6' },
                      { label:'Total Annotated Images',   value:(analytics.annotation_stats?.total_annotated_images||0), color:'#22c55e' },
                    ].map(s => (
                      <div key={s.label} className="stat-card">
                        <div className="stat-value" style={{ color:s.color }}>{s.value}</div>
                        <div className="stat-label">{s.label}</div>
                      </div>
                    ))}
                  </div>

                  <div className="card">
                    <h3 style={{ marginBottom:'1rem' }}>🏆 Top Annotators by Accuracy</h3>
                    <div className="table-wrapper">
                      <table className="data-table">
                        <thead>
                          <tr><th>Username</th><th>Trust Score</th><th>Total Annotations</th><th>Points</th></tr>
                        </thead>
                        <tbody>
                          {(analytics.top_annotators||[]).map((u,i) => (
                            <tr key={i}>
                              <td style={{ fontWeight:600 }}>{u.username}</td>
                              <td>
                                <div style={{ display:'flex', alignItems:'center', gap:'0.5rem' }}>
                                  <div style={{ width:80, height:6, background:'#1a1a26', borderRadius:100, overflow:'hidden' }}>
                                    <div style={{ height:'100%', width:`${Math.round(u.trust_score*100)}%`, background:'linear-gradient(90deg,#f97316,#8b5cf6)', borderRadius:100 }} />
                                  </div>
                                  <span style={{ fontWeight:600, color:u.trust_score>=0.7?'#4ade80':'#eab308' }}>
                                    {Math.round(u.trust_score*100)}%
                                  </span>
                                </div>
                              </td>
                              <td>{u.total_annotations}</td>
                              <td style={{ color:'#fb923c', fontWeight:700 }}>{u.points}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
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
  header: { display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:'1rem', marginBottom:'1.5rem' },
  tabs: { display:'flex', gap:'0.4rem', marginBottom:'1.25rem', flexWrap:'wrap' },
  tab: {
    display:'flex', alignItems:'center', gap:'0.4rem',
    padding:'0.55rem 1.1rem', borderRadius:10,
    background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)',
    color:'#94a3b8', cursor:'pointer', fontSize:'0.9rem', fontFamily:'inherit', fontWeight:500,
    transition:'all 0.2s',
  },
  tabActive: { background:'rgba(249,115,22,0.15)', border:'1px solid rgba(249,115,22,0.3)', color:'#fb923c' },
};
