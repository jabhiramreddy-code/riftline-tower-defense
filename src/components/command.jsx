import { useEffect, useState } from 'react';
import { Activity, Coins, FlaskConical, Layers, Orbit, Pause, Play, RotateCcw, Shield, Trophy, Volume2, VolumeX } from 'lucide-react';
import { BASE_HEALTH, ENEMIES, LAST_WAVE } from '@/config';
import { CampaignGuide } from './guide';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './ui/dialog';

export const formatNumber = Intl.NumberFormat('en-US').format;

export function Header({ state, session }) {
  return (
    <header className="site-header flex items-center justify-between gap-4">
      <div className="brand-lockup flex min-w-0 max-w-full items-center">
        <div className="brand-mark grid place-items-center rounded-lg" aria-hidden="true"><Orbit size={27} strokeWidth={2.4} /></div>
        <div><h1 className="brand-title">Riftline</h1><p className="brand-subtitle">Tower defense</p></div>
      </div>
      <div className="header-controls flex items-center gap-2">
        <nav className="mode-switch rounded-lg border border-border p-1" aria-label="Game mode">
          <Button variant="ghost" size="sm" className="mode-button" aria-pressed={state.mode === 'campaign'} onClick={() => session.setMode('campaign')}><Shield /> Campaign</Button>
          <Button variant="ghost" size="sm" className="mode-button" aria-pressed={state.mode === 'lab'} onClick={() => session.setMode('lab')}><FlaskConical /> Stress lab</Button>
        </nav>
        <CampaignGuide mode={state.mode} session={session} />
        <Button variant="outline" size="icon" className="utility-button" onClick={() => session.toggleSound()} aria-label={state.muted ? 'Unmute sound' : 'Mute sound'} title={state.muted ? 'Unmute sound' : 'Mute sound'}>
          {state.muted ? <VolumeX /> : <Volume2 />}
        </Button>
      </div>
    </header>
  );
}

function StatCard({ icon: Icon, label, value, unit, color, progress, caption }) {
  return (
    <Card as="div" className="stat-card flex items-center gap-3.5" style={{ '--stat-color': color }}>
      <span className="stat-icon" aria-hidden="true"><Icon size={21} strokeWidth={1.8} /></span>
      <div className="min-w-0 grow">
        <p className="eyebrow stat-label">{label}</p>
        <p className="stat-value">{value}{unit && <span className="stat-unit">{unit}</span>}</p>
        {progress !== undefined && <div className="stat-progress" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>}
        {caption && <p className="stat-caption">{caption}</p>}
      </div>
    </Card>
  );
}

export function Stats({ state }) {
  if (state.mode === 'lab') {
    const reading = state.meter?.result ?? state.meter?.live;
    return (
      <section className="stats-grid" aria-label="Stress scenario counts">
        <StatCard icon={Activity} label="Active enemies" value={formatNumber(state.count.enemies)} color="#ff9c6a" />
        <StatCard icon={Shield} label="Active towers" value={formatNumber(state.count.towers)} color="#ffcf78" />
        <StatCard icon={Layers} label="Projectiles" value={formatNumber(state.count.projectiles)} color="#b8a7fe" />
        <StatCard icon={FlaskConical} label="Frame rate" value={reading ? reading.fps.toFixed(1) : '—'} unit=" FPS" color="#72e1d6" />
      </section>
    );
  }
  return (
    <section className="stats-grid" aria-label="Campaign status">
      <StatCard icon={Shield} label="Reactor integrity" value={state.health} unit={` / ${BASE_HEALTH}`} color={state.health <= 7 ? '#ff8f79' : '#72e1d6'} progress={100 * state.health / BASE_HEALTH} />
      <StatCard icon={Coins} label="Credits" value={formatNumber(state.credits)} color="#ffcb73" caption="Build and upgrade" />
      <StatCard icon={Layers} label="Wave" value={String(Math.max(1, state.wave)).padStart(2, '0')} unit={` / ${LAST_WAVE}`} color="#ff9c6a" progress={100 * state.wave / LAST_WAVE} />
      <StatCard icon={Trophy} label="Score" value={formatNumber(state.score)} color="#b8a7fe" caption="Enemy and wave bonuses" />
    </section>
  );
}

function Restart({ session }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open) return session.pauseCampaignForDialog();
  }, [open, session]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="icon" variant="outline" aria-label="Restart campaign" title="Restart campaign"><RotateCcw /></Button></DialogTrigger>
      <DialogContent>
        <DialogTitle className="pr-8 text-xl font-bold">Restart the campaign?</DialogTitle>
        <DialogDescription className="mt-2 text-sm text-muted-foreground">Your current towers, credits, and score will reset to the start of wave one.</DialogDescription>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <DialogClose asChild><Button variant="outline">Keep playing</Button></DialogClose>
          <DialogClose asChild><Button onClick={() => session.resetCampaign()}>Restart campaign</Button></DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function Controls({ state, session }) {
  const lab = state.mode === 'lab';
  const ended = state.phase === 'won' || state.phase === 'lost';
  const canLaunch = !state.paused && (state.phase === 'ready' || state.phase === 'intermission');
  const launchLabel = state.phase === 'ready' ? 'Launch wave 1' : 'Launch next wave';
  return (
    <div className="board-controls flex flex-wrap items-center justify-between gap-2 border-t border-border">
      <div className="control-group">
        <Button variant="outline" size="sm" onClick={() => session.togglePause()} disabled={ended} aria-label={state.paused ? 'Resume' : 'Pause'}>
          {state.paused ? <Play /> : <Pause />}{state.paused ? 'Resume' : 'Pause'}
        </Button>
        {lab ? <Button variant="outline" size="sm" onClick={() => session.resetLab()}><RotateCcw /> Reset scene</Button> : (
          <>
            <div className="speed-switch rounded-md border border-border p-0.5" role="group" aria-label="Game speed">
              {[1, 2, 3].map(speed => <Button key={speed} variant="ghost" size="sm" className="speed-button" aria-pressed={state.speed === speed} onClick={() => session.setSpeed(speed)}>{speed}×</Button>)}
            </div>
            <Restart session={session} />
          </>
        )}
      </div>
      {lab ? <p className="m-0 text-xs text-muted-foreground">Live measurements at 1× speed</p> : (
        <Button className="launch-button" disabled={!canLaunch} onClick={() => session.startWave()}>
          <Play fill="currentColor" />{canLaunch ? launchLabel : ended ? 'Campaign ended' : state.paused ? 'Campaign paused' : 'Wave in progress'}
        </Button>
      )}
    </div>
  );
}

export function EnemyLegend({ types }) {
  return (
    <ul className="enemy-list grid gap-2" aria-label="Enemy types">
      {types.map(type => {
        const enemy = ENEMIES[type];
        return <li key={type} className="flex items-center gap-2.5" title={enemy.detail}><span className="enemy-symbol" data-enemy={type} style={{ '--enemy': enemy.color }} aria-hidden="true" /><span>{enemy.name}</span><span className="enemy-description">{enemy.detail}</span></li>;
      })}
    </ul>
  );
}
