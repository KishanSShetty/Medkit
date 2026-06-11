import { useState, useEffect } from 'react'
import { ref, set, onValue } from "firebase/database";
import { database } from './firebase';
import './App.css'

function App() {
  const [time, setTime] = useState('13:00');
  const [compartment, setCompartment] = useState(1);
  const [activeSchedule, setActiveSchedule] = useState({ time: '--:--', compartment: '-' });
  const [isSaving, setIsSaving] = useState(false);

  // Listen to schedule changes from Firebase
  useEffect(() => {
    const scheduleRef = ref(database, 'schedule');
    const unsubscribe = onValue(scheduleRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setActiveSchedule({
          time: data.time || '--:--',
          compartment: data.compartment || '-'
        });
      }
    });

    return () => unsubscribe();
  }, []);

  const handleSaveSchedule = (e) => {
    e.preventDefault();
    setIsSaving(true);
    
    // Write schedule to Firebase Realtime Database
    set(ref(database, 'schedule'), {
      time: time,
      compartment: Number(compartment)
    }).then(() => {
      // Simulate slight network delay for better UX
      setTimeout(() => setIsSaving(false), 500);
    }).catch((error) => {
      console.error("Error writing to Firebase", error);
      setIsSaving(false);
      alert("Failed to save schedule. Check console.");
    });
  };

  return (
    <div className="app-container">
      <header className="header">
        <h1>MediKit Control</h1>
        <p>Smart Medicine Dispensing System</p>
      </header>

      <div className="dashboard-grid">
        {/* Set Schedule Card */}
        <div className="glass-card">
          <h2>⏱️ Set Next Dose</h2>
          <form onSubmit={handleSaveSchedule}>
            <div className="form-group">
              <label htmlFor="time">Time</label>
              <input 
                type="time" 
                id="time" 
                className="modern-input"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
              />
            </div>
            
            <div className="form-group">
              <label htmlFor="compartment">Compartment (1-4)</label>
              <select 
                id="compartment" 
                className="modern-select"
                value={compartment}
                onChange={(e) => setCompartment(e.target.value)}
              >
                <option value="1">Compartment 1 (45°)</option>
                <option value="2">Compartment 2 (90°)</option>
                <option value="3">Compartment 3 (135°)</option>
                <option value="4">Compartment 4 (180°)</option>
              </select>
            </div>

            <button type="submit" className="btn-primary" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Update Schedule'}
            </button>
          </form>
        </div>

        {/* Current Status Card */}
        <div className="glass-card">
          <h2>📊 System Status</h2>
          
          <div className="current-schedule">
            <div className="status-badge">🟢 Online & Syncing</div>
            
            <label style={{color: 'var(--text-secondary)', marginTop: '1rem'}}>Active Schedule:</label>
            <div className="schedule-item">
              <div>
                <div className="schedule-time">{activeSchedule.time}</div>
                <div className="schedule-compartment">Compartment {activeSchedule.compartment}</div>
              </div>
              <div style={{fontSize: '2rem'}}>💊</div>
            </div>
            
            <p style={{fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '1rem', lineHeight: '1.5'}}>
              The ESP32 will automatically dispense the medicine at the active time. Ensure your dispenser is loaded and powered on.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
