import { Activity, ArrowUp, Bomb, Coins, Combine, Crosshair, FlaskConical, Radar, Snowflake, Target, Trash2, TriangleAlert } from 'lucide-react';
import {
  COMBINED_RELOAD_REDUCTION, LAST_WAVE, MAX_TOWER_LEVEL, TOWERS, UPGRADE_FACTORS,
  enemyType, towerCooldown, towerRange, upgradeCost, waveBounty, waveCount, waveDifficulty,
} from '@/config';
import { PRESETS, STAGES } from '@/meter';
import { EnemyLegend, formatNumber } from './command';
import { Button } from './ui/button';
import { Card } from './ui/card';

const icons = [Crosshair, Bomb, Snowflake];

function PanelHeading({ icon: Icon, title, children, id }) {
  return (
    <div className="panel-heading flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5"><Icon size={18} aria-hidden="true" /><h2 id={id}>{title}</h2></div>
      {children}
    </div>
  );
}

function TowerCard({ type, state, session }) {
  const tower = TOWERS[type];
  const Icon = icons[type];
  return (
    <button
      type="button"
      className="tower-card"
      style={{ '--tower': tower.color }}
      aria-label={`Select ${tower.name}`}
      aria-describedby={`tower-role-${type} tower-cost-${type}`}
      aria-pressed={state.selection === type}
      disabled={!state.canBuild}
      onClick={event => {
        if (event.detail > 0) event.currentTarget.blur();
        session.pickType(type);
      }}
    >
      <span className="tower-icon" aria-hidden="true"><Icon size={23} strokeWidth={1.75} /></span>
      <span className="tower-copy">
        <span className="tower-name"><strong>{tower.name}</strong><kbd className="tower-key" aria-hidden="true">{type + 1}</kbd></span>
        <span id={`tower-role-${type}`} className="tower-role">{tower.role}</span>
      </span>
      <span id={`tower-cost-${type}`} className="tower-price" data-affordable={state.credits >= tower.cost}><Coins size={14} aria-hidden="true" />{tower.cost}<span className="sr-only"> credits</span></span>
    </button>
  );
}

function Inspector({ state, session }) {
  const tower = state.tower;
  const config = TOWERS[tower.type];
  const upgrade = upgradeCost(tower.type, tower.level);
  const nextLevel = Math.min(tower.level + 1, MAX_TOWER_LEVEL);
  const trade = Math.floor(tower.cost * .7);
  const cooldown = value => `${value.toFixed(2)} s`;
  const stats = [
    ['Hit damage', Math.round(config.damage * UPGRADE_FACTORS[tower.level - 1]), Math.round(config.damage * UPGRADE_FACTORS[nextLevel - 1])],
    ['Range', tower.range, towerRange(tower.type, nextLevel)],
    ['Reload', cooldown(tower.cooldown), cooldown(towerCooldown(tower.type, nextLevel, tower.combined || state.combining))],
  ];
  return (
    <Card className="side-panel" aria-labelledby="tower-detail">
      <PanelHeading id="tower-detail" icon={Target} title={config.name}><span className="panel-marker">LEVEL {tower.level}/{MAX_TOWER_LEVEL}</span></PanelHeading>
      <p className="panel-copy">{config.detail}</p>
      <dl className="tower-stats grid gap-2">
        {stats.map(([label, current, next]) => (
          <div key={label}>
            <dt>{label}</dt><dd>{current}</dd>
            {upgrade > 0 && <dd className="stat-preview">Next {next}</dd>}
          </div>
        ))}
      </dl>
      {tower.combined && <p className="combine-bonus"><Combine size={15} aria-hidden="true" /> Combined · {Math.round(COMBINED_RELOAD_REDUCTION * 100)}% shorter reload</p>}
      <div className="inspector-actions">
        {!state.combining && <Button size="sm" disabled={!state.canBuild || state.dragPad !== null || !upgrade || state.credits < upgrade} onClick={() => session.upgrade()}><ArrowUp />{upgrade ? `Upgrade · ${upgrade}` : 'Max level'}</Button>}
        {!state.combining && <Button size="sm" variant="outline" disabled={!state.canBuild || state.dragPad !== null} onClick={() => session.sell()}><Trash2 /> Sell · {trade}</Button>}
        {upgrade > 0 && (
          <Button size="sm" variant="outline" className="combine-trigger" disabled={state.dragPad !== null || !state.combinePads.length}
            aria-expanded={state.combining} aria-controls="combine-options"
            onClick={() => state.combining ? session.cancelCombine() : session.beginCombine()}>
            <Combine /> {state.combining ? 'Cancel combine' : 'Combine towers'}
          </Button>
        )}
      </div>
      {upgrade > 0 && <div id="combine-options" className="combine-options">
        {state.combining ? (
          <>
            <p>Choose a highlighted pad. That tower is used to upgrade this one without spending credits.</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Matching towers">
              {state.combinePads.map(pad => <Button key={pad} variant="outline" size="sm" onClick={() => session.pickPad(pad)}>Use pad {pad + 1}</Button>)}
            </div>
          </>
        ) : <p>Drag onto a tower of the same type and level anywhere on the map, or use Combine towers to keep this tower.</p>}
      </div>}
    </Card>
  );
}

function Forecast({ state }) {
  const active = state.phase === 'wave';
  const wave = Math.min(LAST_WAVE, active ? state.wave : state.wave + 1);
  const count = waveCount(wave);
  const difficulty = waveDifficulty(wave);
  const types = [...new Set(Array.from({ length: count }, (_, index) => enemyType(wave, index)))].sort();
  return (
    <Card className="side-panel" aria-labelledby="forecast-title">
      <PanelHeading id="forecast-title" icon={Radar} title={active ? 'Wave activity' : 'Wave forecast'}><span className="panel-marker">WAVE {String(wave).padStart(2, '0')}</span></PanelHeading>
      <div className="forecast-meta"><strong>{active ? `${state.remaining} on route` : `${count} incoming`}</strong><span>+{waveBounty(wave)} clear bonus</span></div>
      <dl className="wave-difficulty" aria-label="Enemy strength compared with wave one">
        <div><dt>Enemy health</dt><dd>{difficulty.health.toFixed(2)}×</dd></div>
        <div><dt>Enemy speed</dt><dd>{difficulty.speed.toFixed(2)}×</dd></div>
      </dl>
      {active && <div className="wave-meter" role="progressbar" aria-label="Enemies dispatched" aria-valuenow={state.spawned} aria-valuemax={count}><span style={{ width: `${100 * state.spawned / count}%` }} /></div>}
      <EnemyLegend types={types} />
    </Card>
  );
}

export function Arsenal({ state, session }) {
  return (
    <Card className="side-panel arsenal" aria-labelledby="arsenal-title">
      <PanelHeading id="arsenal-title" icon={Crosshair} title="Arsenal" />
      <div className="tower-list">{TOWERS.map((tower, type) => <TowerCard key={tower.name} type={type} state={state} session={session} />)}</div>
      <div className="shortcut-bar" aria-label="Keyboard shortcuts"><span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> Select</span><span><kbd>Space</kbd> Launch</span><span><kbd>P</kbd> Pause</span></div>
    </Card>
  );
}

export function CampaignDetails({ state, session }) {
  return (
    <aside className="side-stack" aria-label="Tower details and wave forecast">
      {state.tower ? <Inspector state={state} session={session} /> : <Forecast state={state} />}
    </aside>
  );
}

function Measurement({ state }) {
  const complete = state.meter?.result;
  const reading = complete ?? state.meter?.live;
  const rows = [
    ['Average FPS', reading ? reading.fps.toFixed(1) : '—'],
    ['Frames at 45 FPS or faster', reading ? `${reading.at45.toFixed(1)}%` : '—'],
    ['Frames over 33 ms', reading ? `${reading.over33.toFixed(1)}%` : '—'],
    ['95th percentile frame', reading ? `${reading.p95.toFixed(1)} ms` : '—'],
    ['Simulation / frame', reading ? `${reading.update.toFixed(2)} ms` : '—'],
    ['Canvas draw time / frame¹', reading ? `${reading.render.toFixed(2)} ms` : '—'],
  ];
  const passed = reading?.at45 >= 95 && reading?.over33 < 5;
  return (
    <div className="measurements" data-captured={Boolean(complete)} data-reading={complete ? JSON.stringify(complete) : undefined}>
      <dl className="measure-list">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <p className="measure-footnote">¹ JavaScript time spent issuing draw commands.</p>
      {complete && <p className="result-flag" role="status" data-pass={passed}>{passed ? <Activity size={15} /> : <TriangleAlert size={15} />}{passed ? 'Frame targets met' : 'Frame targets missed'} · {complete.frames} frames</p>}
    </div>
  );
}

export function PerformancePanel({ state, session }) {
  const remaining = state.meter?.remaining ?? 0;
  return (
    <aside className="side-stack" aria-label="Benchmark controls">
      <Card className="side-panel" aria-labelledby="benchmark-title">
        <PanelHeading id="benchmark-title" icon={FlaskConical} title="Scenario" />
        <div className="stage-options mt-3 grid gap-1.5" aria-label="Implementation">
          {STAGES.map((stage, index) => <Button key={stage.name} variant="outline" className="stage-option" aria-pressed={state.stage === index} aria-description={stage.detail} onClick={() => session.resetLab(index)}>{stage.name}</Button>)}
        </div>
        <p className="stage-description">{STAGES[state.stage].detail}</p>
        <div className="scenario-load">
          <label htmlFor="lab-load" className="block text-sm font-semibold">Entity load</label>
          <select id="lab-load" className="load-select" value={state.preset} onChange={event => session.resetLab(state.stage, Number(event.target.value))}>
            {PRESETS.map((preset, index) => <option key={preset.label} value={index}>{preset.label} · {formatNumber(preset.enemies)} enemies</option>)}
          </select>
        </div>
      </Card>
      <Card className="side-panel" aria-labelledby="measurement-title">
        <PanelHeading id="measurement-title" icon={Activity} title="Frame timing"><span className="panel-marker">{state.meter?.result ? 'SAMPLE' : 'LIVE'}</span></PanelHeading>
        <Measurement state={state} />
        <Button className="mt-3 w-full" disabled={remaining > 0} onClick={() => session.capture()}><Activity />{remaining ? `Sampling · ${Math.ceil(remaining / 1000)}s` : 'Capture 8-second sample'}</Button>
      </Card>
    </aside>
  );
}
