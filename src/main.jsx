import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Battlefield } from './components/battlefield';
import { Header, Stats } from './components/command';
import { Arsenal, CampaignDetails, PerformancePanel } from './components/panels';
import { Session } from './session';
import './styles.css';

function App() {
  const [session] = useState(() => {
    const gameSession = new Session();
    if (new URLSearchParams(location.search).get('mode') === 'lab') gameSession.setMode('lab');
    return gameSession;
  });
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const campaign = state.mode === 'campaign';

  useEffect(() => {
    const handleKey = event => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('[role="dialog"]')) return;
      if (event.target.matches('input, select, textarea, [contenteditable]')) return;
      const key = event.key.toLowerCase();
      if (key === 'p') session.togglePause();
      if (session.mode !== 'campaign') return;
      if (key === 'escape') session.clearSelection();
      if (['1', '2', '3'].includes(key)) session.pickType(Number(key) - 1);
      if (key === ' ' && !event.target.closest('button, a')) {
        event.preventDefault();
        session.startWave();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [session]);

  return (
    <div className="site-shell" data-mode={state.mode}>
      <Header state={state} session={session} />
      <main className="game-main">
        <Stats state={state} />
        <div className="game-grid" data-mode={state.mode}>
          {campaign && <Arsenal state={state} session={session} />}
          <Battlefield state={state} session={session} />
          {campaign ? <CampaignDetails state={state} session={session} /> : <PerformancePanel state={state} session={session} />}
        </div>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
