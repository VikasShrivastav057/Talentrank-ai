'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle, Bell, BriefcaseBusiness, Check, ChevronDown, Circle, Clock3,
  BarChart3, FileText, FileUp, Filter, LayoutDashboard, LogOut, Mail, MapPin, MessageSquare,
  MoreHorizontal, Phone, Plus, Save, Search, Settings, ShieldCheck, Sparkles,
  UploadCloud, UserRoundSearch, Users, X,
} from 'lucide-react';
import { candidates, jobs as seedJobs, type Candidate } from '@/lib/demo-data';

type View = 'dashboard' | 'jobs' | 'upload' | 'talent' | 'candidates' | 'reports' | 'settings';
type Job = (typeof seedJobs)[number];
type User = { id: string; email: string; fullName: string; role: string };

const nav: Array<{ view: View; label: string; href: string; icon: typeof LayoutDashboard }> = [
  { view: 'dashboard', label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { view: 'jobs', label: 'Jobs', href: '/jobs', icon: BriefcaseBusiness },
  { view: 'upload', label: 'Upload candidates', href: '/upload-candidates', icon: FileUp },
  { view: 'talent', label: 'Talent pool', href: '/talent-pool', icon: UserRoundSearch },
  { view: 'candidates', label: 'Candidates', href: '/candidates', icon: Users },
  { view: 'reports', label: 'Reports', href: '/reports', icon: BarChart3 },
  { view: 'settings', label: 'Settings', href: '/settings', icon: Settings },
];

export function RecruiterApp({ initialView }: { initialView: View }) {
  const router = useRouter();
  const [view, setView] = useState<View>(initialView);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [showJobForm, setShowJobForm] = useState(false);
  const [jobList, setJobList] = useState<Job[]>(seedJobs);
  const [notice, setNotice] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [globalQuery, setGlobalQuery] = useState('');

  useEffect(() => {
    fetch('/api/auth/session').then(async (response) => {
      if (!response.ok) { router.replace('/login'); return; }
      const data = await response.json(); setUser(data.user);
    }).catch(() => router.replace('/login')).finally(() => setAuthLoading(false));
  }, [router]);

  function navigate(item: (typeof nav)[number]) {
    setView(item.view);
    router.push(item.href);
  }

  if (authLoading || !user) return <main className="auth-loading"><span className="brand-mark"><Sparkles size={18} /></span><p>Opening TalentRank AI…</p></main>;

  const initials = user.fullName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate(nav[0])}><span className="brand-mark"><Sparkles size={17} /></span><span>TalentRank <b>AI</b></span></button>
        <nav className="nav-list" aria-label="Main navigation">
          {nav.map((item) => <button className={view === item.view ? 'nav-item active' : 'nav-item'} key={item.view} onClick={() => navigate(item)}><item.icon size={18} /><span>{item.label}</span></button>)}
        </nav>
        <div className="sidebar-bottom">
          <button className="user-card" onClick={() => { setView('settings'); router.push('/settings'); }}><span className="avatar mint">{initials}</span><span><b>{user.fullName}</b><small>{user.role}</small></span><ChevronDown size={15} /></button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <label className="global-search"><Search size={17} /><input aria-label="Global search" value={globalQuery} onChange={(event) => setGlobalQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { setView('talent'); router.push(`/talent-pool?q=${encodeURIComponent(globalQuery)}`); } }} placeholder="Search candidates, jobs, skills..." /><kbd>Enter</kbd></label>
          <button className="icon-button" aria-label="Notifications" onClick={() => setNotice('You’re all caught up. No new alerts.')}><Bell size={18} /><span className="notification-dot" /></button>
        </header>
        {view === 'dashboard' && <Dashboard user={user} onCandidate={setSelected} onUpload={() => navigate(nav[2])} onTalent={() => navigate(nav[3])} onCandidates={() => navigate(nav[4])} />}
        {view === 'jobs' && <Jobs jobs={jobList} onCreate={() => setShowJobForm(true)} onCandidate={setSelected} />}
        {view === 'upload' && <UploadView setNotice={setNotice} />}
        {(view === 'talent' || view === 'candidates') && <TalentPool onCandidate={setSelected} title={view === 'candidates' ? 'Candidates' : 'Talent pool'} />}
        {view === 'reports' && <Reports />}
        {view === 'settings' && <SettingsView user={user} setUser={setUser} setNotice={setNotice} />}
      </main>
      {selected && <CandidateDetail candidate={selected} onClose={() => setSelected(null)} setNotice={setNotice} />}
      {showJobForm && <JobForm onClose={() => setShowJobForm(false)} onCreated={(job) => { setJobList((current) => [job, ...current]); setShowJobForm(false); setNotice('Job created and the JD was structured by AI.'); }} />}
      {notice && <div className="toast" role="status"><Check size={16} />{notice}<button aria-label="Dismiss" onClick={() => setNotice('')}><X size={14} /></button></div>}
    </div>
  );
}

function PageHeading({ eyebrow, title, copy, action }: { eyebrow: string; title: string; copy: string; action?: React.ReactNode }) {
  return <section className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{copy}</p></div>{action}</section>;
}

function Dashboard({ user, onCandidate, onUpload, onTalent, onCandidates }: { user: User; onCandidate: (candidate: Candidate) => void; onUpload: () => void; onTalent: () => void; onCandidates: () => void }) {
  return <div className="content">
    <PageHeading eyebrow="Recruiting workspace" title={`Good morning, ${user.fullName.split(' ')[0]}`} copy="Here’s where your candidate pipeline needs attention." action={<button className="primary-button" onClick={onUpload}><FileUp size={17} /> Upload candidates</button>} />
    <section className="metric-strip" aria-label="Recruiting overview">
      <div><span>Total candidates</span><strong>12,486</strong><small className="positive">+248 this month</small></div><div><span>Open jobs</span><strong>18</strong><small>5 closing soon</small></div><div><span>Strong matches</span><strong>312</strong><small className="positive">Score 80 or higher</small></div><div><span>Interviews</span><strong>27</strong><small>8 this week</small></div>
    </section>
    <section className="ranking-panel">
      <div className="panel-header"><div><p className="eyebrow">Active ranking</p><div className="job-title-row"><h2>Salesforce QA Engineer</h2><span className="status-pill">Open</span></div><p>Northstar Digital · Remote, US · 426 applicants</p></div><div className="header-actions"><button className="secondary-button" onClick={onTalent}><Sparkles size={16} /> Find in talent pool</button><button className="icon-button" aria-label="Job options"><MoreHorizontal size={18} /></button></div></div>
      <div className="match-summary"><span><i className="excellent" /><b>21</b> Excellent</span><span><i className="strong" /><b>57</b> Strong</span><span><i className="possible" /><b>93</b> Possible</span><span><i className="low" /><b>255</b> Lower match</span><button>Sorted by AI match <ChevronDown size={14} /></button></div>
      <CandidateTable items={candidates} onCandidate={onCandidate} />
      <div className="panel-footer"><p><ShieldCheck size={14} /> AI supports recruiter review. Scores never trigger automatic rejection.</p><button onClick={onCandidates}>View all 426 candidates</button></div>
    </section>
  </div>;
}

function CandidateTable({ items, onCandidate }: { items: Candidate[]; onCandidate: (candidate: Candidate) => void }) {
  return <div className="table-wrap"><table><thead><tr><th>Rank</th><th>Candidate</th><th>AI match</th><th>Relevant exp.</th><th>Matched evidence</th><th>Missing / unclear</th><th>Status</th></tr></thead><tbody>{items.map((candidate, index) => <tr key={candidate.id} onClick={() => onCandidate(candidate)} className="clickable-row"><td className="rank">{index + 1}</td><td><div className="candidate-cell"><span className={`avatar tone-${index % 5}`}>{candidate.initials}</span><span><b>{candidate.name}</b><small>{candidate.title}</small></span></div></td><td><div className="score-cell"><span className={candidate.score >= 90 ? 'score excellent-score' : 'score strong-score'}>{candidate.score}</span><span><b>{candidate.score >= 90 ? 'Excellent' : 'Strong'}</b><small>Evidence based</small></span></div></td><td>{candidate.relevantExperience} yrs</td><td><div className="skill-list">{candidate.matched.slice(0, 3).map((skill) => <span key={skill}>{skill}</span>)}</div></td><td><span className="missing">{candidate.missing[0]}</span></td><td><button className="status-button" onClick={(event) => event.stopPropagation()}>{candidate.status}<ChevronDown size={13} /></button></td></tr>)}</tbody></table></div>;
}

function Jobs({ jobs, onCreate, onCandidate }: { jobs: Job[]; onCreate: () => void; onCandidate: (candidate: Candidate) => void }) {
  return <div className="content"><PageHeading eyebrow="Job management" title="Jobs" copy="Structure job descriptions, rank applicants, and search your saved talent pool." action={<button className="primary-button" onClick={onCreate}><Plus size={17} /> Create job</button>} />
    <div className="view-toolbar"><label className="inline-search"><Search size={16} /><input placeholder="Search jobs or clients" /></label><button className="secondary-button"><Filter size={15} /> Filters</button></div>
    <section className="jobs-grid">{jobs.map((job) => <article className="job-card" key={job.id}><div className="job-card-top"><span className="job-icon"><BriefcaseBusiness size={18} /></span><button className="icon-plain" aria-label="Job options"><MoreHorizontal size={18} /></button></div><span className={job.status === 'Open' ? 'status-pill' : 'status-pill draft'}>{job.status}</span><h2>{job.title}</h2><p>{job.client} · {job.location}</p><div className="job-stats"><span><b>{job.applicants}</b> applicants</span><span><b>{job.strongMatches}</b> strong matches</span></div><div className="job-card-footer"><small>Updated {job.updated}</small><button onClick={() => onCandidate(candidates[0])}>Review ranking</button></div></article>)}</section>
  </div>;
}

function UploadView({ setNotice }: { setNotice: (notice: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState<Array<{ filename: string; status: string; candidate?: string; error?: string }>>([]);
  const [jobId, setJobId] = useState('sf-qa');
  function pick(list: FileList | null) { if (list) setFiles((current) => [...current, ...Array.from(list)]); }
  async function processFiles() {
    if (!files.length) return setNotice('Choose at least one resume to process.');
    setProcessing(true); setResults([]);
    try {
      const completed: Array<{ filename: string; status: string; candidate?: string; error?: string }> = [];
      for (const file of files) {
        const response = await fetch(`/api/upload?jobId=${encodeURIComponent(jobId)}`, { method: 'POST', headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) }, body: file });
        const payload = await response.json();
        completed.push(...(payload.results ?? [{ filename: file.name, status: 'failed', error: payload.error }]));
        setResults([...completed]);
      }
      setNotice('Resume batch finished processing.');
    }
    catch { setNotice('The upload could not be completed. Files already processed remain saved.'); }
    finally { setProcessing(false); }
  }
  const processed = results.filter((item) => item.status === 'processed').length;
  const duplicates = results.filter((item) => item.status === 'duplicate').length;
  const failed = results.filter((item) => item.status === 'failed').length;
  return <div className="content narrow-content"><PageHeading eyebrow="Candidate intake" title="Bulk resume upload" copy="Add authorized applicant files. Each resume is stored privately, parsed once, and linked to one candidate master profile." />
    <section className="upload-layout"><div className="upload-main"><label className="field-label">Match candidates to job<select value={jobId} onChange={(event) => setJobId(event.target.value)}><option value="sf-qa">Salesforce QA Engineer · Northstar Digital</option><option value="sf-migration">Salesforce Migration Tester · CivicBridge</option><option value="talent">Talent pool only · no current job</option></select></label>
      <div className="drop-zone" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); pick(event.dataTransfer.files); }}><span className="upload-icon"><UploadCloud size={25} /></span><h2>Drop resumes here</h2><p>PDF, DOCX, TXT, XLS or XLSX · files process independently</p><button className="secondary-button" onClick={() => inputRef.current?.click()}>Choose files</button><input ref={inputRef} type="file" hidden multiple accept=".pdf,.docx,.txt,.xls,.xlsx" onChange={(event) => pick(event.target.files)} /></div>
      {files.length > 0 && <div className="file-queue"><div className="queue-heading"><b>{processing ? `Processing ${files.length} resumes` : `${files.length} resumes ready`}</b><span>{processed} processed · {duplicates} duplicates · {failed} failed</span></div><div className="progress-track"><span style={{ width: `${results.length ? (results.length / files.length) * 100 : processing ? 42 : 0}%` }} /></div>{files.slice(0, 6).map((file, index) => { const result = results[index]; return <div className="file-row" key={`${file.name}-${index}`}><FileText size={16} /><span><b>{file.name}</b><small>{(file.size / 1024).toFixed(0)} KB</small></span>{result ? (result.status === 'failed' ? <AlertTriangle className="failed-icon" size={16} /> : <Check className="success-icon" size={16} />) : processing ? <Clock3 size={16} /> : <button className="remove-file" aria-label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))}><X size={14} /></button>}</div>; })}<div className="queue-actions"><button className="secondary-button" disabled={processing} onClick={() => { setFiles([]); setResults([]); }}>Clear queue</button><button className="primary-button" disabled={processing} onClick={processFiles}>{processing ? 'Processing securely…' : `Submit and process ${files.length} resumes`}</button></div></div>}
    </div><aside className="workflow-aside"><h3>Secure processing flow</h3>{['Private file storage', 'Duplicate detection', 'Resume parsing', 'AI candidate profile', 'Job-specific scoring', 'Saved to talent pool'].map((step, index) => <div key={step}><span>{index + 1}</span><p><b>{step}</b><small>{index === 1 ? 'Email, phone, profile URL and file fingerprint' : 'Runs independently for each file'}</small></p></div>)}<p className="safety-note"><ShieldCheck size={16} /> One unreadable file never stops the rest of the batch.</p></aside></section>
  </div>;
}

function TalentPool({ onCandidate, title }: { onCandidate: (candidate: Candidate) => void; title: string }) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const filtered = useMemo(() => { const terms = query.toLowerCase().split(/[+\s]+/).filter(Boolean); return candidates.filter((candidate) => !terms.length || terms.every((term) => JSON.stringify(candidate).toLowerCase().includes(term))); }, [query]);
  function search() { setSearching(true); setTimeout(() => setSearching(false), 650); }
  return <div className="content"><PageHeading eyebrow="Reusable candidate database" title={title} copy="12,486 permanent candidate profiles, searchable across skills, evidence, roles and application history." action={<button className="primary-button"><FileUp size={17} /> Add candidates</button>} />
    <section className="talent-search"><div><Sparkles size={20} /><span><b>Find candidates for a new requirement</b><small>Search profiles, best-fit roles and demonstrated resume evidence.</small></span></div><label><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && search()} placeholder="Salesforce + Migration + Government" /><button onClick={search}>{searching ? 'Searching…' : 'Search talent pool'}</button></label></section>
    <div className="filter-row">{['Skills', 'Current title', 'Best-fit role', 'Experience', 'Location', 'Industry', 'Certification', 'Status'].map((filter) => <button key={filter}>{filter}<ChevronDown size={13} /></button>)}</div>
    <section className="ranking-panel talent-results"><div className="panel-header"><div><h2>{query ? `${filtered.length} relevant candidates` : 'Recently updated candidates'}</h2><p>{query ? 'Semantic and structured profile matches, ordered by relevance' : 'Your full saved talent pool remains available for every future job.'}</p></div><button className="secondary-button">Sort: Relevance <ChevronDown size={14} /></button></div><CandidateTable items={filtered} onCandidate={onCandidate} /></section>
  </div>;
}

function Reports() {
  const bands = [{ label: 'Excellent match', value: 21, width: 18, tone: 'excellent' }, { label: 'Strong match', value: 57, width: 47, tone: 'strong' }, { label: 'Possible match', value: 93, width: 76, tone: 'possible' }, { label: 'Lower match', value: 255, width: 100, tone: 'low' }];
  return <div className="content"><PageHeading eyebrow="Recruiting insights" title="Reports" copy="Operational visibility across candidate quality, recruiter movement and active jobs." action={<button className="secondary-button" onClick={() => window.print()}><FileText size={16} /> Export report</button>} /><section className="metric-strip"><div><span>Applications reviewed</span><strong>1,284</strong><small className="positive">+14% this month</small></div><div><span>Review-to-contact</span><strong>28%</strong><small>Across open jobs</small></div><div><span>Contact-to-interview</span><strong>34%</strong><small className="positive">+3.2 points</small></div><div><span>Median review time</span><strong>1.8d</strong><small>Down from 2.4d</small></div></section><section className="report-grid"><article className="report-panel"><div className="panel-header"><div><h2>Match distribution</h2><p>Salesforce QA Engineer · 426 applicants</p></div></div><div className="report-bars">{bands.map((band) => <div key={band.label}><span>{band.label}</span><i><b className={band.tone} style={{ width: `${band.width}%` }} /></i><strong>{band.value}</strong></div>)}</div></article><article className="report-panel"><div className="panel-header"><div><h2>Pipeline movement</h2><p>Last 30 days</p></div></div><div className="pipeline-list">{[['AI Reviewed', 312], ['Recruiter Reviewed', 186], ['Shortlisted', 74], ['Contacted', 48], ['Interviewing', 27], ['Submitted', 16]].map(([label, value], index) => <div key={String(label)}><span>{index + 1}</span><p>{label}</p><b>{value}</b></div>)}</div></article></section></div>;
}

function SettingsView({ user, setUser, setNotice }: { user: User; setUser: (user: User) => void; setNotice: (notice: string) => void }) {
  const router = useRouter();
  const [weights, setWeights] = useState({ mustHave: 35, experience: 25, projects: 20, preferred: 10, evidence: 10 });
  const [saving, setSaving] = useState(false);
  const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
  async function save(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); setSaving(true); const form = new FormData(event.currentTarget); const payload = { fullName: form.get('fullName'), organizationName: form.get('organizationName'), ...weights }; try { const response = await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); const data = await response.json(); if (!response.ok) throw new Error(data.error); setUser(data.user); setNotice('Settings saved successfully.'); } catch (error) { setNotice(error instanceof Error ? error.message : 'Unable to save settings.'); } finally { setSaving(false); } }
  async function logout() { await fetch('/api/auth/logout', { method: 'POST' }); router.replace('/login'); router.refresh(); }
  return <div className="content narrow-content"><PageHeading eyebrow="Workspace administration" title="Settings" copy="Manage your recruiter profile, organization and evidence-based scoring defaults." /><form className="settings-layout" onSubmit={save}><section className="settings-main"><div className="settings-section"><div><h2>Recruiter profile</h2><p>This name appears in TalentRank AI and on recruiter notes.</p></div><div className="form-grid settings-fields"><label>Full name<input name="fullName" defaultValue={user.fullName} required /></label><label>Email address<input value={user.email} disabled /></label><label className="full-field">Organization name<input name="organizationName" defaultValue="TalentRank Recruiting" required /></label></div></div><div className="settings-section"><div><h2>Default scoring weights</h2><p>Every score remains candidate × specific job description. Weights must total 100.</p></div><div className="weight-list">{([['mustHave', 'Must-have skills & technologies', 35], ['experience', 'Relevant hands-on experience', 25], ['projects', 'Similar project / domain experience', 20], ['preferred', 'Preferred skills & certifications', 10], ['evidence', 'Quality of resume evidence', 10]] as const).map(([key, label, max]) => <label key={key}><span>{label}</span><input type="range" min="0" max={Math.max(50, max)} value={weights[key]} onChange={(event) => setWeights((current) => ({ ...current, [key]: Number(event.target.value) }))} /><output>{weights[key]}</output></label>)}</div><div className={total === 100 ? 'weight-total valid' : 'weight-total invalid'}><span>Total</span><strong>{total}/100</strong></div></div><div className="settings-section safety-settings"><div><h2>Decision-support safeguards</h2><p>These protections are always active and cannot be disabled.</p></div><div className="safeguard-list"><span><ShieldCheck size={16} /> No automatic rejection from AI scores</span><span><ShieldCheck size={16} /> Protected characteristics are excluded</span><span><ShieldCheck size={16} /> Recruiters can inspect original resume evidence</span><span><ShieldCheck size={16} /> Human notes stay separate from AI content</span></div></div></section><aside className="settings-actions"><button className="primary-button" disabled={saving || total !== 100}><Save size={16} />{saving ? 'Saving…' : 'Save settings'}</button><button type="button" className="secondary-button danger-button" onClick={logout}><LogOut size={16} /> Sign out</button><p>Signed in as<br /><b>{user.email}</b></p></aside></form></div>;
}

function CandidateDetail({ candidate, onClose, setNotice }: { candidate: Candidate; onClose: () => void; setNotice: (notice: string) => void }) {
  const [tab, setTab] = useState<'analysis' | 'resume' | 'applications' | 'notes'>('analysis');
  const [note, setNote] = useState('');
  async function saveNote() { if (!note.trim()) return; try { const response = await fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ candidateId: candidate.id, note }) }); if (!response.ok) throw new Error(); setNote(''); setNotice('Recruiter note saved separately from AI analysis.'); } catch { setNotice('The note could not be saved.'); } }
  return <div className="modal-layer"><section className="candidate-modal" role="dialog" aria-modal="true" aria-label={`${candidate.name} candidate profile`}><header><div className="candidate-cell"><span className="avatar detail-avatar">{candidate.initials}</span><span><b>{candidate.name}</b><small>{candidate.title} · {candidate.company}</small></span></div><div className="candidate-contact"><span><MapPin size={14} />{candidate.location}</span><span><Mail size={14} />{candidate.email}</span><span><Phone size={14} />{candidate.phone}</span></div><button className="close-button" aria-label="Close candidate" onClick={onClose}><X size={19} /></button></header><nav className="detail-tabs">{(['analysis', 'resume', 'applications', 'notes'] as const).map((item) => <button className={tab === item ? 'active' : ''} onClick={() => setTab(item)} key={item}>{item === 'analysis' ? 'AI analysis' : item[0].toUpperCase() + item.slice(1)}</button>)}</nav>
      <div className="candidate-body">{tab === 'analysis' && <><div className="resume-pane"><ResumeContent candidate={candidate} /></div><div className="analysis-pane"><div className="overall-score"><div><p>Overall AI match</p><strong>{candidate.score}<small>/100</small></strong><span>{candidate.score >= 90 ? 'Excellent match' : 'Strong match'}</span></div><p><ShieldCheck size={15} /> Decision support only. Review resume evidence before acting.</p></div><ScoreBreakdown score={candidate.score} /><AnalysisList title="Matched requirements" tone="match" items={candidate.matched} /><AnalysisList title="Missing or unclear" tone="gap" items={candidate.missing} /><div className="analysis-section"><h3>Why this candidate scored high</h3><ul>{candidate.evidence.map((item) => <li key={item}>{item}</li>)}</ul></div><div className="analysis-section"><h3>Best-fit alternative roles</h3><div className="role-tags">{candidate.bestFit.map((item) => <span key={item}>{item}</span>)}</div></div></div></>}
        {tab === 'resume' && <div className="single-pane"><ResumeContent candidate={candidate} /></div>}
        {tab === 'applications' && <div className="single-pane"><h2>Application history</h2><div className="timeline">{candidate.applications.map((item) => <div key={`${item.date}-${item.job}`}><span /><p><small>{item.date}</small><b>{item.job}</b><em>{item.score}% match</em></p></div>)}</div></div>}
        {tab === 'notes' && <div className="single-pane"><h2>Recruiter notes</h2><p className="muted-copy">Notes remain separate from AI-generated content and never change the match score.</p><textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Called candidate, availability, interview notes…" /><div className="quick-notes">{['Candidate interested', 'Available immediately', 'Interview scheduled', 'Future opportunity', 'Do not contact'].map((item) => <button key={item} onClick={() => setNote((current) => `${current}${current ? '\n' : ''}${item}`)}>{item}</button>)}</div><button className="primary-button" onClick={saveNote}><MessageSquare size={16} /> Save note</button></div>}
      </div></section></div>;
}

function ResumeContent({ candidate }: { candidate: Candidate }) {
  return <article className="resume-paper"><div className="resume-top"><h2>{candidate.name}</h2><p>{candidate.title}</p><span>{candidate.email} · {candidate.phone} · {candidate.location}</span></div><section><h3>Professional summary</h3><p>{candidate.summary}</p></section><section><h3>Core skills</h3><p>{candidate.skills.join(' · ')}</p></section><section><h3>Professional experience</h3><h4>{candidate.title} · {candidate.company}</h4><small>2020 – Present</small><ul>{candidate.evidence.map((item) => <li key={item}>{item}</li>)}</ul></section><section><h3>Selected projects</h3><h4>Salesforce data modernization program</h4><p>Owned functional, integration and migration quality across multi-cloud Salesforce delivery, with detailed reconciliation and release evidence.</p></section><section><h3>Education & credentials</h3><p>Bachelor of Technology · Software Engineering</p></section></article>;
}

function ScoreBreakdown({ score }: { score: number }) { const rows = [['Must-have skills', Math.min(35, score - 63), 35], ['Relevant experience', 23, 25], ['Similar projects', 18, 20], ['Preferred skills', 9, 10], ['Evidence quality', 10, 10]] as const; return <div className="analysis-section"><h3>Score breakdown</h3>{rows.map(([label, value, max]) => <div className="score-row" key={label}><span>{label}</span><i><b style={{ width: `${(value / max) * 100}%` }} /></i><strong>{value}/{max}</strong></div>)}</div>; }
function AnalysisList({ title, tone, items }: { title: string; tone: 'match' | 'gap'; items: string[] }) { return <div className="analysis-section"><h3>{title}</h3><div className={`analysis-list ${tone}`}>{items.map((item) => <span key={item}>{tone === 'match' ? <Check size={13} /> : <AlertTriangle size={13} />}{item}</span>)}</div></div>; }

function JobForm({ onClose, onCreated }: { onClose: () => void; onCreated: (job: Job) => void }) {
  const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  async function submit(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); setSaving(true); setError(''); const form = new FormData(event.currentTarget); const body = Object.fromEntries(form); try { const response = await fetch('/api/jobs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const payload = await response.json(); if (!response.ok) throw new Error(payload.error); onCreated({ id: payload.id, title: String(form.get('title')), client: String(form.get('client')), location: String(form.get('location')), applicants: 0, strongMatches: 0, status: 'Open', updated: 'Just now' }); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to create job'); } finally { setSaving(false); } }
  return <div className="modal-layer"><form className="job-form" onSubmit={submit}><header><div><p className="eyebrow">AI-assisted setup</p><h2>Create job</h2><p>Paste the full JD. TalentRank will structure the requirements before saving.</p></div><button type="button" className="close-button" onClick={onClose}><X size={18} /></button></header><div className="form-grid"><label>Job title<input name="title" required placeholder="Salesforce QA Engineer" /></label><label>Client<input name="client" placeholder="Northstar Digital" /></label><label>Location<input name="location" placeholder="Remote, US" /></label><label>Employment type<select name="employmentType"><option>Full-time</option><option>Contract</option><option>Part-time</option></select></label><label>Minimum experience<input name="minimumExperience" type="number" min="0" defaultValue="5" /></label><label className="full-field">Job description<textarea name="jdText" required minLength={40} placeholder="Paste the complete job description…" /></label><label className="full-field">Recruiter notes<textarea name="notes" placeholder="Internal notes, target start date, client context…" /></label></div>{error && <p className="form-error">{error}</p>}<footer><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={saving}><Sparkles size={16} />{saving ? 'Analyzing JD…' : 'Analyze and create job'}</button></footer></form></div>;
}
