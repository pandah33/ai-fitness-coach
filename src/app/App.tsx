import { useEffect, useMemo, useRef, useState } from "react";
import type { CheckIn, Equipment, LogEntry, Profile, RunType, StrengthLog } from "../core/types.ts";
import { todaySession } from "../core/today.ts";
import { weekPlan } from "../core/running.ts";
import { hrZones, maxHrFor } from "../core/zones.ts";
import { strengthSession } from "../core/strength.ts";
import { blockWeek } from "../core/running.ts";
import { load, save, parseImport, clearAll, validEntry, EMPTY, TOKEN_KEY, type AppState } from "./storage.ts";
import { LIMITS } from "../coach/validate.ts";
import { demoProfile, demoLog } from "./demo.ts";
import { askCoach } from "./api.ts";

const todayIso = () => new Date().toISOString().slice(0, 10);
type Tab = "today" | "week" | "log" | "coach" | "profile";
const TABS: [Tab, string][] = [["today", "Today"], ["week", "Week"], ["log", "Log"], ["coach", "Coach"], ["profile", "Profile"]];
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const EQUIPMENT: [Equipment, string][] = [["dumbbells", "Dumbbells"], ["barbell_rack", "Barbell + rack"], ["bench", "Bench"], ["pullup_bar", "Pull-up bar"], ["dip_station", "Dip station"], ["cable", "Cable"], ["lat_pulldown", "Lat pulldown"]];

export function App() {
  const [state, setState] = useState<AppState>(() => load());
  const [tab, setTab] = useState<Tab>(state.profile ? "today" : "profile");
  const today = todayIso();
  useEffect(() => save(state), [state]);
  // Keyboard and screen-reader users land on the new section's heading after switching tabs.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    document.querySelector<HTMLElement>("main h1")?.focus();
  }, [tab]);

  const update = (patch: Partial<AppState>) => setState((s) => ({ ...s, ...patch }));
  const startDemo = () => { setState({ profile: demoProfile(today), log: demoLog(today), checkIns: {}, demo: true }); setTab("today"); };

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <span className="brand-name">AI Fitness Coach</span>
          {state.demo && <span className="badge">Demo data</span>}
        </div>
        <nav className="tabs" aria-label="Sections">
          {TABS.map(([id, label]) => (
            <button key={id} className={tab === id ? "tab active" : "tab"} aria-current={tab === id ? "page" : undefined} onClick={() => setTab(id)} disabled={!state.profile && id !== "profile"}>
              {label}
            </button>
          ))}
        </nav>
      </header>
      <main className="main">
        {tab === "profile" && <ProfileView state={state} onSave={(profile) => { update({ profile, demo: false }); setTab("today"); }} onDemo={startDemo} onReset={() => { clearAll(); setState(EMPTY); }} />}
        {state.profile && tab === "today" && <TodayView profile={state.profile} log={state.log} today={today} checkIn={state.checkIns[today]} onCheckIn={(c) => update({ checkIns: { ...state.checkIns, [today]: c } })} />}
        {state.profile && tab === "week" && <WeekView profile={state.profile} log={state.log} today={today} />}
        {state.profile && tab === "log" && <LogView state={state} today={today} onChange={(log) => update({ log })} onImport={(s) => setState(s)} />}
        {state.profile && tab === "coach" && <CoachView profile={state.profile} log={state.log} today={today} checkIn={state.checkIns[today]} />}
      </main>
      <footer className="foot">Your data stays in this browser. Not medical advice: for pain, dizziness or chest symptoms, see a professional.</footer>
    </div>
  );
}

function TodayView({ profile, log, today, checkIn, onCheckIn }: { profile: Profile; log: LogEntry[]; today: string; checkIn?: CheckIn; onCheckIn: (c: CheckIn) => void }) {
  const session = useMemo(() => todaySession(profile, log, today, checkIn), [profile, log, today, checkIn]);
  const zones = hrZones(maxHrFor(profile).value);
  const zone = session.zone ? zones[session.zone - 1] : null;
  const strength = session.strength ? strengthSession(session.strength.focus, profile.equipment, log, blockWeek(profile, log, today), { lightLegs: session.strength.lightLegs }) : null;
  const [draft, setDraft] = useState<CheckIn>(checkIn ?? { pain: 0, sharpPain: false, sleep: "good", fatigue: "normal" });

  return (
    <section aria-labelledby="today-h" className="stack">
      <div className={`card hero ${session.seeProfessional ? "warn" : ""}`}>
        <p className="eyebrow">Today · {new Date(today + "T12:00:00Z").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 id="today-h" className="hero-title" tabIndex={-1}>{label(session.kind)}{session.minutes ? ` · ${session.minutes} min` : ""}</h1>
        {zone && <p className="zone">Zone {zone.zone} · {zone.low}–{zone.high} bpm</p>}
        <p>{session.description}</p>
        {session.adjustments.length > 0 && <ul className="adjust">{session.adjustments.map((a) => <li key={a}>{a}</li>)}</ul>}
      </div>

      {strength && (
        <div className="card">
          <h2 className="h2">Strength{strength.deload ? " · lighter week" : ""}{strength.lightLegs ? " · light legs" : ""}</h2>
          <ul className="list">
            {strength.main.map((p) => <li key={p.exerciseId}><strong>{p.name}</strong> · {p.sets} × {p.reps}{p.loadKg ? ` · ${p.loadKg} kg` : ""}{p.note ? <span className="muted"> — {p.note}</span> : null}</li>)}
          </ul>
          <p className="muted">Runner's block: {strength.prehab.map((p) => `${p.name} ${p.sets} × ${p.reps}`).join(", ")}</p>
        </div>
      )}

      <form className="card" onSubmit={(e) => { e.preventDefault(); onCheckIn(draft); }}>
        <h2 className="h2">Morning check-in</h2>
        <div className="grid2">
          <label>Pain (0–10)
            <input type="number" min={0} max={10} value={draft.pain} onChange={(e) => setDraft({ ...draft, pain: clamp(Number(e.target.value), 0, 10) })} />
          </label>
          <label className="check"><input type="checkbox" checked={draft.sharpPain} onChange={(e) => setDraft({ ...draft, sharpPain: e.target.checked })} /> Sharp pain</label>
          <label>Sleep
            <select value={draft.sleep} onChange={(e) => setDraft({ ...draft, sleep: e.target.value as CheckIn["sleep"] })}><option value="good">Good</option><option value="ok">OK</option><option value="bad">Bad</option></select>
          </label>
          <label>Fatigue
            <select value={draft.fatigue} onChange={(e) => setDraft({ ...draft, fatigue: e.target.value as CheckIn["fatigue"] })}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select>
          </label>
        </div>
        <button className="primary" type="submit">Update today's session</button>
      </form>
    </section>
  );
}

function WeekView({ profile, log, today }: { profile: Profile; log: LogEntry[]; today: string }) {
  const { phase, target, days } = useMemo(() => weekPlan(profile, log, today), [profile, log, today]);
  const zones = hrZones(maxHrFor(profile).value);
  return (
    <section aria-labelledby="week-h" className="stack">
      <div className="card">
        <p className="eyebrow">Phase: {phase.phase}</p>
        <h1 id="week-h" className="h1" tabIndex={-1}>This week · {target.minutes} min of running</h1>
        <p className="muted">{phase.reason} {target.reason}</p>
      </div>
      <ol className="week">
        {days.map((d, i) => (
          <li key={d.date} className={`day ${d.date === today ? "is-today" : ""}`}>
            <span className="dname">{DAY_NAMES[i]}</span>
            <span className="dbody">
              {d.run && <span><strong>{label(d.run.type)}</strong> {d.run.minutes} min · zone {d.run.zone} ({zones[d.run.zone - 1].low}–{zones[d.run.zone - 1].high} bpm)</span>}
              {d.strength && <span><strong>Strength</strong> · {d.strength.focus}{d.strength.lightLegs ? " (light legs)" : ""}</span>}
              {d.rest && <span className="muted">Rest</span>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function LogView({ state, today, onChange, onImport }: { state: AppState; today: string; onChange: (l: LogEntry[]) => void; onImport: (s: AppState) => void }) {
  const blank = { date: today, type: "easy" as RunType | "strength", minutes: 30, pain: 0, focus: "full" as StrengthLog["focus"], heavyLegs: true };
  const [form, setForm] = useState(blank);
  // The entry being edited, by reference: indexes shift when rows are deleted or a file is imported.
  const [editing, setEditing] = useState<LogEntry | null>(null);
  const [error, setError] = useState<string | null>(null);
  const indexed = state.log.map((e, i) => ({ e, i })).sort((a, b) => (a.e.date < b.e.date ? 1 : -1));

  const submit = () => {
    const at = editing ? state.log.indexOf(editing) : -1;
    if (editing && at < 0) { setEditing(null); setForm(blank); setError("That entry no longer exists; nothing was changed."); return; }
    const keep = editing;
    const entry: LogEntry = form.type === "strength"
      ? { kind: "strength", date: form.date, focus: form.focus, heavyLegs: form.heavyLegs, exercises: keep?.kind === "strength" ? keep.exercises : [] }
      : { kind: "run", date: form.date, type: form.type, durationMin: clamp(form.minutes, 1, 600), pain: clamp(form.pain, 0, 10) };
    // Same checks as imports and the coach endpoint: a bad entry never reaches storage.
    if (!validEntry(entry) || entry.date > today) { setError("Check the date and the numbers: this entry can't be saved."); return; }
    setError(null);
    onChange(at < 0 ? [...state.log, entry] : state.log.map((x, i) => (i === at ? entry : x)));
    setEditing(null);
    setForm(blank);
  };
  const edit = (i: number) => {
    const e = state.log[i];
    setEditing(e);
    setForm(e.kind === "run" ? { ...blank, date: e.date, type: e.type, minutes: e.durationMin, pain: e.pain } : { ...blank, date: e.date, type: "strength", focus: e.focus, heavyLegs: e.heavyLegs });
    document.getElementById("log-h")?.focus();
  };
  const exportFile = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `training-log-${today}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <section aria-labelledby="log-h" className="stack">
      <form className="card" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <h1 id="log-h" className="h1" tabIndex={-1}>{editing === null ? "Log a session" : "Edit session"}</h1>
        <div className="grid2">
          <label>Date<input type="date" required value={form.date} max={today} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
          <label>Type
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as RunType | "strength" })}>
              <option value="easy">Easy run</option><option value="long">Long run</option><option value="recovery">Recovery run</option>
              <option value="tempo">Tempo</option><option value="intervals">Intervals</option><option value="strength">Strength session</option>
            </select>
          </label>
          {form.type !== "strength" ? <>
            <label>Minutes<input type="number" required min={1} max={600} value={form.minutes} onChange={(e) => setForm({ ...form, minutes: Number(e.target.value) })} /></label>
            <label>Pain during or after (0–10)<input type="number" required min={0} max={10} value={form.pain} onChange={(e) => setForm({ ...form, pain: Number(e.target.value) })} /></label>
          </> : <>
            <label>Focus<select value={form.focus} onChange={(e) => setForm({ ...form, focus: e.target.value as StrengthLog["focus"] })}><option value="full">Full body</option><option value="upper">Upper body</option><option value="lower">Lower body</option></select></label>
            <label className="check"><input type="checkbox" checked={form.heavyLegs} onChange={(e) => setForm({ ...form, heavyLegs: e.target.checked })} /> Heavy leg work</label>
          </>}
        </div>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="row gap">
          <button className="primary" type="submit">{editing === null ? "Add" : "Save changes"}</button>
          {editing !== null && <button type="button" onClick={() => { setEditing(null); setForm(blank); setError(null); }}>Cancel</button>}
        </div>
      </form>
      <div className="card">
        <div className="row"><h2 className="h2">History</h2>
          <span className="row gap">
            <button onClick={exportFile}>Export</button>
            <label className="file">Import<input type="file" accept="application/json" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const s = parseImport(await f.text()); if (s) { setError(null); setEditing(null); setForm(blank); onImport(s); } else setError("That file isn't a training-log export."); }} /></label>
          </span>
        </div>
        {indexed.length === 0 ? <p className="muted">Nothing logged yet.</p> : (
          <ul className="list">
            {indexed.slice(0, 60).map(({ e, i }) => (
              <li key={`${e.date}-${e.kind}-${i}`} className="row">
                <span>{e.date} · {e.kind === "run" ? `${label(e.type)} ${e.durationMin} min${e.pain ? ` · pain ${e.pain}` : ""}` : `Strength (${e.focus}${e.heavyLegs ? ", heavy legs" : ""})`}</span>
                <span className="row gap">
                  <button aria-label={`Edit ${e.date} ${e.kind}`} onClick={() => edit(i)}>Edit</button>
                  <button aria-label={`Delete ${e.date} ${e.kind}`} onClick={() => { onChange(state.log.filter((_, j) => j !== i)); if (editing === e) { setEditing(null); setForm(blank); } }}>Delete</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function CoachView({ profile, log, today, checkIn }: { profile: Profile; log: LogEntry[]; today: string; checkIn?: CheckIn }) {
  const [question, setQuestion] = useState("What should I do today, and why?");
  const [token, setToken] = useState(() => { try { return localStorage.getItem(TOKEN_KEY) ?? ""; } catch { return ""; } });
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ask = async () => {
    setBusy(true); setError(null);
    try { localStorage.setItem(TOKEN_KEY, token); } catch { /* ignore */ }
    const r = await askCoach({ question, profile, log, today, checkIn, token });
    if ("answer" in r) setAnswer(r.answer); else setError(r.error);
    setBusy(false);
  };
  return (
    <section aria-labelledby="coach-h" className="stack">
      <form className="card" onSubmit={(e) => { e.preventDefault(); void ask(); }}>
        <h1 id="coach-h" className="h1" tabIndex={-1}>Ask the coach</h1>
        <p className="muted">Training decisions come from the plan's rules; the coach explains them. It won't diagnose or advise on supplements or medication.</p>
        <label>Your question<textarea rows={3} maxLength={600} value={question} onChange={(e) => setQuestion(e.target.value)} /></label>
        <label>Access code<input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} /></label>
        <button className="primary" type="submit" disabled={busy || !question.trim()}>{busy ? "Thinking…" : "Ask"}</button>
      </form>
      {answer && <div className="card answer" aria-live="polite">{answer}</div>}
      {error && <p role="alert" className="error">{error}</p>}
    </section>
  );
}

function ProfileView({ state, onSave, onDemo, onReset }: { state: AppState; onSave: (p: Profile) => void; onDemo: () => void; onReset: () => void }) {
  const p0 = state.profile;
  const [p, setP] = useState<Profile>(p0 && !state.demo ? p0 : { age: 35, sex: "female", heightCm: 168, weightKg: 65, goal: { kind: "general" }, equipment: [], runDaysPerWeek: 3, strengthDaysPerWeek: 2, activity: "light" });
  const set = (patch: Partial<Profile>) => setP({ ...p, ...patch });
  return (
    <section aria-labelledby="profile-h" className="stack">
      {!p0 && (
        <div className="card hero">
          <h1 id="profile-h" className="hero-title" tabIndex={-1}>A coach whose training rules you can read.</h1>
          <p>Set up your profile, or look around with a fictional runner first.</p>
          <button className="primary" onClick={onDemo}>Try the demo</button>
        </div>
      )}
      <form className="card" onSubmit={(e) => { e.preventDefault(); onSave(p); }}>
        {p0 ? <h1 id="profile-h" className="h1" tabIndex={-1}>Your profile</h1> : <h2 className="h2">Set up</h2>}
        <div className="grid2">
          <label>Age<input type="number" min={18} max={LIMITS.age[1]} required value={p.age} onChange={(e) => set({ age: Number(e.target.value) })} /></label>
          <label>Sex (for energy estimates)<select value={p.sex} onChange={(e) => set({ sex: e.target.value as Profile["sex"] })}><option value="female">Female</option><option value="male">Male</option></select></label>
          <label>Height (cm)<input type="number" min={120} max={230} required value={p.heightCm} onChange={(e) => set({ heightCm: Number(e.target.value) })} /></label>
          <label>Weight (kg)<input type="number" min={LIMITS.weightKg[0]} max={LIMITS.weightKg[1]} step="0.1" required value={p.weightKg} onChange={(e) => set({ weightKg: Number(e.target.value) })} /></label>
          <label>Max heart rate (optional)<input type="number" min={120} max={230} value={p.maxHr ?? ""} onChange={(e) => set({ maxHr: e.target.value ? Number(e.target.value) : undefined })} /></label>
          <label>Daily activity<select value={p.activity} onChange={(e) => set({ activity: e.target.value as Profile["activity"] })}><option value="sedentary">Mostly sitting</option><option value="light">Light</option><option value="moderate">Moderate</option><option value="high">High</option></select></label>
          <label>Runs per week<input type="number" min={2} max={6} value={p.runDaysPerWeek} onChange={(e) => set({ runDaysPerWeek: clamp(Number(e.target.value), 2, 6) })} /></label>
          <label>Strength sessions per week<input type="number" min={0} max={3} value={p.strengthDaysPerWeek} onChange={(e) => set({ strengthDaysPerWeek: clamp(Number(e.target.value), 0, 3) })} /></label>
          <label>Goal
            <select value={p.goal.kind} onChange={(e) => set({ goal: e.target.value === "event" ? { kind: "event", date: "", distanceKm: 21 } : e.target.value === "weight" ? { kind: "weight", targetKg: p.weightKg } : { kind: "general" } })}>
              <option value="general">Get fitter</option><option value="event">An event</option><option value="weight">A weight goal</option>
            </select>
          </label>
          {p.goal.kind === "event" && <>
            <label>Event date<input type="date" required value={p.goal.date} onChange={(e) => set({ goal: { ...(p.goal as Extract<Profile["goal"], { kind: "event" }>), date: e.target.value } })} /></label>
            <label>Distance (km)<input type="number" min={1} max={400} value={p.goal.distanceKm} onChange={(e) => set({ goal: { ...(p.goal as Extract<Profile["goal"], { kind: "event" }>), distanceKm: Number(e.target.value) } })} /></label>
          </>}
          {p.goal.kind === "weight" && <label>Target weight (kg)<input type="number" min={LIMITS.weightKg[0]} max={LIMITS.weightKg[1]} step="0.1" value={p.goal.targetKg} onChange={(e) => set({ goal: { kind: "weight", targetKg: Number(e.target.value) } })} /></label>}
        </div>
        <fieldset className="equip"><legend>Equipment</legend>
          {EQUIPMENT.map(([id, name]) => (
            <label key={id} className="check"><input type="checkbox" checked={p.equipment.includes(id)} onChange={(e) => set({ equipment: e.target.checked ? [...p.equipment, id] : p.equipment.filter((x) => x !== id) })} /> {name}</label>
          ))}
        </fieldset>
        <div className="row gap">
          <button className="primary" type="submit">Save profile</button>
          {p0 && <button type="button" onClick={() => { if (window.confirm("Delete your profile, log, check-ins and coach access code from this browser?")) onReset(); }}>Delete my data</button>}
        </div>
      </form>
    </section>
  );
}

const clamp = (n: number, lo: number, hi: number) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo);
function label(kind: string): string {
  return ({ rest: "Rest", easy: "Easy run", recovery: "Recovery run", long: "Long run", tempo: "Tempo run", intervals: "Intervals", strength: "Strength", "cross-training": "Cross-training" } as Record<string, string>)[kind] ?? kind;
}
