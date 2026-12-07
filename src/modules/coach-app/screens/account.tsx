'use client';
/** Account: your plan, appearance, password, sign out, and a clean reset. */
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ChevronRight, LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { coachSetPassword, coachSignOut, resetProgress } from '../actions';
import { PAPER_ID, daysUntil, fmtDate, newProgress, type Theme } from '../model';
import { useCoach } from '../provider';
import { Confirm, Segmented, Sheet, Switch } from '../ui';
import { ExamDatePicker, MinutesPicker } from './plan-controls';
import { PageHead, SyncNote } from './shell';

export function Account() {
  const { progress, update, name, email, userId, replace, toast, flush } = useCoach();
  const router = useRouter();
  const params = useSearchParams();
  const [now] = useState(() => Date.now());
  const [sheet, setSheet] = useState<'date' | 'minutes' | 'password' | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [examAt, setExamAt] = useState(progress.state.examAt ?? now);
  const [booked, setBooked] = useState(progress.examBooked);
  const [minutes, setMinutes] = useState(progress.state.dailyMinutes);
  const [pw, setPw] = useState('');
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (params?.get('set-password') === '1') setSheet('password');
  }, [params]);

  useEffect(() => {
    if (sheet === 'date') { setExamAt(progress.state.examAt ?? now); setBooked(progress.examBooked); }
    if (sheet === 'minutes') setMinutes(progress.state.dailyMinutes);
    if (sheet === 'password') { setPw(''); setPwErr(null); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed the sheet when it opens
  }, [sheet]);

  const setPrefs = (patch: Partial<typeof progress.prefs>) => update((p) => ({ ...p, settingsAt: Date.now(), prefs: { ...p.prefs, ...patch } }));
  const exam = progress.state.examAt ?? now;

  const saveDate = () => {
    update((p) => ({ ...p, settingsAt: Date.now(), examBooked: booked, state: { ...p.state, examAt } }));
    setSheet(null);
    toast('Exam date updated. Your plan follows it from today.');
  };
  const saveMinutes = () => {
    update((p) => ({ ...p, settingsAt: Date.now(), state: { ...p.state, dailyMinutes: minutes } }));
    setSheet(null);
    toast(`Daily sessions now plan for ${minutes} minutes.`);
  };
  const savePassword = async () => {
    setBusy(true);
    const r = await coachSetPassword({ password: pw }).catch(() => ({ ok: false as const, error: 'Couldn’t reach the server.' }));
    setBusy(false);
    if (!r.ok) { setPwErr(r.error); return; }
    setSheet(null);
    toast('Password updated.');
    if (params?.get('set-password')) router.replace('/coach/account');
  };
  const doReset = async () => {
    const t = Date.now();
    const fresh = { ...newProgress(userId, t), resetAt: t };
    const r = await resetProgress({ paperId: PAPER_ID, baseVersion: null, data: fresh }).catch(() => ({ ok: false as const }));
    if (!r.ok) { toast('Couldn’t reset right now. Check your connection.'); return; }
    replace(fresh, r.version);
    router.replace('/coach/setup');
  };
  const signOut = async () => {
    await flush();
    await coachSignOut();
  };

  const Row = ({ label, value, onClick }: { label: string; value: string; onClick: () => void }) => (
    <button type="button" className="row" onClick={onClick}>
      <span className="grow"><span className="sub">{label}</span><span className="title">{value}</span></span>
      <ChevronRight className="chev" size={20} aria-hidden />
    </button>
  );

  return (
    <div className="page">
      <PageHead title="Account" avatar={false} />
      <div className="stack-lg">
        <section className="card" style={{ overflow: 'hidden' }} aria-label="You">
          <div className="row" style={{ minHeight: 72 }}>
            <span style={{ width: 48, height: 48, borderRadius: 24, display: 'grid', placeItems: 'center', background: 'var(--act-wash)', color: 'var(--act)', font: '700 20px/1 var(--display)', flex: 'none' }}>{(name ?? email ?? '?').charAt(0).toUpperCase()}</span>
            <span className="grow"><span className="title">{name ?? 'Your account'}</span><span className="sub">{email}</span></span>
          </div>
        </section>

        <section style={{ display: 'grid', gap: 10 }} aria-labelledby="plan-h">
          <h2 className="t-label" id="plan-h">Your plan · 3A2</h2>
          <div className="card rows" style={{ overflow: 'hidden' }}>
            <Row label={progress.examBooked ? 'Exam' : 'Target date'} value={`${fmtDate(exam)} · ${daysUntil(exam, now)} days`} onClick={() => setSheet('date')} />
            <Row label="Each day" value={`${progress.state.dailyMinutes} minutes`} onClick={() => setSheet('minutes')} />
          </div>
        </section>

        <section style={{ display: 'grid', gap: 10 }} aria-labelledby="app-h">
          <h2 className="t-label" id="app-h">Appearance</h2>
          <div className="card card-pad" style={{ display: 'grid', gap: 16 }}>
            <Segmented<Theme> label="Theme" value={progress.prefs.theme} onChange={(t) => setPrefs({ theme: t })} options={[{ value: 'system', label: 'Automatic' }, { value: 'light', label: 'Day' }, { value: 'dark', label: 'Night shift' }]} />
            <div className="kv" style={{ alignItems: 'center' }}>
              <span style={{ display: 'grid', gap: 2 }}><span style={{ fontWeight: 600 }}>Haptics</span><span className="t-small">A light tap when you answer (phones that support it).</span></span>
              <Switch label="Haptics" checked={progress.prefs.haptics} onChange={(v) => setPrefs({ haptics: v })} />
            </div>
          </div>
        </section>

        <section style={{ display: 'grid', gap: 10 }} aria-labelledby="sec-h">
          <h2 className="t-label" id="sec-h">Sign-in</h2>
          <div className="card rows" style={{ overflow: 'hidden' }}>
            <Row label="Password" value="Set a new password" onClick={() => setSheet('password')} />
            <button type="button" className="row" onClick={() => void signOut()}>
              <LogOut size={20} color="var(--ink-3)" aria-hidden />
              <span className="grow"><span className="title">Sign out</span></span>
            </button>
          </div>
          <SyncNote />
        </section>

        <section style={{ display: 'grid', gap: 10 }} aria-labelledby="data-h">
          <h2 className="t-label" id="data-h">Progress</h2>
          <div className="card card-pad" style={{ display: 'grid', gap: 12 }}>
            <p className="t-small" style={{ fontSize: 15 }}>Start 3A2 from zero: every answer, exam and setting for this paper is erased on all your devices.</p>
            <button type="button" className="btn btn-quiet" style={{ color: 'var(--bad)', justifySelf: 'start' }} onClick={() => setConfirmReset(true)}>Reset my progress</button>
          </div>
          <p className="t-small" style={{ fontSize: 13 }}>Lessons and questions in this pilot are drafts awaiting review by a certified power engineer. Power Eng Academy is independent and not affiliated with SOPEEC or any provincial authority.</p>
        </section>
      </div>

      <Sheet open={sheet === 'date'} onOpenChange={(o) => setSheet(o ? 'date' : null)} title="When do you write?">
        <ExamDatePicker examAt={examAt} booked={booked} now={now} onChange={(t, b) => { setExamAt(t); setBooked(b); }} />
        <button className="btn btn-primary btn-block" style={{ marginTop: 20 }} onClick={saveDate}>Save</button>
      </Sheet>
      <Sheet open={sheet === 'minutes'} onOpenChange={(o) => setSheet(o ? 'minutes' : null)} title="Minutes a day">
        <MinutesPicker minutes={minutes} onChange={setMinutes} examAt={exam} now={now} />
        <button className="btn btn-primary btn-block" style={{ marginTop: 20 }} onClick={saveMinutes}>Save</button>
      </Sheet>
      <Sheet open={sheet === 'password'} onOpenChange={(o) => setSheet(o ? 'password' : null)} title="Set a new password">
        <form onSubmit={(e) => { e.preventDefault(); void savePassword(); }} style={{ display: 'grid', gap: 14 }}>
          <div className="field">
            <label htmlFor="cx-new-pw">New password</label>
            <input id="cx-new-pw" className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={!!pwErr} aria-describedby="cx-new-pw-hint" />
            {pwErr ? <p className="err" id="cx-new-pw-hint"><AlertCircle size={16} />{pwErr}</p> : <p className="t-small" id="cx-new-pw-hint">At least 8 characters.</p>}
          </div>
          <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? <span className="spin" /> : null}Save password</button>
        </form>
      </Sheet>
      <Confirm
        open={confirmReset} onOpenChange={setConfirmReset} danger title="Reset 3A2 progress?"
        body="Every answer, exam result and setting for 3A2 is erased on all your devices. This can’t be undone."
        confirm="Erase and start over" onConfirm={() => void doReset()}
      />
    </div>
  );
}
