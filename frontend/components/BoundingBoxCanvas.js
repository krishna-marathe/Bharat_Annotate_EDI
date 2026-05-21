/**
 * BoundingBoxCanvas.js - Core annotation drawing component
 * 
 * Allows users to:
 *  - Draw bounding boxes by clicking and dragging on the image
 *  - Select a label from the dropdown for each box
 *  - Edit existing labels
 *  - Delete boxes
 *  - View AI-suggested boxes with confidence scores
 */
import { useRef, useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { FiTrash2, FiCheck, FiCpu } from 'react-icons/fi';

// All available label choices grouped by category
const LABEL_GROUPS = [
  {
    group: '👤 People',
    options: ['person', 'male', 'female', 'child', 'elderly', 'person_unknown'],
  },
  {
    group: '🚗 Vehicles',
    options: ['car', 'bicycle', 'motorcycle', 'scooter', 'bus', 'truck', 'autorickshaw', 'cart'],
  },
  {
    group: '🐾 Animals',
    options: ['dog', 'cat', 'cow', 'buffalo', 'goat', 'horse', 'bird'],
  },
  {
    group: '📦 Objects',
    options: ['chair', 'table', 'bottle', 'phone'],
  },
  {
    group: '🏠 Environment',
    options: ['tree', 'building', 'road', 'food_stall'],
  },
  {
    group: '❓ Other',
    options: ['unknown'],
  },
];

const COLORS = [
  '#f97316','#8b5cf6','#06b6d4','#22c55e','#eab308',
  '#ef4444','#f472b6','#34d399','#60a5fa','#fb923c',
];

function getColor(index) {
  return COLORS[index % COLORS.length];
}

export default function BoundingBoxCanvas({ imageUrl, aiSuggestions = [], onBoxesChange }) {
  const canvasRef = useRef(null);
  const imgRef = useRef(null);
  const containerRef = useRef(null);
  const { t, lang } = useLanguage();

  // Dynamically add AI-detected labels that aren't in the predefined groups
  const labelGroups = (() => {
    const allKnown = new Set(LABEL_GROUPS.flatMap(g => g.options));
    const aiLabels = (aiSuggestions || [])
      .map(s => s.label)
      .filter(l => l && !allKnown.has(l));
    const uniqueAiLabels = [...new Set(aiLabels)];
    if (uniqueAiLabels.length === 0) return LABEL_GROUPS;
    return [
      ...LABEL_GROUPS.slice(0, -1),  // all groups except "Other"
      { group: '🤖 AI Detected', options: uniqueAiLabels },
      LABEL_GROUPS[LABEL_GROUPS.length - 1],  // "Other" last
    ];
  })();

  const [boxes, setBoxes] = useState([]);    // User-drawn + accepted AI boxes
  const [drawing, setDrawing] = useState(false);
  const [startPos, setStartPos] = useState(null);
  const [currentRect, setCurrentRect] = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgDims, setImgDims] = useState({ w: 1, h: 1 });

  // Load AI suggestions as initial boxes (lighter style)
  useEffect(() => {
    if (aiSuggestions && aiSuggestions.length > 0) {
      const aiBoxes = aiSuggestions.map((s, i) => ({
        id: `ai-${i}`,
        x: s.x, y: s.y, w: s.w, h: s.h,
        label: s.label,
        label_translated: s.label_translated || t(s.label),
        confidence: s.confidence,
        isAI: true,
        accepted: false,
      }));
      setBoxes(aiBoxes);
    }
  }, [aiSuggestions]);

  // Notify parent whenever boxes change
  useEffect(() => {
    if (onBoxesChange) {
      const exportBoxes = boxes
        .filter(b => !b.isAI || b.accepted)  // only user-drawn or accepted AI
        .map(b => ({
          label: b.label,
          label_translated: b.label_translated || t(b.label),
          x: b.x, y: b.y, w: b.w, h: b.h,
        }));
      onBoxesChange(exportBoxes);
    }
  }, [boxes]);

  // Draw all boxes on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imgLoaded) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw committed boxes
    boxes.forEach((box, i) => {
      if (box.isAI && !box.accepted) {
        // AI suggestion: dashed style
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = 'rgba(249,115,22,0.7)';
        ctx.lineWidth = 1.5;
      } else {
        ctx.setLineDash([]);
        ctx.strokeStyle = getColor(i);
        ctx.lineWidth = selectedIdx === i ? 2.5 : 2;
      }
      ctx.strokeRect(box.x, box.y, box.w, box.h);

      // Fill with low opacity
      ctx.fillStyle = box.isAI && !box.accepted
        ? 'rgba(249,115,22,0.06)'
        : `${getColor(i)}18`;
      ctx.fillRect(box.x, box.y, box.w, box.h);

      // Label background and text
      const label = box.label_translated || t(box.label) || box.label;
      const confStr = box.isAI ? ` ${Math.round((box.confidence || 0) * 100)}%` : '';
      ctx.font = 'bold 12px Inter, sans-serif';
      const tw = ctx.measureText(label + confStr).width;

      ctx.fillStyle = box.isAI && !box.accepted ? 'rgba(249,115,22,0.85)' : getColor(i);
      ctx.fillRect(box.x, box.y - 20, tw + 12, 20);

      ctx.fillStyle = '#fff';
      ctx.setLineDash([]);
      ctx.fillText(label + confStr, box.x + 6, box.y - 5);
    });

    // Draw current (in-progress) box while dragging
    if (currentRect) {
      ctx.setLineDash([5, 3]);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(currentRect.x, currentRect.y, currentRect.w, currentRect.h);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(currentRect.x, currentRect.y, currentRect.w, currentRect.h);
    }
  }, [boxes, currentRect, selectedIdx, imgLoaded]);

  function getCanvasPos(e) {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  function onMouseDown(e) {
    e.preventDefault();
    const pos = getCanvasPos(e);

    // Check if clicking on existing box
    const clicked = boxes.findIndex(b => {
      return pos.x >= b.x && pos.x <= b.x + b.w &&
             pos.y >= b.y && pos.y <= b.y + b.h;
    });

    if (clicked >= 0) {
      setSelectedIdx(clicked);
      return;
    }

    // Start drawing new box
    setSelectedIdx(null);
    setDrawing(true);
    setStartPos(pos);
    setCurrentRect({ x: pos.x, y: pos.y, w: 0, h: 0 });
  }

  function onMouseMove(e) {
    if (!drawing || !startPos) return;
    e.preventDefault();
    const pos = getCanvasPos(e);
    const x = Math.min(pos.x, startPos.x);
    const y = Math.min(pos.y, startPos.y);
    const w = Math.abs(pos.x - startPos.x);
    const h = Math.abs(pos.y - startPos.y);
    setCurrentRect({ x, y, w, h });
  }

  function onMouseUp(e) {
    if (!drawing || !currentRect) return;
    setDrawing(false);

    // Discard tiny accidental clicks
    if (currentRect.w < 15 || currentRect.h < 15) {
      setCurrentRect(null);
      setStartPos(null);
      return;
    }

    const newBox = {
      id: `user-${Date.now()}`,
      ...currentRect,
      label: 'person',
      label_translated: t('person'),
      isAI: false,
      accepted: true,
    };

    setBoxes(prev => [...prev, newBox]);
    setSelectedIdx(boxes.length);
    setCurrentRect(null);
    setStartPos(null);
  }

  function deleteBox(idx) {
    setBoxes(prev => prev.filter((_, i) => i !== idx));
    setSelectedIdx(null);
  }

  function updateLabel(idx, label) {
    setBoxes(prev => prev.map((b, i) =>
      i === idx ? { ...b, label, label_translated: t(label), accepted: true, isAI: false } : b
    ));
  }

  function acceptAI(idx) {
    setBoxes(prev => prev.map((b, i) =>
      i === idx ? { ...b, accepted: true, isAI: false } : b
    ));
  }

  function handleImgLoad() {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;
    canvas.width = img.naturalWidth || img.width || 640;
    canvas.height = img.naturalHeight || img.height || 480;
    setImgDims({ w: canvas.width, h: canvas.height });
    setImgLoaded(true);
  }

  return (
    <div style={styles.wrapper}>
      {/* Canvas + image overlay */}
      <div ref={containerRef} style={styles.canvasContainer}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src={imageUrl}
          alt="Annotation target"
          style={styles.image}
          onLoad={handleImgLoad}
          draggable={false}
        />
        <canvas
          ref={canvasRef}
          style={styles.canvas}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
          onTouchStart={onMouseDown}
          onTouchMove={onMouseMove}
          onTouchEnd={onMouseUp}
        />
        {!imgLoaded && (
          <div style={styles.loading}>
            <div className="spinner" />
            <p style={{ marginTop: '1rem', color: '#94a3b8' }}>Loading image…</p>
          </div>
        )}
      </div>

      {/* Box list + label editors */}
      <div style={styles.panel}>
        <h4 style={{ marginBottom: '0.75rem', color: '#f1f5f9' }}>
          Annotations ({boxes.filter(b => !b.isAI || b.accepted).length})
        </h4>

        <div style={styles.hint}>
          <FiCpu style={{ flexShrink: 0 }} />
          <span>Click &amp; drag to draw boxes. Click an AI suggestion to accept it.</span>
        </div>

        {boxes.length === 0 && (
          <p style={{ color: '#475569', fontSize: '0.85rem', textAlign: 'center', padding: '2rem 0' }}>
            No boxes yet. Draw on the image to annotate.
          </p>
        )}

        {boxes.map((box, i) => (
          <div
            key={box.id || i}
            onClick={() => setSelectedIdx(i)}
            style={{
              ...styles.boxItem,
              ...(selectedIdx === i ? styles.boxItemActive : {}),
              ...(box.isAI && !box.accepted ? styles.boxItemAI : {}),
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
              <div style={{ width: 12, height: 12, borderRadius: 3, background: getColor(i), flexShrink: 0 }} />
              {box.isAI && !box.accepted && (
                <span style={styles.aiTag}><FiCpu size={11} /> AI Suggestion ({Math.round((box.confidence||0)*100)}%)</span>
              )}
            </div>

            {(() => {
              // Check if current label is a known label or custom
              const allKnownLabels = labelGroups.flatMap(g => g.options);
              const isCustom = box.label && !allKnownLabels.includes(box.label);
              const selectValue = isCustom ? '__custom__' : box.label;

              return (
                <>
                  <select
                    value={selectValue}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '__custom__') {
                        // Don't change the label yet, just show the input
                        updateLabel(i, 'unknown');
                      } else {
                        updateLabel(i, val);
                      }
                    }}
                    className="form-select"
                    style={{ marginBottom: '0.3rem', fontSize: '0.85rem', padding: '0.35rem 0.6rem' }}
                  >
                    {labelGroups.map(grp => (
                      <optgroup key={grp.group} label={grp.group}>
                        {grp.options.map(opt => (
                          <option key={opt} value={opt}>{t(opt) || opt}</option>
                        ))}
                      </optgroup>
                    ))}
                    <optgroup label="✏️ Custom">
                      <option value="__custom__">
                        {isCustom ? `✏️ ${box.label}` : '✏️ Other (type your own)'}
                      </option>
                    </optgroup>
                  </select>

                  {(selectValue === '__custom__' || box.label === 'unknown') && (
                    <input
                      type="text"
                      placeholder="Type label & press Enter (e.g. rickshaw, sari, temple)"
                      defaultValue={isCustom ? box.label : ''}
                      className="form-input"
                      style={{ marginBottom: '0.5rem', fontSize: '0.82rem', padding: '0.35rem 0.6rem' }}
                      autoFocus
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const val = e.target.value.trim().toLowerCase().replace(/\s+/g, '_');
                          if (val) updateLabel(i, val);
                        }
                      }}
                      onBlur={e => {
                        const val = e.target.value.trim().toLowerCase().replace(/\s+/g, '_');
                        if (val) updateLabel(i, val);
                      }}
                    />
                  )}
                </>
              );
            })()}

            <div style={{ display: 'flex', gap: '0.4rem' }}>
              {box.isAI && !box.accepted && (
                <button onClick={() => acceptAI(i)} className="btn btn-sm" style={{ flex: 1, background: 'rgba(34,197,94,0.15)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.3)' }}>
                  <FiCheck /> Accept
                </button>
              )}
              <button onClick={() => deleteBox(i)} className="btn btn-sm btn-danger" style={{ flex: box.isAI&&!box.accepted ? 0 : 1 }}>
                <FiTrash2 />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const styles = {
  wrapper: { display: 'grid', gridTemplateColumns: '1fr 280px', gap: '1rem', alignItems: 'start' },
  canvasContainer: {
    position: 'relative', borderRadius: 16,
    overflow: 'hidden', background: '#0a0a0f',
    border: '1px solid rgba(255,255,255,0.08)',
    minHeight: 300,
  },
  image: { display: 'block', width: '100%', userSelect: 'none', opacity: 0.95 },
  canvas: { position: 'absolute', inset: 0, width: '100%', height: '100%', cursor: 'crosshair' },
  loading: {
    position: 'absolute', inset: 0,
    display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center',
  },
  panel: {
    background: '#12121a', border: '1px solid rgba(255,255,255,0.07)',
    borderRadius: 12, padding: '1rem',
    maxHeight: 560, overflowY: 'auto',
    display: 'flex', flexDirection: 'column', gap: '0.5rem',
  },
  hint: {
    display: 'flex', alignItems: 'flex-start', gap: '0.4rem',
    padding: '0.5rem 0.75rem', borderRadius: 8,
    background: 'rgba(249,115,22,0.08)',
    color: '#fb923c', fontSize: '0.8rem',
    marginBottom: '0.5rem',
  },
  boxItem: {
    background: '#1a1a26', borderRadius: 8, padding: '0.75rem',
    border: '1.5px solid rgba(255,255,255,0.06)', cursor: 'pointer',
    transition: 'border-color 0.2s',
  },
  boxItemActive: { borderColor: 'rgba(249,115,22,0.5)', background: '#1e1e30' },
  boxItemAI: { borderColor: 'rgba(249,115,22,0.25)', borderStyle: 'dashed' },
  aiTag: {
    display: 'inline-flex', alignItems: 'center', gap: 4,
    fontSize: '0.72rem', color: '#fb923c',
    background: 'rgba(249,115,22,0.1)', padding: '2px 6px', borderRadius: 4,
  },
};
