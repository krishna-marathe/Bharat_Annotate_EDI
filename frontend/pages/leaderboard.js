/**
 * leaderboard.js - Annotator leaderboard page for VisionForge AI
 */
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Navbar from '../components/Navbar';
import api, { isLoggedIn } from '../utils/api';
import toast from 'react-hot-toast';

export default function Leaderboard() {
  const router = useRouter();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoggedIn()) { router.push('/'); return; }
    api.get('/api/leaderboard?limit=50')
      .then(r => setUsers(r.data.leaderboard || []))
      .catch(() => toast.error('Could not load leaderboard'))
      .finally(() => setLoading(false));
  }, []);

  const medals = ['🥇', '🥈', '🥉'];

  return (
    <>
      <Head><title>Leaderboard – VisionForge AI</title></Head>
      <div className="page-wrapper">
        <Navbar />
        <main className="main-content">
          <div style={{ marginBottom:'2rem' }}>
            <h1>🏆 Leaderboard</h1>
            <p className="text-muted mt-1">Top annotators ranked by points. Keep annotating to climb the ranks!</p>
          </div>

          {loading ? (
            <div className="flex-center" style={{ height:300 }}><div className="spinner" /></div>
          ) : (
            <div className="card animate-fade-in" style={{ padding:0, overflow:'hidden' }}>
              {/* Top 3 podium */}
              {users.length >= 3 && (
                <div style={styles.podium}>
                  {[users[1], users[0], users[2]].map((u, i) => {
                    const rank = i === 1 ? 1 : i === 0 ? 2 : 3;
                    const heights = [80, 110, 65];
                    return u ? (
                      <div key={u._id} style={{ ...styles.podiumItem, height: heights[i] + 80 }}>
                        <div style={styles.podiumAvatar}>{u.username[0].toUpperCase()}</div>
                        <div style={{ fontWeight:700, fontSize:'0.9rem' }}>{u.username}</div>
                        <div style={{ fontSize:'0.8rem', color:'#94a3b8' }}>{u.points?.toLocaleString()} pts</div>
                        <div style={{ ...styles.podiumBase, height: heights[i], background: rank === 1 ? '#f97316' : rank === 2 ? '#94a3b8' : '#cd7f32' }}>
                          <span style={{ fontSize:'1.8rem' }}>{medals[rank-1]}</span>
                          <span style={{ fontSize:'0.8rem', fontWeight:700 }}>#{rank}</span>
                        </div>
                      </div>
                    ) : null;
                  })}
                </div>
              )}

              {/* Full table */}
              <div style={{ padding:'1rem' }}>
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Annotator</th>
                        <th>Points</th>
                        <th>Trust Score</th>
                        <th>Annotations</th>
                        <th>Streak</th>
                        <th>Badges</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u, i) => (
                        <tr key={u._id}>
                          <td>
                            <span style={{ fontWeight:700, fontSize:'1.1rem' }}>
                              {i < 3 ? medals[i] : `#${i+1}`}
                            </span>
                          </td>
                          <td>
                            <div style={{ display:'flex', alignItems:'center', gap:'0.6rem' }}>
                              <div style={{ width:32, height:32, borderRadius:'50%', background:'linear-gradient(135deg,#f97316,#8b5cf6)', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontSize:'0.85rem' }}>
                                {u.username[0].toUpperCase()}
                              </div>
                              <span style={{ fontWeight:600 }}>{u.username}</span>
                            </div>
                          </td>
                          <td>
                            <span style={{ fontWeight:800, color:'#fb923c', fontSize:'1.05rem' }}>
                              {(u.points || 0).toLocaleString()}
                            </span>
                          </td>
                          <td>
                            <div style={{ display:'flex', alignItems:'center', gap:'0.5rem' }}>
                              <div style={{ width:60, height:6, background:'#1a1a26', borderRadius:100, overflow:'hidden' }}>
                                <div style={{ height:'100%', width:`${Math.round((u.trust_score||0.5)*100)}%`, background:'linear-gradient(90deg,#f97316,#8b5cf6)', borderRadius:100 }} />
                              </div>
                              <span style={{ fontSize:'0.82rem', fontWeight:600, color: (u.trust_score||0.5)>=0.7 ? '#4ade80' : '#eab308' }}>
                                {Math.round((u.trust_score||0.5)*100)}%
                              </span>
                            </div>
                          </td>
                          <td>{(u.total_annotations || 0).toLocaleString()}</td>
                          <td>🔥 {u.daily_streak || 0} days</td>
                          <td>
                            <div style={{ display:'flex', gap:'0.2rem', flexWrap:'wrap' }}>
                              {(u.badges || []).slice(0,4).map((b, bi) => (
                                <span key={bi} title={b.name} style={{ fontSize:'1.1rem', cursor:'default' }}>{b.icon || '🏅'}</span>
                              ))}
                              {(u.badges || []).length > 4 && <span style={{ fontSize:'0.75rem', color:'#94a3b8' }}>+{u.badges.length-4}</span>}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </>
  );
}

const styles = {
  podium: {
    display:'flex', justifyContent:'center', alignItems:'flex-end', gap:'0.5rem',
    background:'linear-gradient(180deg,rgba(249,115,22,0.08) 0%,transparent 100%)',
    padding:'2rem 1rem 0', borderBottom:'1px solid rgba(255,255,255,0.06)',
  },
  podiumItem: { display:'flex', flexDirection:'column', alignItems:'center', gap:'0.4rem', minWidth:120 },
  podiumAvatar: {
    width:52, height:52, borderRadius:'50%',
    background:'linear-gradient(135deg,#f97316,#8b5cf6)',
    display:'flex', alignItems:'center', justifyContent:'center',
    fontWeight:900, fontSize:'1.25rem',
  },
  podiumBase: {
    width:'100%', borderRadius:'8px 8px 0 0',
    display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'0.2rem',
    marginTop:'auto',
  },
};
