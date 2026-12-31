import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase, configured } from "./lib/supabase";
import { Volume2, VolumeX, Maximize, Settings, X, LogIn, LogOut, Radio, Sparkles, RotateCcw, Pause, Play, Rocket, Clock3 } from "lucide-react";

type State = {
  id: number;
  mode: "normal" | "paused" | "special" | "celebration";
  target_at: string | null;
  paused_remaining_ms: number | null;
  updated_at: string;
  updated_by: string | null;
};

const OFFICIAL = Date.parse("2027-01-01T00:00:00+01:00");
const emptyState: State = {
  id: 1, mode: "normal", target_at: new Date(OFFICIAL).toISOString(),
  paused_remaining_ms: null, updated_at: new Date().toISOString(), updated_by: null
};

function getRemaining(state: State, now: number) {
  if (state.mode === "paused") return Math.max(0, state.paused_remaining_ms ?? 0);
  if (state.mode === "celebration") return 0;
  return Math.max(0, Date.parse(state.target_at ?? new Date(OFFICIAL).toISOString()) - now);
}
function parts(ms: number) {
  const total = Math.ceil(ms / 1000);
  return { days: Math.floor(total / 86400), hours: Math.floor(total % 86400 / 3600), minutes: Math.floor(total % 3600 / 60), seconds: total % 60, total };
}
function pad(n: number) { return String(n).padStart(2, "0"); }

export default function App() {
  const [state, setState] = useState<State>(emptyState);
  const [serverReady, setServerReady] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [serverOffset, setServerOffset] = useState(0);
  const [sound, setSound] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [session, setSession] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [busy, setBusy] = useState(false);
  const [visitors, setVisitors] = useState(1);
  const [customDate, setCustomDate] = useState("2027-01-01");
  const [customTime, setCustomTime] = useState("00:00:00");
  const [days, setDays] = useState("0");
  const [hours, setHours] = useState("0");
  const [minutes, setMinutes] = useState("0");
  const [seconds, setSeconds] = useState("30");
  const [history, setHistory] = useState<any[]>([]);
  const lastSecond = useRef<number | null>(null);
  const audioCtx = useRef<AudioContext | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now() + serverOffset), 50);
    return () => clearInterval(t);
  }, [serverOffset]);

  useEffect(() => {
    if (!supabase) return;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let alive = true;
    (async () => {
      const sentAt = Date.now();
      const { data: serverNow } = await supabase.rpc("get_server_time");
      const receivedAt = Date.now();
      if (serverNow) setServerOffset(Date.parse(serverNow) - (sentAt + receivedAt) / 2);
      const { data, error } = await supabase.from("countdown_state").select("*").eq("id", 1).single();
      if (!error && data && alive) setState(data as State);
      setServerReady(!error);
      channel = supabase.channel("new-year-2027-live", { config: { presence: { key: crypto.randomUUID() } } });
      channel.on("postgres_changes", { event: "*", schema: "public", table: "countdown_state", filter: "id=eq.1" }, payload => {
        if (payload.new) setState(payload.new as State);
      }).on("presence", { event: "sync" }, () => {
        const presence = channel?.presenceState() ?? {};
        setVisitors(Object.values(presence).reduce((n: number, v: any) => n + v.length, 0));
      }).subscribe(async status => {
        if (status === "SUBSCRIBED") await channel?.track({ online_at: new Date().toISOString() });
      });
      const { data: auth } = await supabase.auth.getSession();
      if (alive) setSession(auth.session);
      supabase.auth.onAuthStateChange((_event, s) => { setSession(s); });
    })();
    return () => { alive = false; if (channel) supabase.removeChannel(channel); };
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user) { setIsAdmin(false); return; }
    supabase.from("admin_users").select("user_id").eq("user_id", session.user.id).maybeSingle()
      .then(({ data }) => setIsAdmin(Boolean(data)));
  }, [session]);

  const remaining = getRemaining(state, now);
  const time = parts(remaining);
  const finalMode = state.mode === "special" || (state.mode !== "paused" && remaining <= 30000 && remaining > 0);
  const celebration = state.mode === "celebration" || (state.mode !== "paused" && remaining === 0);
  const finalNumber = Math.max(0, Math.min(30, time.total));

  useEffect(() => {
    if (!sound || !finalMode || time.total <= 0 || time.total > 30 || lastSecond.current === time.total) return;
    lastSecond.current = time.total;
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      audioCtx.current ??= new Ctx();
      const ctx = audioCtx.current;
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = "sine"; osc.frequency.value = 520 + (30 - time.total) * 13;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
      osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.2);
    } catch {}
  }, [sound, finalMode, time.total]);

  useEffect(() => {
    if (!celebration) return;
    const c = document.querySelector("canvas") as HTMLCanvasElement | null;
    if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    let raf = 0;
    const particles = Array.from({ length: 170 }, () => ({
      x: Math.random() * c.width, y: Math.random() * c.height,
      vx: (Math.random() - .5) * 5, vy: Math.random() * -5 - 1,
      life: Math.random() * 100 + 50, size: Math.random() * 3 + 1
    }));
    const draw = () => {
      ctx.clearRect(0, 0, c.width, c.height);
      for (const p of particles) {
        p.x += p.vx; p.y += p.vy; p.vy += .045; p.life--;
        ctx.fillStyle = `hsla(${38 + Math.random() * 25}, 95%, ${55 + Math.random() * 25}%, ${Math.max(0, p.life / 130)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        if (p.life <= 0 || p.y > c.height) { p.x = Math.random() * c.width; p.y = c.height + 5; p.vy = -Math.random() * 6 - 2; p.life = 120; }
      }
      raf = requestAnimationFrame(draw);
    };
    c.width = window.innerWidth * devicePixelRatio; c.height = window.innerHeight * devicePixelRatio;
    ctx.scale(devicePixelRatio, devicePixelRatio); draw();
    return () => cancelAnimationFrame(raf);
  }, [celebration]);

  const callAdmin = useCallback(async (fn: string, args: Record<string, any> = {}) => {
    if (!supabase || !isAdmin) return;
    setBusy(true); setLoginError("");
    const { error } = await supabase.rpc(fn, args);
    if (error) setLoginError(error.message);
    setBusy(false);
    const { data } = await supabase.from("countdown_state").select("*").eq("id", 1).single();
    if (data) setState(data as State);
    const { data: logs } = await supabase.from("admin_audit").select("*").order("created_at", { ascending: false }).limit(8);
    if (logs) setHistory(logs);
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin || !supabase) return;
    supabase.from("admin_audit").select("*").order("created_at", { ascending: false }).limit(8).then(({ data }) => { if (data) setHistory(data); });
  }, [isAdmin, state.updated_at]);

  const login = async (e: React.FormEvent) => {
    e.preventDefault(); if (!supabase) return;
    setLoginError(""); setBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setLoginError(error.message);
    else {
      const { data: role } = await supabase.from("admin_users").select("user_id").eq("user_id", data.user.id).maybeSingle();
      if (!role) { await supabase.auth.signOut(); setLoginError("Ce compte n'est pas autorisé à administrer le site."); }
      else setIsAdmin(true);
    }
    setBusy(false);
  };
  const logout = async () => { await supabase?.auth.signOut(); setSession(null); setIsAdmin(false); };
  const fullscreen = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); };

  const setCustom = () => {
    const iso = new Date(`${customDate}T${customTime}+01:00`).toISOString();
    void callAdmin("admin_set_target", { p_target_at: iso });
  };
  const setDuration = () => {
    const ms = ((+days * 86400) + (+hours * 3600) + (+minutes * 60) + (+seconds)) * 1000;
    void callAdmin("admin_set_duration", { p_duration_ms: Math.max(0, ms) });
  };
  const clockLabel = useMemo(() => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short" }).format(new Date(now)), [now]);

  return <main className={finalMode ? "app finale" : celebration ? "app celebration" : "app"}>
    <canvas className="fx-canvas" aria-hidden="true" />
    <div className="stars" />
    <header className="topbar">
      <div className="brand"><span className="brand-mark">✦</span><span>NEW YEAR <b>2027</b></span></div>
      <div className="live"><i /> LIVE <span className="zone">EUROPE / PARIS</span></div>
      <div className="tools">
        <button className="icon-btn" title={sound ? "Couper le son" : "Activer le son"} onClick={() => setSound(!sound)}>{sound ? <Volume2 /> : <VolumeX />}</button>
        <button className="icon-btn" title="Plein écran" onClick={fullscreen}><Maximize /></button>
        <button className="icon-btn" title="Administration" onClick={() => setAdminOpen(true)}><Settings /></button>
      </div>
    </header>

    <section className="hero">
      <div className="eyebrow"><span /> THE WORLDWIDE COUNTDOWN <span /></div>
      {celebration ? <>
        <div className="celebrate-kicker">✧ 01 JANVIER 2027 · 00:00 ✧</div>
        <h1 className="goodyear">BONNE ANNÉE <em>2027</em> !</h1>
        <p className="subtitle">Une nouvelle année commence.</p>
        <div className="celebrate-line">QUE CETTE ANNÉE SOIT EXTRAORDINAIRE</div>
      </> : <>
        <p className="headline">{finalMode ? "LE MONDE RETIENT SON SOUFFLE..." : "ADIEU 2026 DANS..."}</p>
        {state.mode === "paused" && <div className="paused-pill">COMPTE À REBOURS EN PAUSE</div>}
        {finalMode ? <div key={finalNumber} className="final-number">{finalNumber}</div> :
          <div className="countdown">
            {[["JOURS", time.days], ["HEURES", time.hours], ["MINUTES", time.minutes], ["SECONDES", time.seconds]].map(([label, value]) =>
              <div className="time-unit" key={label as string}><div className="number">{label === "JOURS" ? value : pad(Number(value))}</div><div className="unit-label">{label}</div></div>)}
          </div>}
        <div className="under-line"><span /> <span className="under-text">LE COMPTE À REBOURS EST LANCÉ</span> <span /></div>
      </>}
      <div className="bottom-meta"><span><Clock3 size={14} /> {clockLabel}</span><span><Radio size={14} /> {serverReady ? "SYNCHRONISÉ AU SERVEUR" : configured ? "CONNEXION EN COURS" : "MODE DÉMO LOCAL"}</span><span><i className="tiny-dot" /> {visitors} EN LIGNE</span></div>
    </section>

    <footer><span>© 2026 — NEW YEAR LIVE EXPERIENCE</span><span>MADE FOR THE MOMENT THAT MATTERS <Sparkles size={12} /></span></footer>

    {adminOpen && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setAdminOpen(false); }}>
      <section className="admin-panel">
        <div className="admin-head"><div><div className="admin-overline">CONTROL ROOM / 2027</div><h2>Administration</h2></div><button className="icon-btn" onClick={() => setAdminOpen(false)}><X /></button></div>
        {!configured && <div className="notice warning">Supabase n'est pas configuré. Le site fonctionne en aperçu local. Configure les variables du fichier .env pour activer le contrôle global.</div>}
        {!isAdmin ? <form className="login-form" onSubmit={login}>
          <div className="lock-icon"><LogIn /></div><h3>Accès administrateur</h3><p>Connecte-toi avec un compte autorisé.</p>
          <label>ADRESSE E-MAIL<input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="admin@exemple.fr" /></label>
          <label>MOT DE PASSE<input type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="••••••••••" /></label>
          {loginError && <div className="error">{loginError}</div>}
          <button className="gold-button" disabled={!configured || busy}>{busy ? "CONNEXION..." : "SE CONNECTER"}</button>
        </form> : <div className="admin-content">
          <div className="status-grid">
            <div className="status-card"><small>ÉTAT</small><b>{state.mode.toUpperCase()}</b></div>
            <div className="status-card"><small>VISITEURS EN LIGNE</small><b>{visitors}</b></div>
            <div className="status-card"><small>SYNCHRONISATION</small><b className="green">● LIVE</b></div>
          </div>
          <div className="admin-section"><h3>Contrôle du compte à rebours</h3>
            <div className="admin-actions">
              <button onClick={() => void callAdmin("admin_pause")} disabled={busy || state.mode === "paused"}><Pause size={15}/> PAUSE</button>
              <button onClick={() => void callAdmin("admin_resume")} disabled={busy || state.mode !== "paused"}><Play size={15}/> REPRENDRE</button>
              <button onClick={() => void callAdmin("admin_reset_normal")} disabled={busy}><RotateCcw size={15}/> TEMPS NORMAL</button>
            </div>
            <button className="launch-button" onClick={() => void callAdmin("admin_start_final30")} disabled={busy}><Rocket size={17}/> LANCER LES 30 DERNIÈRES SECONDES</button>
            <button className="cancel-button" onClick={() => void callAdmin("admin_reset_normal")} disabled={busy}>ANNULER LA SÉQUENCE ET REVENIR AU TEMPS NORMAL</button>
          </div>
          <div className="admin-section"><h3>Définir une durée</h3><div className="duration-inputs">
            {[["Jours",days,setDays],["Heures",hours,setHours],["Minutes",minutes,setMinutes],["Secondes",seconds,setSeconds]].map(([l,v,s]: any) => <label key={l}>{l}<input type="number" min="0" value={v} onChange={e => s(e.target.value)} /></label>)}
          </div><button className="gold-button" onClick={setDuration} disabled={busy}>MODIFIER LE TEMPS</button></div>
          <div className="admin-section"><h3>Date et heure personnalisées</h3><div className="date-inputs"><label>DATE<input type="date" value={customDate} onChange={e => setCustomDate(e.target.value)} /></label><label>HEURE<input type="time" step="1" value={customTime} onChange={e => setCustomTime(e.target.value)} /></label></div><button className="gold-button" onClick={setCustom} disabled={busy}>APPLIQUER LA DATE</button></div>
          {loginError && <div className="error">{loginError}</div>}
          <div className="admin-section"><h3>Journal des actions</h3>{history.length ? history.map((h,i) => <div className="history-row" key={i}><span>{h.action}</span><small>{new Date(h.created_at).toLocaleString("fr-FR")}</small></div>) : <p className="muted">Aucune action récente.</p>}</div>
          <button className="logout" onClick={logout}><LogOut size={15}/> DÉCONNEXION</button>
        </div>}
      </section>
    </div>}
  </main>;
}
