/**
 * annotate.js - Core annotation interface page for VisionForge AI
 * Features: AI-suggested boxes, canvas drawing, label editing, submission.
 */
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Navbar from '../components/Navbar';
import BoundingBoxCanvas from '../components/BoundingBoxCanvas';
import api, { getUser, isLoggedIn } from '../utils/api';
import { useLanguage } from '../context/LanguageContext';
import toast from 'react-hot-toast';
import { FiSkipForward, FiSend, FiCpu, FiInfo } from 'react-icons/fi';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export default function AnnotatePage() {
  const router = useRouter();
  const { lang, t } = useLanguage();

  const [task, setTask] = useState(null);
  const [boxes, setBoxes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState(null);
  const [aiAssisted, setAiAssisted] = useState(false);

  useEffect(() => {
    if (!isLoggedIn()) { router.push('/'); return; }
    fetchNextTask();
  }, []);

  async function fetchNextTask() {
    setLoading(true);
    setSubmitted(false);
    setResult(null);
    setBoxes([]);
    try {
      const res = await api.get(`/api/tasks/next?lang=${lang}`);
      setTask(res.data);
    } catch (e) {
      toast.error('Could not load task');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit() {
    if (boxes.length === 0) {
      toast.error('Please draw at least one bounding box before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/api/annotations/submit', {
        image_id: task.image._id,
        boxes,
        ai_assisted: aiAssisted,
        language: lang,
      });
      setResult(res.data);
      setSubmitted(true);
      toast.success(`+${res.data.points_earned} points earned! 🎉`);

      // Show new badges
      if (res.data.new_badges?.length > 0) {
        res.data.new_badges.forEach(b => toast(`🏅 New badge: ${b.icon} ${b.name}!`, { duration: 4000 }));
      }
    } catch (err) {
      const msg = err.response?.data?.detail || 'Submission failed';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  const imageUrl = task?.image?.filename
    ? `${API_URL}/images/${task.image.filename}`
    : null;

  if (loading) {
    return (
      <div className="page-wrapper">
        <Navbar />
        <div className="flex-center" style={{ flex:1 }}>
          <div className="spinner" />
        </div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Annotate – VisionForge AI</title>
      </Head>
      <div className="page-wrapper">
        <Navbar />
        <main className="main-content">
          {/* Header */}
          <div style={styles.header}>
            <div>
              <h2>🖼️ Annotate Image</h2>
              <p className="text-muted" style={{ fontSize:'0.88rem' }}>
                Draw boxes around objects and select the correct label.
              </p>
            </div>
            <button onClick={fetchNextTask} className="btn btn-secondary" id="skip-btn">
              <FiSkipForward /> Skip
            </button>
          </div>

          {/* No task available */}
          {!task?.image ? (
            <div className="card text-center" style={{ padding:'4rem', marginTop:'2rem' }}>
              <div style={{ fontSize:'4rem', marginBottom:'1rem' }}>🎉</div>
              <h3>All caught up!</h3>
              <p className="text-muted mt-1">No tasks available right now. Check back later or upload new images.</p>
              <button className="btn btn-primary mt-3" onClick={() => router.push('/dashboard')} id="back-to-dashboard">
                Back to Dashboard
              </button>
            </div>
          ) : (
            <div className="animate-fade-in">
              {/* Task info bar */}
              <div style={styles.infoBar}>
                <div style={styles.infoItem}>
                  <span className="text-muted" style={{ fontSize:'0.78rem', textTransform:'uppercase', letterSpacing:'0.06em' }}>Difficulty</span>
                  <span className={`badge badge-${task.image.difficulty === 'hard' ? 'orange' : task.image.difficulty === 'medium' ? 'cyan' : 'green'}`}>
                    {task.image.difficulty?.toUpperCase()}
                  </span>
                </div>
                <div style={styles.infoItem}>
                  <span className="text-muted" style={{ fontSize:'0.78rem', textTransform:'uppercase', letterSpacing:'0.06em' }}>Annotators</span>
                  <span style={{ fontWeight:600 }}>{task.image.annotation_count || 0} / 3 needed</span>
                </div>
                <div style={styles.infoItem}>
                  <span className="text-muted" style={{ fontSize:'0.78rem', textTransform:'uppercase', letterSpacing:'0.06em' }}>AI Suggestions</span>
                  <span style={{ fontWeight:600, color:'#fb923c' }}>
                    <FiCpu style={{ verticalAlign:'middle' }} /> {(task.ai_suggestions || []).length}
                  </span>
                </div>
              </div>

              {/* AI hint */}
              {task.ai_suggestions?.length > 0 && (
                <div style={styles.aiHint}>
                  <FiInfo style={{ flexShrink:0 }} />
                  <span>
                    <strong>AI Suggestions:</strong> Dashed orange boxes are AI-detected objects.
                    Click <strong>Accept</strong> to keep them, or draw your own boxes.
                    Using AI suggestions gives you the <em>ai_assisted</em> flag.
                  </span>
                </div>
              )}

              {/* Main Canvas */}
              <div style={{ marginTop:'1rem' }}>
                <BoundingBoxCanvas
                  imageUrl={imageUrl}
                  aiSuggestions={task.ai_suggestions || []}
                  onBoxesChange={(b) => {
                    setBoxes(b);
                    const hasAI = b.some(box => box.label_translated);
                    setAiAssisted(hasAI);
                  }}
                />
              </div>

              {/* Submit area */}
              {!submitted ? (
                <div style={styles.submitRow}>
                  <div style={{ fontSize:'0.85rem', color:'#94a3b8' }}>
                    {boxes.length > 0
                      ? `✅ ${boxes.length} box${boxes.length > 1 ? 'es' : ''} ready`
                      : '⚠️ No boxes yet. Draw on the image above.'}
                  </div>
                  <button
                    className="btn btn-primary btn-lg"
                    onClick={handleSubmit}
                    disabled={submitting || boxes.length === 0}
                    id="submit-annotation-btn"
                  >
                    {submitting ? <span className="spinner" style={{width:18,height:18,borderWidth:2}} /> : <FiSend />}
                    {submitting ? 'Submitting…' : 'Submit Annotation'}
                  </button>
                </div>
              ) : (
                // Result card
                <div className="card animate-fade-in" style={{ marginTop:'1.5rem', borderColor:'rgba(34,197,94,0.3)' }}>
                  <h3 style={{ color:'#4ade80', marginBottom:'0.75rem' }}>✅ Annotation Submitted!</h3>

                  <div style={styles.resultGrid}>
                    <div style={styles.resultStat}>
                      <div style={{ color:'#fb923c', fontSize:'2rem', fontWeight:800 }}>+{result?.points_earned || 10}</div>
                      <div className="text-muted" style={{ fontSize:'0.78rem' }}>Points Earned</div>
                    </div>
                    <div style={styles.resultStat}>
                      <div style={{ fontSize:'2rem', fontWeight:800 }}>🔥 {result?.streak || 0}</div>
                      <div className="text-muted" style={{ fontSize:'0.78rem' }}>Day Streak</div>
                    </div>
                    {result?.daily_challenge && (
                      <div style={styles.resultStat}>
                        <div style={{ fontSize:'1.8rem', fontWeight:800 }}>
                          {result.daily_challenge.current}/{result.daily_challenge.target}
                        </div>
                        <div className="text-muted" style={{ fontSize:'0.78rem' }}>Daily Challenge</div>
                      </div>
                    )}
                  </div>

                  {result?.voting_result && (
                    <div style={styles.votingResult}>
                      <strong>Voting Result:</strong>{' '}
                      <span className={`badge badge-${result.voting_result.status === 'finalized' ? 'green' : 'cyan'}`}>
                        {result.voting_result.status?.toUpperCase()}
                      </span>
                      {result.voting_result.accepted_boxes?.length > 0 && (
                        <span className="text-muted" style={{ marginLeft:'0.5rem', fontSize:'0.85rem' }}>
                          {result.voting_result.accepted_boxes.length} labels finalized
                        </span>
                      )}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginTop: '0.75rem' }}>
                    <button className="btn btn-primary" onClick={fetchNextTask} id="next-task-btn">
                      <FiSkipForward /> Next Task
                    </button>
                    <span className="text-muted" style={{ fontSize: '0.82rem' }}>
                      Auto-loading next task in a moment…
                    </span>
                  </div>
                  <AutoNextTask onNext={fetchNextTask} />
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </>
  );
}

// Auto-advance component: loads next task after a delay
function AutoNextTask({ onNext }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onNext();
    }, 4000); // 4 seconds to review results
    return () => clearTimeout(timer);
  }, []);
  return null;
}

const styles = {
  header: { display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:'1rem', marginBottom:'1.25rem' },
  infoBar: {
    display:'flex', gap:'1.5rem', flexWrap:'wrap',
    background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)',
    borderRadius:12, padding:'0.75rem 1.25rem', marginBottom:'0.75rem',
  },
  infoItem: { display:'flex', flexDirection:'column', gap:'0.2rem' },
  aiHint: {
    display:'flex', alignItems:'flex-start', gap:'0.5rem',
    background:'rgba(249,115,22,0.08)', border:'1px solid rgba(249,115,22,0.2)',
    borderRadius:10, padding:'0.75rem 1rem', fontSize:'0.85rem', color:'#fb923c',
  },
  submitRow: {
    display:'flex', justifyContent:'space-between', alignItems:'center',
    marginTop:'1.25rem', gap:'1rem', flexWrap:'wrap',
  },
  resultGrid: { display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(120px,1fr))', gap:'1rem', marginBottom:'1rem' },
  resultStat: { background:'rgba(255,255,255,0.04)', borderRadius:12, padding:'1rem', textAlign:'center' },
  votingResult: { padding:'0.75rem', background:'rgba(255,255,255,0.03)', borderRadius:10, marginTop:'0.5rem' },
};
