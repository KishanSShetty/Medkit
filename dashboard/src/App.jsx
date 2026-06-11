import { useState, useEffect } from 'react'
import { ref, set, onValue } from "firebase/database";
import { database } from './firebase';
import './App.css'

const DEFAULT_COMPARTMENTS = [
  { id: 1, medicineName: '', compartmentName: 'Compartment 1', dose: '', timings: [''] },
  { id: 2, medicineName: '', compartmentName: 'Compartment 2', dose: '', timings: [''] },
  { id: 3, medicineName: '', compartmentName: 'Compartment 3', dose: '', timings: [''] },
  { id: 4, medicineName: '', compartmentName: 'Compartment 4', dose: '', timings: [''] },
];

const COMPARTMENT_COLORS = [
  { accent: '#6366f1', glow: 'rgba(99,102,241,0.25)', badge: 'rgba(99,102,241,0.15)', border: 'rgba(99,102,241,0.4)' },
  { accent: '#22d3ee', glow: 'rgba(34,211,238,0.25)', badge: 'rgba(34,211,238,0.15)', border: 'rgba(34,211,238,0.4)' },
  { accent: '#f59e0b', glow: 'rgba(245,158,11,0.25)', badge: 'rgba(245,158,11,0.15)', border: 'rgba(245,158,11,0.4)' },
  { accent: '#22c55e', glow: 'rgba(34,197,94,0.25)', badge: 'rgba(34,197,94,0.15)', border: 'rgba(34,197,94,0.4)' },
];

function App() {
  const [compartments, setCompartments] = useState(DEFAULT_COMPARTMENTS);
  const [isSaving, setIsSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [activeSchedule, setActiveSchedule] = useState(null);

  // Load existing schedule from Firebase
  useEffect(() => {
    const scheduleRef = ref(database, 'schedule');
    const unsubscribe = onValue(scheduleRef, (snapshot) => {
      const data = snapshot.val();
      if (data && data.compartments) {
        setActiveSchedule(data);
        const loaded = DEFAULT_COMPARTMENTS.map((def) => {
          const saved = data.compartments[def.id];
          if (saved) {
            return {
              ...def,
              medicineName: saved.medicineName || '',
              compartmentName: saved.compartmentName || def.compartmentName,
              dose: saved.dose || '',
              timings: saved.timings && saved.timings.length > 0 ? saved.timings : [''],
            };
          }
          return def;
        });
        setCompartments(loaded);
      }
    });
    return () => unsubscribe();
  }, []);

  const updateCompartment = (index, field, value) => {
    setCompartments(prev => prev.map((c, i) => i === index ? { ...c, [field]: value } : c));
  };

  const addTiming = (index) => {
    setCompartments(prev => prev.map((c, i) =>
      i === index ? { ...c, timings: [...c.timings, ''] } : c
    ));
  };

  const removeTiming = (compIndex, timingIndex) => {
    setCompartments(prev => prev.map((c, i) => {
      if (i !== compIndex) return c;
      const newTimings = c.timings.filter((_, ti) => ti !== timingIndex);
      return { ...c, timings: newTimings.length > 0 ? newTimings : [''] };
    }));
  };

  const updateTiming = (compIndex, timingIndex, value) => {
    setCompartments(prev => prev.map((c, i) => {
      if (i !== compIndex) return c;
      const newTimings = [...c.timings];
      newTimings[timingIndex] = value;
      return { ...c, timings: newTimings };
    }));
  };

  const handleSaveAll = async (e) => {
    e.preventDefault();
    setIsSaving(true);

    const scheduleData = {
      updatedAt: new Date().toISOString(),
      compartments: {}
    };

    compartments.forEach(c => {
      scheduleData.compartments[c.id] = {
        medicineName: c.medicineName,
        compartmentName: c.compartmentName,
        dose: c.dose,
        timings: c.timings.filter(t => t !== ''),
      };
    });

    try {
      await set(ref(database, 'schedule'), scheduleData);
      setSavedAt(new Date().toLocaleTimeString());
    } catch (err) {
      console.error("Error saving schedule", err);
      alert("Failed to save. Check console for details.");
    } finally {
      setTimeout(() => setIsSaving(false), 600);
    }
  };

  const totalDoses = compartments.reduce((acc, c) => acc + c.timings.filter(t => t !== '').length, 0);
  const activeMeds = compartments.filter(c => c.medicineName.trim() !== '').length;

  return (
    <div className="app-container">
      <header className="header">
        <div className="header-badge">💊 MediKit</div>
        <h1>Medicine Schedule</h1>
        <p>Configure all compartments and doses at once</p>

        <div className="stats-row">
          <div className="stat-chip">
            <span className="stat-value">{activeMeds}</span>
            <span className="stat-label">Active Medicines</span>
          </div>
          <div className="stat-chip">
            <span className="stat-value">{totalDoses}</span>
            <span className="stat-label">Daily Doses</span>
          </div>
          <div className="stat-chip">
            <span className="stat-value">4</span>
            <span className="stat-label">Compartments</span>
          </div>
        </div>
      </header>

      <form onSubmit={handleSaveAll}>
        <div className="compartments-grid">
          {compartments.map((comp, index) => {
            const color = COMPARTMENT_COLORS[index];
            return (
              <div
                key={comp.id}
                className="comp-card"
                style={{ '--card-accent': color.accent, '--card-glow': color.glow, '--card-badge': color.badge, '--card-border': color.border }}
              >
                <div className="comp-header">
                  <div className="comp-number" style={{ background: color.badge, border: `1px solid ${color.border}`, color: color.accent }}>
                    C{comp.id}
                  </div>
                  <input
                    className="comp-name-input"
                    type="text"
                    placeholder="Compartment Name"
                    value={comp.compartmentName}
                    onChange={(e) => updateCompartment(index, 'compartmentName', e.target.value)}
                  />
                </div>

                <div className="comp-body">
                  {/* Medicine Name */}
                  <div className="field-group">
                    <label>💊 Medicine Name</label>
                    <input
                      className="modern-input"
                      type="text"
                      placeholder="e.g. Paracetamol 500mg"
                      value={comp.medicineName}
                      onChange={(e) => updateCompartment(index, 'medicineName', e.target.value)}
                    />
                  </div>

                  {/* Dose */}
                  <div className="field-group">
                    <label>⚖️ Dose per Intake</label>
                    <input
                      className="modern-input"
                      type="text"
                      placeholder="e.g. 1 tablet, 500mg"
                      value={comp.dose}
                      onChange={(e) => updateCompartment(index, 'dose', e.target.value)}
                    />
                  </div>

                  {/* Timings */}
                  <div className="field-group">
                    <div className="timings-header">
                      <label>🕐 Dose Timings</label>
                      <button
                        type="button"
                        className="btn-add-timing"
                        style={{ color: color.accent, borderColor: color.border, background: color.badge }}
                        onClick={() => addTiming(index)}
                      >
                        + Add Time
                      </button>
                    </div>
                    <div className="timings-list">
                      {comp.timings.map((timing, ti) => (
                        <div key={ti} className="timing-row">
                          <input
                            className="modern-input time-input"
                            type="time"
                            value={timing}
                            onChange={(e) => updateTiming(index, ti, e.target.value)}
                          />
                          {comp.timings.length > 1 && (
                            <button
                              type="button"
                              className="btn-remove-timing"
                              onClick={() => removeTiming(index, ti)}
                              title="Remove this time"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Mini summary */}
                {comp.medicineName && (
                  <div className="comp-summary" style={{ background: color.badge, borderColor: color.border }}>
                    <span style={{ color: color.accent }}>✓</span>
                    &nbsp;{comp.medicineName} · {comp.dose || 'no dose set'} · {comp.timings.filter(t => t).length} time(s)/day
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Save bar */}
        <div className="save-bar">
          {savedAt && (
            <span className="saved-indicator">✅ Saved at {savedAt}</span>
          )}
          <button type="submit" className="btn-save-all" disabled={isSaving}>
            {isSaving ? (
              <><span className="spinner" /> Saving to Firebase...</>
            ) : (
              <>💾 Save Full Schedule</>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default App
