import { useEffect, useRef, useState } from 'react';
import { Bomb, CircleHelp, Crosshair, FlaskConical, MapPin, Pause, Play, Shield, Snowflake } from 'lucide-react';
import { HEIGHT, PADS, ROUTE, TOWERS, WIDTH } from '@/config';
import { Button } from './ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './ui/dialog';

const GUIDE_KEY = 'riftline.guide-seen';

const STEPS = [
  { title: 'Read the battlefield', description: 'Defend the reactor through 50 waves.' },
  { title: 'Build your defense', description: 'Select a tower, then choose a + pad beside the enemy route.' },
  { title: 'Launch a wave', description: 'Your towers attack automatically once enemies enter range.' },
];

function guideWasSeen() {
  try {
    return localStorage.getItem(GUIDE_KEY) === 'yes';
  } catch {
    return false;
  }
}

function MapPreview() {
  const canvas = useRef(null);

  useEffect(() => {
    const ctx = canvas.current.getContext('2d');
    ctx.setTransform(.5, 0, 0, .5, 0, 0);
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(...ROUTE[0]);
    for (const [x, y] of ROUTE.slice(1, -1)) ctx.lineTo(x, y);
    ctx.strokeStyle = '#654c3b';
    ctx.lineWidth = 44;
    ctx.stroke();
    ctx.strokeStyle = '#db9967';
    ctx.lineWidth = 5;
    ctx.setLineDash([10, 15]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#6a9697';
    for (const { x, y } of PADS) {
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }, []);

  return (
    <div className="guide-map" aria-hidden="true">
      <canvas ref={canvas} width={WIDTH / 2} height={HEIGHT / 2} />
      <span className="guide-map-marker guide-map-start"><MapPin size={14} /> Entry gate</span>
      <span className="guide-map-marker guide-map-end"><Shield size={14} /> Reactor</span>
    </div>
  );
}

function GuideItem({ icon: Icon, label, color, children }) {
  return (
    <li className="guide-item" style={{ '--guide-color': color }}>
      <span className="guide-item-icon" aria-hidden="true"><Icon size={18} /></span>
      <div><strong>{label}</strong><p>{children}</p></div>
    </li>
  );
}

function StepBody({ step }) {
  if (step === 0) {
    return (
      <>
        <MapPreview />
        <p className="guide-note">Enemies enter at the lower-left gate and follow the orange route to the reactor. Watch integrity, credits, and wave count above the map.</p>
      </>
    );
  }
  if (step === 1) {
    const icons = [Crosshair, Bomb, Snowflake];
    return (
      <>
        <ul className="guide-items">
          {TOWERS.map((tower, index) => (
            <GuideItem key={tower.name} icon={icons[index]} label={<><kbd>{index + 1}</kbd> {tower.name}</>} color={tower.color}>
              {tower.role} · {tower.cost} credits
            </GuideItem>
          ))}
        </ul>
        <p className="guide-note">Drag a tower onto a highlighted match anywhere on the map. The destination upgrades. You can also use <strong>Combine towers</strong> in the tower inspector.</p>
      </>
    );
  }
  return (
    <>
      <ul className="guide-items">
        <GuideItem icon={Play} label="Launch the next wave" color="#ffad72">
          Click the orange launch button under the map or press <kbd>Space</kbd>.
        </GuideItem>
        <GuideItem icon={Pause} label="Pause or change speed" color="#72e1d6">
          Press <kbd>P</kbd> to pause or resume. Use <strong>1×</strong>, <strong>2×</strong>, or <strong>3×</strong> beside Pause to change speed.
        </GuideItem>
        <GuideItem icon={FlaskConical} label="Explore the stress lab" color="#b8a7fe">
          Switch modes in the header to benchmark the game. Your campaign waits while you’re in the lab.
        </GuideItem>
      </ul>
      <p className="guide-note">Waves advance automatically after a five-second break. Launch early when your defense is ready.</p>
    </>
  );
}

export function CampaignGuide({ mode, session }) {
  const [seen, setSeen] = useState(guideWasSeen);
  const [manualOpen, setManualOpen] = useState(false);
  const [step, setStep] = useState(0);
  const firstVisit = mode === 'campaign' && !seen;
  const open = manualOpen || firstVisit;
  const title = useRef(null);
  const wasAutomatic = useRef(false);
  const lesson = STEPS[step];
  const lastStep = step === STEPS.length - 1;

  useEffect(() => {
    if (open) title.current?.focus();
  }, [open, step]);

  useEffect(() => {
    if (open && mode === 'campaign') return session.pauseCampaignForDialog();
  }, [open, mode, session]);

  function setOpen(nextOpen) {
    setManualOpen(nextOpen);
    if (nextOpen) setStep(0);
    if (!nextOpen && !seen) {
      setSeen(true);
      try {
        localStorage.setItem(GUIDE_KEY, 'yes');
      } catch {
        // The guide remains dismissed for this page if storage is unavailable.
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon" className="utility-button" aria-label="How to play" title="How to play"><CircleHelp /></Button>
      </DialogTrigger>
      <DialogContent
        className="guide-dialog"
        onOpenAutoFocus={event => {
          wasAutomatic.current = !manualOpen;
          event.preventDefault();
          title.current?.focus();
        }}
        onCloseAutoFocus={event => {
          if (!wasAutomatic.current) return;
          event.preventDefault();
          document.getElementById('battle-map')?.focus({ preventScroll: true });
        }}
      >
        <div className="guide-scroll">
          <p className="eyebrow guide-progress" aria-live="polite">How to play · {step + 1} of {STEPS.length}</p>
          <DialogTitle ref={title} tabIndex={-1} className="guide-title">{lesson.title}</DialogTitle>
          <DialogDescription className="guide-description">{lesson.description}</DialogDescription>
          <div className="guide-body"><StepBody step={step} /></div>
        </div>
        <div className="guide-actions">
          <DialogClose asChild><Button variant="ghost" size="sm">Skip guide</Button></DialogClose>
          <div className="flex items-center gap-2">
            {step > 0 && <Button variant="outline" size="sm" onClick={() => setStep(step - 1)}>Back</Button>}
            {lastStep ? (
              <DialogClose asChild><Button size="sm">Start playing</Button></DialogClose>
            ) : <Button size="sm" onClick={() => setStep(step + 1)}>Next</Button>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
