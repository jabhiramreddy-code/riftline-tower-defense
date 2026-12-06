import { useEffect, useRef, useState } from 'react';
import { Check, Combine, Crosshair, FlaskConical, MapPin, Pause, Shield, TriangleAlert } from 'lucide-react';
import { HEIGHT, MAX_TOWER_LEVEL, PADS, TOWERS, WIDTH } from '@/config';
import { STAGES } from '@/meter';
import { Controls, formatNumber } from './command';
import { Button } from './ui/button';
import { Card } from './ui/card';

function nearestPad(board, { clientX, clientY }, candidates = PADS) {
  const bounds = board.getBoundingClientRect();
  const x = clientX - bounds.left - board.clientLeft;
  const y = clientY - bounds.top - board.clientTop;
  const scaleX = board.clientWidth / WIDTH;
  const scaleY = board.clientHeight / HEIGHT;
  let nearest = null;
  let closest = Infinity;
  for (const pad of candidates) {
    const distance = (x - pad.x * scaleX) ** 2 + (y - pad.y * scaleY) ** 2;
    if (distance >= closest) continue;
    nearest = pad.id;
    closest = distance;
  }
  return nearest;
}

function MapPad({ pad, occupant, state, dropPad, session }) {
  const current = occupant ? TOWERS[occupant.type] : TOWERS[state.selection];
  const dragging = state.dragPad !== null;
  const combining = state.combining || dragging;
  const combineTarget = combining && state.combinePads.includes(pad.id);
  const selected = state.focusPad === pad.id;
  const combineState = !combining ? undefined : combineTarget ? 'target' : selected ? 'source' : 'unavailable';
  const name = occupant ? `${state.combining && combineTarget ? 'Combine with' : 'Inspect'} ${current.name} level ${occupant.level} on pad ${pad.id + 1}` : `Build pad ${pad.id + 1}`;
  return (
    <button
      type="button"
      className="map-pad"
      style={{ '--x': `${100 * pad.x / WIDTH}%`, '--y': `${100 * pad.y / HEIGHT}%`, '--pad-color': current?.color ?? '#96bbb8' }}
      aria-label={name}
      aria-description={occupant?.combined ? 'Combined tower with shorter reload' : undefined}
      aria-pressed={selected}
      data-built={Boolean(occupant)}
      data-armed={state.selection !== null}
      data-combine={combineState}
      data-pad-id={pad.id}
      data-draggable={state.canBuild && !state.combining && Boolean(occupant && occupant.level < MAX_TOWER_LEVEL)}
      data-drop-ready={dragging && dropPad === pad.id}
      disabled={!state.canBuild || state.combining && !combineTarget}
      onClick={event => {
        if (event.detail === 0) {
          session.pickPad(pad.id);
          return;
        }
        const button = event.currentTarget;
        // Two touch targets can overlap on narrow screens. Favor the closest visible pad.
        const candidates = state.combining ? state.combinePads.map(id => PADS[id]) : PADS;
        button.blur();
        session.pickPad(nearestPad(button.parentElement, event, candidates) ?? pad.id);
      }}
      onPointerEnter={() => session.setHover(pad.id)}
      onPointerLeave={() => session.setHover(null)}
      onFocus={() => session.setHover(pad.id)}
      onBlur={() => session.setHover(null)}
    >
      <span className="pad-reticle" aria-hidden="true">{!occupant && '+'}</span>
      {occupant?.combined && <span className="combined-marker" aria-hidden="true"><Combine /></span>}
    </button>
  );
}

function dropTarget(board, matches, event) {
  const pad = nearestPad(board, event);
  if (!matches.includes(pad)) return null;
  const bounds = board.querySelector(`[data-pad-id="${pad}"]`).getBoundingClientRect();
  const radius = bounds.width / 2;
  const distance = Math.hypot(event.clientX - bounds.left - radius, event.clientY - bounds.top - radius);
  return distance <= radius + 5 ? pad : null;
}

function statusLabel(state) {
  if (state.paused) return 'Paused';
  if (state.mode === 'lab') return STAGES[state.stage].name;
  if (state.phase === 'ready') return 'Ready to deploy';
  if (state.phase === 'won') return 'Sector secured';
  if (state.phase === 'lost') return 'Reactor offline';
  if (state.phase === 'intermission') return `Next wave in ${Math.ceil(state.intermission)}s`;
  return `Wave ${state.wave} active`;
}

function Outcome({ state, session }) {
  const won = state.phase === 'won';
  return (
    <section className="outcome" aria-labelledby="outcome-title">
      <div className="outcome-card" role="status">
        <div className="outcome-icon">{won ? <Check size={24} /> : <TriangleAlert size={24} />}</div>
        <h3 id="outcome-title">{won ? 'Sector secured' : 'Reactor lost'}</h3>
        <p>{won ? 'All 50 waves repelled' : `Defense fell on wave ${state.wave}`} · {formatNumber(state.score)} score</p>
      </div>
      <Button onClick={() => session.resetCampaign()}>New campaign</Button>
    </section>
  );
}

function MapLegend({ isLab }) {
  return (
    <ul className="map-legend" aria-label="Map key">
      <li><MapPin className="map-entry" aria-hidden="true" /> Entry gate</li>
      <li><Shield className="map-reactor" aria-hidden="true" /> Reactor</li>
      <li><i className="route-swatch" aria-hidden="true" /> Enemy route</li>
      {!isLab && <li><i className="pad-swatch" aria-hidden="true">+</i> Build pad</li>}
    </ul>
  );
}

export function Battlefield({ state, session }) {
  const backdrop = useRef(null);
  const foreground = useRef(null);
  const gesture = useRef(null);
  const ghost = useRef(null);
  const [dropPad, setDropPad] = useState(null);
  useEffect(() => session.attach(backdrop.current, foreground.current), [session]);
  useEffect(() => {
    const cancelPendingDrag = event => {
      if (event.key === 'Escape' && !gesture.current?.active) gesture.current = null;
    };
    window.addEventListener('keydown', cancelPendingDrag);
    return () => window.removeEventListener('keydown', cancelPendingDrag);
  }, []);
  const isLab = state.mode === 'lab';
  const ended = state.phase === 'won' || state.phase === 'lost';
  const dragging = state.dragPad !== null;
  const buildHint = state.selection === null ? 'Select a tower, then choose a build pad.' : `${TOWERS[state.selection].name} selected · choose an empty pad`;
  let campaignHint = state.notice || buildHint;
  if (state.combining) campaignHint = 'Choose a highlighted matching tower to combine.';
  if (dragging) campaignHint = state.combinePads.length ? 'Drop on any highlighted tower to upgrade it.' : 'No matching towers. Combine two of the same type and level.';

  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const pad = event.target.closest('[data-draggable="true"]');
    if (!pad) return;
    gesture.current = { pad: Number(pad.dataset.padId), pointerId: event.pointerId, x: event.clientX, y: event.clientY, active: false };
  }

  function moveDrag(event) {
    const pending = gesture.current;
    if (pending?.pointerId !== event.pointerId) return;
    const board = event.currentTarget;
    if (!pending.active) {
      if (Math.hypot(event.clientX - pending.x, event.clientY - pending.y) < 7) return;
      if (!session.beginTowerDrag(pending.pad)) {
        gesture.current = null;
        return;
      }
      pending.active = true;
      board.setPointerCapture(event.pointerId);
    }
    const snapshot = session.getSnapshot();
    if (snapshot.dragPad === null) return;
    const bounds = board.getBoundingClientRect();
    const target = dropTarget(board, snapshot.combinePads, event);
    const x = event.clientX - bounds.left - board.clientLeft;
    const y = event.clientY - bounds.top - board.clientTop;
    ghost.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    ghost.current.dataset.below = y < 38;
    setDropPad(target);
  }

  function finishDrag(event, commit) {
    const pending = gesture.current;
    if (pending?.pointerId !== event.pointerId) return;
    gesture.current = null;
    if (!pending.active) return;
    const snapshot = session.getSnapshot();
    const target = commit && snapshot.dragPad !== null ? dropTarget(event.currentTarget, snapshot.combinePads, event) : null;
    session.endTowerDrag(target);
    setDropPad(null);
  }

  return (
    <Card className="battlefield min-w-0 overflow-hidden" aria-labelledby="battlefield-title">
      <div className="board-head flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="board-head-icon" aria-hidden="true">{isLab ? <FlaskConical size={19} /> : <MapPin size={19} />}</span>
          <div><p className="eyebrow">{isLab ? 'Benchmark arena' : 'Battlefield'}</p><h2 id="battlefield-title">{isLab ? 'Stress lab' : 'Kestrel Basin'}</h2></div>
        </div>
        <span className="board-status" data-active={state.phase === 'wave' || isLab}>{statusLabel(state)}</span>
      </div>
      <div id="battle-map" className="battle-map" role="region" tabIndex={-1} data-damaged={state.notice === 'Reactor hit'} data-dragging={dragging}
        aria-label={isLab ? 'Live stress scenario' : 'Reactor defense map'}
        onPointerDown={startDrag} onPointerMove={moveDrag}
        onPointerUp={event => finishDrag(event, true)} onPointerCancel={event => finishDrag(event, false)}
        onPointerLeave={event => { if (!gesture.current?.active) finishDrag(event, false); }}
        onLostPointerCapture={event => { if (event.target === event.currentTarget) finishDrag(event, false); }}>
        <canvas ref={backdrop} className="map-canvas" aria-hidden="true" />
        <canvas ref={foreground} className="map-canvas" aria-hidden="true" />
        {!isLab && PADS.map(pad => <MapPad key={pad.id} pad={pad} occupant={state.occupants[pad.id]} state={state} dropPad={dropPad} session={session} />)}
        {!isLab && <div ref={ghost} className="tower-drag-ghost" aria-hidden="true"><span data-ready={dropPad !== null}><Combine size={16} /></span></div>}
        {state.paused && !ended && <div className="pause-tag"><Pause size={15} fill="currentColor" /> Paused</div>}
      </div>
      {ended ? <Outcome state={state} session={session} /> : <Controls state={state} session={session} />}
      <div className="map-footer">
        {!ended && <div className="board-hint" role="status">
          {isLab ? <FlaskConical size={15} /> : state.notice === 'Reactor hit' ? <Shield size={15} /> : <Crosshair size={15} />}
          <span>{isLab ? 'Compare modes at the same entity count.' : campaignHint}</span>
        </div>}
        <MapLegend isLab={isLab} />
      </div>
    </Card>
  );
}
