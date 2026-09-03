'use client';

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Bell,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  BarChart3,
  FileText,
  FileUp,
  Filter,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  MoreHorizontal,
  Phone,
  Plus,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  UserRoundSearch,
  Users,
  X,
  RefreshCw,
  ExternalLink,
  Copy,
} from 'lucide-react';
import { isStrongMatch } from '@/lib/match-policy';

type View =
  | 'dashboard'
  | 'jobs'
  | 'upload'
  | 'talent'
  | 'candidates'
  | 'reports'
  | 'settings'
  | 'processed'
  | 'strong-matches';
type CandidateDetailTab =
  | 'analysis'
  | 'recruiter-notes'
  | 'screening'
  | 'red-flags'
  | 'resume'
  | 'applications'
  | 'notes';
type Job = {
  id: string;
  title: string;
  client: string;
  location: string;
  employmentType?: string;
  minimumExperience?: number;
  jdText?: string;
  requiredSkills?: string[];
  preferredSkills?: string[];
  applicants: number;
  strongMatches: number;
  status: string;
  updatedAt: number;
  jobFamily?: string;
  primaryRole?: string;
  roleType?: string;
  requiredArchitectureLevel?: number;
  seniority?: string;
  requiredExperience?: number;
  technicalRequirements?: string[];
  industryRequirements?: string[];
  regulatoryRequirements?: string[];
  responsibilities?: string[];
  certifications?: string[];
  criticalRequirements?: string[];
  importantRequirements?: string[];
  optionalRequirements?: string[];
  matchingStatus?: string;
  matchingError?: string | null;
  lastMatchedAt?: number;
};
type User = { id: string; email: string; fullName: string; role: string };
type Candidate = {
  id: string;
  name: string;
  initials: string;
  title: string;
  company: string;
  location: string;
  email: string;
  phone: string;
  linkedinUrl?: string | null;
  experience: number;
  relevantExperience: number;
  score: number;
  hasJobScore?: boolean;
  domainMatchScore?: number | null;
  primaryRole: string;
  primaryDomain: string;
  relatedRoles: string[];
  domainStrengths: Array<{ domainId: string; domain: string; score: number }>;
  architectureLevel: string;
  architectureOwnershipLevel: number;
  primaryRoleConfidence: number;
  developerStrength: number;
  architectStrength: number;
  seniority: string;
  leadershipLevel: string;
  roleType: string;
  roleCluster?: string;
  classificationReasons: string[];
  specializations: string[];
  roleStrengths?: Record<string, number>;
  handsOnLevel?: string;
  careerDirection?: string;
  professionalSummary?: string;
  domainExperience?: Array<{ domain: string; estimatedYears: number }>;
  skillContexts?: Array<{
    skill: string;
    estimatedYears: number | null;
    recency: string;
    proficiency: string;
    usageContext: string;
    evidence: string;
  }>;
  employmentHistory?: Array<{
    title: string;
    company: string;
    dates: string;
    responsibilities: string[];
    technologies: string[];
    leadership: string[];
    architecture: string[];
    handsOn: string[];
  }>;
  industries?: string[];
  regulatoryKnowledge?: string[];
  source: string;
  updatedAt: number;
  scoreBreakdown?: Record<string, number> | null;
  matchLevel?: string | null;
  professionalFunction?: string;
  professionalFunctionLabel?: string;
  professionalFunctionMatch?: number | null;
  candidateCategory?: string | null;
  whyMatched?: string;
  potentialGap?: string;
  requirementResults?: Array<{
    requirement: string;
    importance: string;
    status: string;
    evidence: string | null;
  }>;
  aiRecruiterNotes?: {
    version: string;
    jobTitle: string;
    candidateName: string;
    preview: string;
    whyFit: string[];
    strongestMatches: string[];
    relevantEvidence: Array<{ requirement: string; evidence: string }>;
    requirementAnalysis: Array<{
      requirement: string;
      importance: string;
      status: 'Strong Match' | 'Partial Match' | 'Not Clearly Demonstrated';
      evidence: string;
      responsibilityLevel: string;
      matchLevel?: string;
      evidenceLevel?: string;
      explanation?: string;
    }>;
    gaps: Array<{
      requirement: string;
      severity: 'Critical Gap' | 'Moderate Gap' | 'Minor Gap';
      explanation: string;
    }>;
    risks: string[];
    recommendation: string;
    screeningQuestions: string[];
    scoreExplanation: string;
    scoreDrivers: string[];
    experienceSummary: string;
    fitLabel?: 'Strong Fit' | 'Good Fit' | 'Moderate Fit' | 'Weak Fit' | 'Not Recommended';
    overallSummary?: string[];
    topMatchReasons?: Array<{
      requirement: string;
      evidence: string;
      whyItMatters: string;
      evidenceLevel: string;
    }>;
    mustHaveAnalysis?: Array<{
      requirement: string;
      status: string;
      evidence: string;
      explanation: string;
    }>;
    niceToHaveAnalysis?: Array<{
      skill: string;
      evidence: string;
      valueToRole: string;
    }>;
    directExperienceAnalysis?: Array<{
      label: string;
      count: number;
      explanation: string;
    }>;
    recentExperienceAnalysis?: string[];
    domainAnalysis?: Array<{
      domain: string;
      estimatedYears: number | null;
      explanation: string;
    }>;
    leadershipAnalysis?: string;
    relevantProjects?: Array<{
      company: string;
      role: string;
      dates: string;
      relevantWork: string[];
      whyThisMatters: string;
    }>;
    transferableSkills?: string[];
    strengths?: string[];
    weaknesses?: string[];
    submissionJustification?: string | null;
    nonSubmissionReason?: string | null;
    recruiterRecommendation?: string;
    confidence?: 'High' | 'Medium' | 'Low';
    confidenceExplanation?: string;
  } | null;
  recruiterNotesStatus?: string | null;
  recruiterNotesUpdatedAt?: number;
  matched: string[];
  missing: string[];
  strengths: string[];
  gaps: string[];
  skills: string[];
  tools: string[];
  certifications: string[];
  domains: string[];
  education: string[];
  projects: string[];
  previousCompanies: string[];
  bestFit: Array<{ title: string; confidence: number; reason: string }>;
  roleAlignment: {
    eligible: boolean;
    score: number;
    family: 'testing' | 'development' | 'other';
    reason: string;
  };
  screeningQuestions: Array<{
    question: string;
    answerGuide: string;
    focus: string;
  }>;
  redFlags: Array<{
    label: string;
    detail: string;
    severity: 'verify' | 'watch';
    verifyWith?: string;
  }>;
  status: string;
  summary: string;
  evidence: string[];
  recommendation: string;
  modelUsed?: string | null;
  resumes: Array<{
    id: string;
    filename: string;
    contentType: string;
    uploadedAt: number;
    text: string;
    fileSize: number;
    extractedCharacters: number;
    pageCount: number | null;
    parserVersion: string | null;
    completenessStatus: string;
    completenessScore: number;
    parseAttempts: number;
    parseError: string | null;
    lastProcessedAt: number;
  }>;
  applications: Array<{
    date: number;
    jobId: string;
    job: string;
    score: number;
    status: string;
  }>;
};

type DashboardData = {
  metrics: {
    totalCandidates: number;
    totalJobs: number;
    activeJobs: number;
    resumesProcessed: number;
    strongMatches: number;
  };
  strongMatches: Array<{
    candidateId: string;
    jobId: string;
    candidateName: string;
    currentTitle: string;
    primaryRole: string;
    jobTitle: string;
    score: number;
    matchLevel: string;
  }>;
};

const emptyDashboard: DashboardData = {
  metrics: {
    totalCandidates: 0,
    totalJobs: 0,
    activeJobs: 0,
    resumesProcessed: 0,
    strongMatches: 0,
  },
  strongMatches: [],
};

const nav: Array<{
  view: View;
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
}> = [
  { view: 'dashboard', label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { view: 'jobs', label: 'Jobs', href: '/jobs', icon: BriefcaseBusiness },
  {
    view: 'upload',
    label: 'Upload candidates',
    href: '/upload-candidates',
    icon: FileUp,
  },
  {
    view: 'talent',
    label: 'Talent pool',
    href: '/talent-pool',
    icon: UserRoundSearch,
  },
  { view: 'candidates', label: 'Candidates', href: '/candidates', icon: Users },
  { view: 'reports', label: 'Reports', href: '/reports', icon: BarChart3 },
  { view: 'settings', label: 'Settings', href: '/settings', icon: Settings },
];

export function RecruiterApp({ initialView }: { initialView: View }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const params = useParams<{ jobId?: string }>();
  const requestedJobId = searchParams.get('jobId') ?? params?.jobId ?? '';
  const requestedMinScore = Number(searchParams.get('minScore') ?? 0);
  const [view, setView] = useState<View>(initialView);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [selectedTab, setSelectedTab] =
    useState<CandidateDetailTab>('analysis');
  const [showJobForm, setShowJobForm] = useState(false);
  const [jobList, setJobList] = useState<Job[]>([]);
  const [candidateList, setCandidateList] = useState<Candidate[]>([]);
  const [activeJobId, setActiveJobId] = useState(requestedJobId);
  const activeJobIdRef = useRef(requestedJobId);
  const [rankingMinScore, setRankingMinScore] = useState(requestedMinScore);
  const [dataLoading, setDataLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [globalQuery, setGlobalQuery] = useState('');
  const [dashboardData, setDashboardData] =
    useState<DashboardData>(emptyDashboard);

  useEffect(() => {
    fetch('/api/auth/session')
      .then(async (response) => {
        if (!response.ok) {
          router.replace('/login');
          return;
        }
        const data = (await response.json()) as { user: User };
        setUser(data.user);
      })
      .catch(() => router.replace('/login'))
      .finally(() => setAuthLoading(false));
  }, [router]);

  const refreshCandidates = useCallback(
    async (jobId: string, filters: Record<string, string> = {}) => {
      const parameters = new URLSearchParams({ limit: '50', ...filters });
      if (jobId) parameters.set('jobId', jobId);
      const response = await fetch(`/api/candidates?${parameters.toString()}`);
      if (!response.ok) return;
      const data = (await response.json()) as { candidates?: Candidate[] };
      setCandidateList(data.candidates ?? []);
    },
    [],
  );
  const handleTalentFilters = useCallback(
    (filters: Record<string, string>) => refreshCandidates('', filters),
    [refreshCandidates],
  );

  const refreshData = useCallback(
    async (preferredJobId = '') => {
      if (!user) return;
      setDataLoading(true);
      try {
        const knownJobId = preferredJobId || activeJobIdRef.current;
        const neutralCandidateView =
          initialView === 'talent' || initialView === 'processed';
        const earlyCandidateRequest =
          neutralCandidateView || knownJobId
            ? refreshCandidates(neutralCandidateView ? '' : knownJobId)
            : null;
        const response = await fetch('/api/jobs');
        const data = (await response.json()) as {
          jobs?: Job[];
          error?: string;
        };
        if (!response.ok) throw new Error(data.error);
        const nextJobs = data.jobs ?? [];
        setJobList(nextJobs);
        const dashboardResponse = await fetch('/api/dashboard');
        if (dashboardResponse.ok)
          setDashboardData((await dashboardResponse.json()) as DashboardData);
        const nextJobId =
          preferredJobId || activeJobIdRef.current || nextJobs[0]?.id || '';
        if (nextJobId !== activeJobIdRef.current) {
          activeJobIdRef.current = nextJobId;
          setActiveJobId(nextJobId);
        }
        if (earlyCandidateRequest) await earlyCandidateRequest;
        else await refreshCandidates(nextJobId);
        if (nextJobId) {
          const refreshedJobs = await fetch('/api/jobs');
          if (refreshedJobs.ok) {
            const refreshed = (await refreshedJobs.json()) as { jobs?: Job[] };
            setJobList(refreshed.jobs ?? nextJobs);
          }
        }
      } catch (error) {
        setNotice(
          error instanceof Error
            ? error.message
            : 'Unable to load recruiting data.',
        );
      } finally {
        setDataLoading(false);
      }
    },
    [user, initialView, refreshCandidates],
  );

  useEffect(() => {
    if (user) queueMicrotask(() => void refreshData());
  }, [user, refreshData]);

  useEffect(() => {
    if (!user || !jobList.some((job) => job.matchingStatus === 'matching')) return;
    const timer = setInterval(() => {
      void refreshData(activeJobIdRef.current);
    }, 1500);
    return () => clearInterval(timer);
  }, [user, jobList, refreshData]);

  function navigate(item: (typeof nav)[number]) {
    if (item.view === 'talent' || item.view === 'candidates') {
      setRankingMinScore(0);
      void refreshCandidates(
        item.view === 'talent' ? '' : activeJobIdRef.current,
      );
    }
    setView(item.view);
    router.push(item.href);
  }

  function reviewJobRanking(jobId: string, strongOnly: boolean) {
    const minimumScore = strongOnly ? 80 : 60;
    activeJobIdRef.current = jobId;
    setActiveJobId(jobId);
    setRankingMinScore(minimumScore);
    setView('candidates');
    router.push(`/jobs/${encodeURIComponent(jobId)}?minScore=${minimumScore}`);
    void refreshCandidates(jobId);
  }

  async function runJobAction(
    jobId: string,
    action: 'rerun' | 'close' | 'reopen',
  ) {
    const response = await fetch('/api/jobs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, action }),
    });
    const payload = (await response.json()) as { error?: string };
    if (!response.ok) {
      setNotice(payload.error ?? 'Job action failed. Please retry.');
      return;
    }
    await refreshData(activeJobIdRef.current);
    setNotice(
      action === 'rerun'
        ? 'Talent Pool matching completed and job counts refreshed.'
        : action === 'close'
          ? 'Job closed.'
          : 'Job reopened.',
    );
  }

  function changeActiveJob(jobId: string) {
    activeJobIdRef.current = jobId;
    setActiveJobId(jobId);
    void refreshCandidates(jobId);
  }

  function openCandidate(
    candidate: Candidate,
    tab: CandidateDetailTab = 'analysis',
  ) {
    setSelectedTab(tab);
    setSelected(candidate);
    const query = new URLSearchParams({ id: candidate.id });
    if (view === 'candidates' && activeJobIdRef.current)
      query.set('jobId', activeJobIdRef.current);
    void fetch(`/api/candidates?${query.toString()}`)
      .then(async (response) =>
        response.ok
          ? ((await response.json()) as { candidates?: Candidate[] })
          : null,
      )
      .then((data) => {
        if (data?.candidates?.[0]) setSelected(data.candidates[0]);
      });
  }

  if (authLoading || !user)
    return (
      <main className="auth-loading">
        <span className="brand-mark">
          <Sparkles size={18} />
        </span>
        <p>Opening TalentRank AI…</p>
      </main>
    );

  const initials = user.fullName
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate(nav[0])}>
          <span className="brand-mark">
            <Sparkles size={17} />
          </span>
          <span>
            TalentRank <b>AI</b>
          </span>
        </button>
        <nav className="nav-list" aria-label="Main navigation">
          {nav.map((item) => (
            <button
              className={view === item.view ? 'nav-item active' : 'nav-item'}
              key={item.view}
              onClick={() => navigate(item)}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
            </button>
          ))}
          {user.role === 'admin' && (
            <button className="nav-item" onClick={() => router.push('/admin')}>
              <ShieldCheck size={18} />
              <span>Administration</span>
            </button>
          )}
        </nav>
        <div className="sidebar-bottom">
          <button
            className="user-card"
            onClick={() => {
              setView('settings');
              router.push('/settings');
            }}
          >
            <span className="avatar mint">{initials}</span>
            <span>
              <b>{user.fullName}</b>
              <small>{user.role}</small>
            </span>
            <ChevronDown size={15} />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <label className="global-search">
            <Search size={17} />
            <input
              aria-label="Global search"
              value={globalQuery}
              onChange={(event) => setGlobalQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  setView('talent');
                  router.push(
                    `/talent-pool?q=${encodeURIComponent(globalQuery)}`,
                  );
                }
              }}
              placeholder="Search candidates, jobs, skills..."
            />
            <kbd>Enter</kbd>
          </label>
          <button
            className="icon-button"
            aria-label="Notifications"
            onClick={() => setNotice('You’re all caught up. No new alerts.')}
          >
            <Bell size={18} />
            <span className="notification-dot" />
          </button>
        </header>
        {dataLoading && view !== 'settings' && (
          <div className="data-loading">
            <RefreshCw size={17} /> Loading live recruiting data…
          </div>
        )}
        {view === 'dashboard' && (
          <Dashboard
            user={user}
            jobs={jobList}
            candidates={candidateList}
            activeJobId={activeJobId}
            setActiveJobId={changeActiveJob}
            onCandidate={openCandidate}
            onUpload={() => navigate(nav[2])}
            onTalent={() => navigate(nav[3])}
            onCandidates={() => navigate(nav[4])}
            metrics={dashboardData.metrics}
            onJobs={() => navigate(nav[1])}
            onStrongMatches={() => {
              setView('strong-matches');
              router.push('/strong-matches');
            }}
            onProcessed={() => {
              setView('processed');
              router.push('/processed-resumes');
            }}
          />
        )}
        {view === 'jobs' && (
          <Jobs
            jobs={jobList}
            onCreate={() => setShowJobForm(true)}
            onReviewRanking={reviewJobRanking}
            onJobAction={runJobAction}
          />
        )}
        {view === 'upload' && (
          <UploadView
            jobs={jobList}
            activeJobId={activeJobId}
            setActiveJobId={changeActiveJob}
            setNotice={setNotice}
            onProcessed={refreshData}
            onViewTalent={() => navigate(nav[3])}
          />
        )}
        {(view === 'talent' || view === 'candidates') && (
          <TalentPool
            key={`${view}-${activeJobId}-${rankingMinScore}`}
            candidates={candidateList}
            onCandidate={openCandidate}
            title={view === 'candidates' ? 'Candidates' : 'Talent pool'}
            activeJob={
              view === 'candidates'
                ? jobList.find((job) => job.id === activeJobId)
                : undefined
            }
            initialMinScore={rankingMinScore}
            onRerun={async () => {
              if (!activeJobId) return;
              setDataLoading(true);
              const response = await fetch('/api/jobs', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ jobId: activeJobId, action: 'rerun' }),
              });
              const payload = (await response.json()) as { error?: string };
              if (!response.ok)
                setNotice(payload.error ?? 'Matching could not be completed.');
              else {
                setNotice('Matching completed against the latest Talent Pool.');
                await refreshData(activeJobId);
              }
              setDataLoading(false);
            }}
            onFiltersChange={handleTalentFilters}
          />
        )}
        {view === 'processed' && (
          <ProcessedResumes
            candidates={candidateList}
            onCandidate={openCandidate}
          />
        )}
        {view === 'strong-matches' && (
          <StrongMatchesView
            matches={dashboardData.strongMatches}
            onOpen={(jobId) => reviewJobRanking(jobId, true)}
          />
        )}
        {view === 'reports' && (
          <Reports candidates={candidateList} jobs={jobList} />
        )}
        {view === 'settings' && (
          <SettingsView user={user} setUser={setUser} setNotice={setNotice} />
        )}
      </main>
      {selected && (
        <CandidateDetail
          candidate={selected}
          initialTab={selectedTab}
          onClose={() => setSelected(null)}
          setNotice={setNotice}
          canReanalyze={user.role === 'admin'}
          onReanalyzed={async () => {
            setSelected(null);
            await refreshCandidates(view === 'candidates' ? activeJobId : '');
          }}
        />
      )}
      {showJobForm && (
        <JobForm
          onClose={() => setShowJobForm(false)}
          onCreated={(job) => {
            setJobList((current) => [job, ...current]);
            activeJobIdRef.current = job.id;
            setActiveJobId(job.id);
            setShowJobForm(false);
            setNotice(
              'Job created and the complete Talent Pool has been matched automatically.',
            );
            void refreshData(job.id);
            setTimeout(() => void refreshData(job.id), 1800);
          }}
        />
      )}
      {notice && (
        <output className="toast">
          <Check size={16} />
          {notice}
          <button aria-label="Dismiss" onClick={() => setNotice('')}>
            <X size={14} />
          </button>
        </output>
      )}
    </div>
  );
}

function PageHeading({
  eyebrow,
  title,
  copy,
  action,
}: {
  eyebrow: string;
  title: string;
  copy: string;
  action?: React.ReactNode;
}) {
  return (
    <section className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{copy}</p>
      </div>
      {action}
    </section>
  );
}

function Dashboard({
  user,
  jobs,
  candidates,
  activeJobId,
  setActiveJobId,
  onCandidate,
  onUpload,
  onTalent,
  onCandidates,
  metrics,
  onJobs,
  onStrongMatches,
  onProcessed,
}: {
  user: User;
  jobs: Job[];
  candidates: Candidate[];
  activeJobId: string;
  setActiveJobId: (id: string) => void;
  onCandidate: (candidate: Candidate) => void;
  onUpload: () => void;
  onTalent: () => void;
  onCandidates: () => void;
  metrics: DashboardData['metrics'];
  onJobs: () => void;
  onStrongMatches: () => void;
  onProcessed: () => void;
}) {
  const activeJob = jobs.find((job) => job.id === activeJobId) ?? jobs[0];
  const ranked = [...candidates].sort((a, b) => b.score - a.score).slice(0, 8);
  return (
    <div className="content">
      <PageHeading
        eyebrow="Recruiting workspace"
        title={`Good morning, ${user.fullName.split(' ')[0]}`}
        copy="Live candidate intake, evidence-based scoring, and recruiter review."
        action={
          <button className="primary-button" onClick={onUpload}>
            <FileUp size={17} /> Upload candidates
          </button>
        }
      />
      <section className="metric-strip" aria-label="Recruiting overview">
        <button type="button" onClick={onTalent}>
          <span>Total candidates</span>
          <strong>{metrics.totalCandidates}</strong>
          <small>Persisted talent profiles</small>
        </button>
        <button type="button" onClick={onJobs}>
          <span>Active jobs</span>
          <strong>{metrics.activeJobs}</strong>
          <small>{metrics.totalJobs} total stored jobs</small>
        </button>
        <button type="button" onClick={onStrongMatches}>
          <span>Strong candidate matches</span>
          <strong>{metrics.strongMatches}</strong>
          <small className="positive">Job-specific score 80+</small>
        </button>
        <button type="button" onClick={onProcessed}>
          <span>Resumes processed</span>
          <strong>{metrics.resumesProcessed}</strong>
          <small>Original files retained</small>
        </button>
      </section>
      <section className="ranking-panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">Active ranking</p>
            <div className="job-title-row">
              <h2>{activeJob?.title ?? 'Create your first job'}</h2>
              {activeJob && (
                <span className="status-pill">{activeJob.status}</span>
              )}
            </div>
            <p>
              {activeJob
                ? `${activeJob.client || 'Internal'} · ${activeJob.location || 'Location not set'} · ${activeJob.applicants} applicants`
                : 'Add a job description to begin job-specific scoring.'}
            </p>
          </div>
          <div className="header-actions">
            <select
              aria-label="Active job"
              value={activeJobId}
              onChange={(event) => setActiveJobId(event.target.value)}
            >
              {jobs.map((job) => (
                <option value={job.id} key={job.id}>
                  {job.title}
                </option>
              ))}
            </select>
            <button className="secondary-button" onClick={onTalent}>
              <Sparkles size={16} /> Search talent
            </button>
          </div>
        </div>
        <div className="match-summary">
          <span>
            <i className="excellent" />
            <b>{candidates.filter((item) => item.score >= 90).length}</b>{' '}
            Excellent
          </span>
          <span>
            <i className="strong" />
            <b>
              {
                candidates.filter((item) => isStrongMatch(item.score) && item.score < 90)
                  .length
              }
            </b>{' '}
            Strong
          </span>
          <span>
            <i className="possible" />
            <b>
              {
                candidates.filter((item) => item.score >= 70 && item.score < 80)
                  .length
              }
            </b>{' '}
            Possible
          </span>
          <span>
            <i className="low" />
            <b>{candidates.filter((item) => item.score < 70).length}</b> Review
          </span>
          <button>
            Sorted by AI match <ChevronDown size={14} />
          </button>
        </div>
        <CandidateTable items={ranked} onCandidate={onCandidate} />
        <div className="panel-footer">
          <p>
            <ShieldCheck size={14} /> AI supports recruiter review. Scores never
            trigger automatic rejection.
          </p>
          <button onClick={onCandidates}>
            View all {candidates.length} candidates
          </button>
        </div>
      </section>
    </div>
  );
}

function CandidateTable({
  items,
  onCandidate,
  showJobScore = true,
}: {
  items: Candidate[];
  onCandidate: (candidate: Candidate, tab?: CandidateDetailTab) => void;
  showJobScore?: boolean;
}) {
  if (!items.length)
    return (
      <div className="empty-state">
        <FileUp size={24} />
        <h3>No processed candidates yet</h3>
        <p>
          Upload a resume against the active job to create the first live
          ranking.
        </p>
      </div>
    );
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {showJobScore && <th>Rank</th>}
            <th>Candidate</th>
            <th>Primary role</th>
            {showJobScore && <th>Professional function</th>}
            <th>Primary domain</th>
            {showJobScore && <th>JD match</th>}
            {showJobScore && <th>AI recruiter notes</th>}
            {showJobScore && <th>Why matched</th>}
            {showJobScore && <th>Potential gap</th>}
            <th>Experience</th>
            {!showJobScore && <th>Location</th>}
            <th>Related roles</th>
            <th>Strongest skills</th>
            <th>Screening questions</th>
            <th>Resume red flags</th>
            {showJobScore && <th>Missing / unclear</th>}
            {!showJobScore && <th>Resume</th>}
            {!showJobScore && <th>Added / source</th>}
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {items.map((candidate, index) => {
            const previousCategory = items[index - 1]?.candidateCategory;
            const showCategory =
              showJobScore && candidate.candidateCategory !== previousCategory;
            const categoryLabel =
              candidate.candidateCategory === 'EXCELLENT'
                ? 'Excellent Matches'
                : candidate.candidateCategory === 'STRONG'
                  ? 'Strong Matches'
                  : candidate.candidateCategory === 'GOOD'
                    ? 'Good Matches'
                    : candidate.candidateCategory === 'POTENTIAL'
                      ? 'Potential Matches'
                      : candidate.candidateCategory === 'ADJACENT'
                        ? 'Adjacent Profiles'
                        : 'Not Recommended';
            return (
            <Fragment key={candidate.id}>
            {showCategory && (
              <tr className="match-category-row">
                <td colSpan={16}>{categoryLabel}</td>
              </tr>
            )}
            <tr
              aria-label={`Open ${candidate.name} candidate profile`}
              tabIndex={0}
              onClick={() => onCandidate(candidate)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') onCandidate(candidate);
              }}
              className="clickable-row"
            >
              {showJobScore && <td className="rank">{index + 1}</td>}
              <td aria-label={`Candidate ${candidate.name}`}>
                <div className="candidate-cell">
                  <span className={`avatar tone-${index % 5}`}>
                    {candidate.initials}
                  </span>
                  <span>
                    <b>{candidate.name}</b>
                    <small>{candidate.title}</small>
                  </span>
                </div>
              </td>
              <td>
                <b>{candidate.primaryRole}</b>
              </td>
              {showJobScore && (
                <td>
                  <b>{candidate.professionalFunctionLabel ?? 'Other'}</b>
                  <small className="table-subtext">
                    {candidate.professionalFunctionMatch ?? 0}% compatible
                  </small>
                </td>
              )}
              <td>
                <span className="domain-label">{candidate.primaryDomain}</span>
              </td>
              {showJobScore && (
                <td aria-label={`JD match ${candidate.score || 'not scored'}`}>
                  <div className="score-cell">
                    <span
                      className={
                        candidate.score >= 90
                          ? 'score excellent-score'
                          : candidate.score >= 70
                            ? 'score strong-score'
                            : 'score review-score'
                      }
                    >
                      {candidate.score || '—'}
                    </span>
                    <span>
                      <b>{candidate.matchLevel ?? 'Not scored'}</b>
                      <small>Evidence based</small>
                    </span>
                  </div>
                </td>
              )}
              {showJobScore && (
                <td>
                  <button
                    type="button"
                    className="insight-button ai-notes-button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onCandidate(candidate, 'recruiter-notes');
                    }}
                  >
                    <Sparkles size={14} />
                    <span>
                      <b>AI Why Check</b>
                      <small>
                        {candidate.aiRecruiterNotes?.recommendation ??
                          (candidate.recruiterNotesStatus === 'pending'
                            ? 'Generating notes…'
                            : 'Job-specific analysis')}
                      </small>
                    </span>
                  </button>
                </td>
              )}
              {showJobScore && (
                <td className="match-explanation">
                  {candidate.whyMatched || 'Review the stored evidence.'}
                </td>
              )}
              {showJobScore && (
                <td className="match-gap">
                  {candidate.potentialGap || 'No material gap recorded.'}
                </td>
              )}
              <td>
                {candidate.experience || candidate.relevantExperience || 0} yrs
              </td>
              {!showJobScore && <td>{candidate.location}</td>}
              <td>
                <div className="role-fit-list">
                  {candidate.relatedRoles.slice(0, 3).map((role) => (
                    <span key={role}>
                      <b>{role}</b>
                    </span>
                  ))}
                  {!candidate.relatedRoles.length && (
                    <span>
                      <b>Primary role only</b>
                    </span>
                  )}
                </div>
              </td>
              <td>
                <div className="skill-list strongest-skills">
                  {getStrongestSkills(candidate).map((skill) => (
                    <span key={skill}>{skill}</span>
                  ))}
                  {!getStrongestSkills(candidate).length && (
                    <span>Review resume evidence</span>
                  )}
                </div>
              </td>
              <td>
                <button
                  type="button"
                  className="insight-button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onCandidate(candidate, 'screening');
                  }}
                >
                  <MessageSquare size={14} />
                  <span>
                    <b>{candidate.screeningQuestions.length} questions</b>
                    <small>With answer guides</small>
                  </span>
                </button>
              </td>
              <td>
                <button
                  type="button"
                  className="insight-button flag-button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onCandidate(candidate, 'red-flags');
                  }}
                >
                  <AlertTriangle size={14} />
                  <span>
                    <b>{candidate.redFlags.length} checks</b>
                    <small>Verify in screening</small>
                  </span>
                </button>
              </td>
              {showJobScore && (
                <td>
                  <span className="missing">
                    {candidate.missing[0] ?? 'None flagged'}
                  </span>
                </td>
              )}
              {!showJobScore && (
                <td>
                  <button
                    type="button"
                    className="insight-button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onCandidate(candidate, 'resume');
                    }}
                  >
                    <FileText size={14} />
                    <span>
                      <b>View resume</b>
                      <small>
                        {candidate.resumes[0]?.filename ?? 'Stored profile'}
                      </small>
                      {candidate.resumes[0] && (
                        <small>
                          {candidate.resumes[0].completenessStatus.replace(
                            /_/g,
                            ' ',
                          )}{' '}
                          · {candidate.resumes[0].completenessScore}% extraction
                        </small>
                      )}
                    </span>
                  </button>
                </td>
              )}
              {!showJobScore && (
                <td>
                  <b>{new Date(candidate.updatedAt).toLocaleDateString()}</b>
                  <small className="table-subtext">{candidate.source}</small>
                </td>
              )}
              <td>
                <button
                  aria-label={`Change status for ${candidate.name}`}
                  className="status-button"
                  onClick={(event) => event.stopPropagation()}
                >
                  {candidate.status}
                  <ChevronDown size={13} />
                </button>
              </td>
            </tr>
            </Fragment>
          );})}
        </tbody>
      </table>
    </div>
  );
}

function getStrongestSkills(candidate: Candidate) {
  const resumeEvidence = [
    ...candidate.evidence,
    ...candidate.strengths,
    ...candidate.resumes.map((resume) => resume.text),
  ]
    .join(' ')
    .toLowerCase();
  const seen = new Set<string>();
  return [...candidate.matched, ...candidate.skills, ...candidate.tools]
    .filter((skill) => {
      const normalized = skill.trim().toLowerCase();
      if (!normalized || seen.has(normalized)) return false;
      seen.add(normalized);
      return (
        candidate.matched.includes(skill) || resumeEvidence.includes(normalized)
      );
    })
    .slice(0, 4);
}

function Jobs({
  jobs,
  onCreate,
  onReviewRanking,
  onJobAction,
}: {
  jobs: Job[];
  onCreate: () => void;
  onReviewRanking: (jobId: string, strongOnly: boolean) => void;
  onJobAction: (
    jobId: string,
    action: 'rerun' | 'close' | 'reopen',
  ) => Promise<void>;
}) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [workingJobId, setWorkingJobId] = useState<string | null>(null);
  useEffect(() => {
    if (!openMenuId) return;
    const close = () => setOpenMenuId(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('click', close);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenuId]);

  async function act(job: Job, action: 'rerun' | 'close' | 'reopen') {
    setOpenMenuId(null);
    setWorkingJobId(job.id);
    try {
      await onJobAction(job.id, action);
    } finally {
      setWorkingJobId(null);
    }
  }

  return (
    <div className="content">
      <PageHeading
        eyebrow="Job management"
        title="Jobs"
        copy="Structure job descriptions, rank applicants, and search your saved talent pool."
        action={
          <button className="primary-button" onClick={onCreate}>
            <Plus size={17} /> Create job
          </button>
        }
      />
      <div className="view-toolbar">
        <label className="inline-search">
          <Search size={16} />
          <input placeholder="Search jobs or clients" />
        </label>
        <button className="secondary-button">
          <Filter size={15} /> Filters
        </button>
      </div>
      <section className="jobs-grid">
        {jobs.map((job) => {
          const working = workingJobId === job.id || job.matchingStatus === 'matching';
          return (
          <article
            className="job-card"
            key={job.id}
          >
            <div className="job-card-top">
              <span className="job-icon">
                <BriefcaseBusiness size={18} />
              </span>
              <div className="job-menu">
                <button
                  type="button"
                  className="icon-plain job-menu-trigger"
                  aria-label={`Job actions for ${job.title}`}
                  aria-haspopup="menu"
                  aria-expanded={openMenuId === job.id}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setOpenMenuId((current) => current === job.id ? null : job.id);
                  }}
                >
                  <MoreHorizontal size={18} />
                </button>
                {openMenuId === job.id && (
                  <div
                    className="job-menu-popover"
                    role="menu"
                  >
                    <button role="menuitem" onClick={() => onReviewRanking(job.id, false)}>
                      View job
                    </button>
                    <button role="menuitem" disabled={working} onClick={() => void act(job, 'rerun')}>
                      Re-run AI matching
                    </button>
                    <button
                      role="menuitem"
                      disabled={working}
                      onClick={() => void act(job, job.status === 'Open' ? 'close' : 'reopen')}
                    >
                      {job.status === 'Open' ? 'Close job' : 'Reopen job'}
                    </button>
                  </div>
                )}
              </div>
            </div>
            <span
              className={
                job.status === 'Open' ? 'status-pill' : 'status-pill draft'
              }
            >
              {job.status}
            </span>
            <button
              className="job-title-link"
              onClick={(event) => {
                event.stopPropagation();
                onReviewRanking(job.id, false);
              }}
            >
              <h2>{job.title}</h2>
            </button>
            <p>
              {job.client || 'Internal'} · {job.location || 'Location not set'}
            </p>
            <small className="matching-state">
              {job.matchingStatus === 'matching'
                ? 'Matching candidates…'
                : job.matchingStatus === 'completed_with_errors'
                  ? 'Matched with partial failures'
                  : job.matchingStatus === 'failed'
                    ? 'Matching failed — re-run AI matching'
                  : 'Talent Pool matching completed'}
            </small>
            <div className="job-stats">
              <button
                type="button"
                className="job-stat-button"
                onClick={(event) => {
                  event.stopPropagation();
                  onReviewRanking(job.id, false);
                }}
              >
                <b>{working ? '—' : job.applicants}</b> candidates scored
              </button>
              <button
                type="button"
                className="job-stat-button"
                onClick={(event) => {
                  event.stopPropagation();
                  onReviewRanking(job.id, true);
                }}
                aria-label={`View ${job.strongMatches} strong matches for ${job.title}`}
              >
                <b>{working ? '—' : job.strongMatches}</b> strong matches
              </button>
            </div>
            <div className="job-card-footer">
              <small>
                Updated {new Date(job.updatedAt).toLocaleDateString()}
              </small>
              <button
                disabled={working}
                onClick={(event) => {
                  event.stopPropagation();
                  if (job.applicants) onReviewRanking(job.id, false);
                  else void act(job, 'rerun');
                }}
              >
                {working
                  ? 'Matching candidates…'
                  : job.applicants
                    ? 'Review JD ranking'
                    : 'Scan talent pool'}
              </button>
            </div>
          </article>
        );})}
      </section>
    </div>
  );
}

function UploadView({
  jobs,
  activeJobId,
  setActiveJobId,
  setNotice,
  onProcessed,
  onViewTalent,
}: {
  jobs: Job[];
  activeJobId: string;
  setActiveJobId: (id: string) => void;
  setNotice: (notice: string) => void;
  onProcessed: () => Promise<void>;
  onViewTalent: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [processing, setProcessing] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [results, setResults] = useState<
    Array<{
      filename: string;
      status: string;
      candidate?: string;
      candidateId?: string;
      score?: number | null;
      recommendation?: string;
      analysisMode?: string;
      stage?: string;
      error?: string;
    }>
  >([]);
  function pick(list: ArrayLike<File> | null) {
    if (!list) return;
    const accepted = Array.from(list).filter((file) =>
      /\.(pdf|doc|docx|txt)$/i.test(file.name),
    );
    setFiles((current) => {
      const existing = new Set(
        current.map((file) => `${file.name}:${file.size}:${file.lastModified}`),
      );
      return [
        ...current,
        ...accepted.filter(
          (file) =>
            !existing.has(`${file.name}:${file.size}:${file.lastModified}`),
        ),
      ];
    });
    if (accepted.length !== list.length)
      setNotice(
        'Unsupported files were skipped. Use PDF, DOC, DOCX, or TXT resumes.',
      );
  }
  function chooseFolder() {
    folderRef.current?.click();
  }
  function pickFolder(list: FileList | null) {
    if (!list) return;
    const selected = Array.from(list).filter((file) =>
      /\.(pdf|doc|docx|txt)$/i.test(file.name),
    );
    const directoryName = selected[0]?.webkitRelativePath.split('/')[0];
    pick(list);
    setNotice(
      selected.length
        ? `${selected.length} resume${selected.length === 1 ? '' : 's'} loaded${directoryName ? ` from ${directoryName}` : ''}. Review the queue, then submit and process.`
        : 'No PDF, DOC, DOCX, or TXT resumes were found in that folder.',
    );
  }
  async function processFiles() {
    if (!files.length)
      return setNotice('Choose at least one resume to process.');
    if (!activeJobId)
      return setNotice('Create or select a job before processing resumes.');
    setProcessing(true);
    setResults([]);
    try {
      const completed: typeof results = [];
      for (const [index, file] of files.entries()) {
        setCurrentIndex(index);
        let payload: { results?: typeof results; error?: string } = {};
        try {
          const response = await fetch(
            `/api/upload?jobId=${encodeURIComponent(activeJobId)}`,
            {
              method: 'POST',
              headers: {
                'Content-Type': file.type || 'application/octet-stream',
                'X-File-Name': encodeURIComponent(file.name),
              },
              body: file,
            },
          );
          payload = await response.json();
          if (!response.ok && !payload.results?.length)
            throw new Error(payload.error || 'Processing failed');
          completed.push(
            ...(payload.results ?? [
              { filename: file.name, status: 'failed', error: payload.error },
            ]),
          );
        } catch (error) {
          completed.push({
            filename: file.name,
            status: 'failed',
            stage: 'Failed',
            error: error instanceof Error ? error.message : 'Upload failed',
          });
        }
        setResults([...completed]);
      }
      const succeeded = completed.filter(
        (item) => item.status === 'processed',
      ).length;
      const reused = completed.filter(
        (item) => item.status === 'duplicate',
      ).length;
      const stored = succeeded + reused;
      await onProcessed();
      const verification = await fetch('/api/candidates');
      const verificationData = (await verification.json()) as {
        candidates?: Candidate[];
      };
      const visibleIds = new Set(
        (verificationData.candidates ?? []).map((candidate) => candidate.id),
      );
      const savedIds = completed
        .filter((item) => item.status !== 'failed' && item.candidateId)
        .map((item) => item.candidateId as string);
      const allVisible =
        verification.ok &&
        savedIds.every((candidateId) => visibleIds.has(candidateId));
      setNotice(
        allVisible
          ? `${stored} resume${stored === 1 ? '' : 's'} verified in the talent pool${reused ? `, including ${reused} existing candidate${reused === 1 ? '' : 's'}` : ''}.`
          : 'Processing completed, but the saved candidate could not be verified. Please retry this file; it will not create a duplicate.',
      );
    } catch {
      setNotice(
        'The upload could not be completed. Files already processed remain saved.',
      );
    } finally {
      setProcessing(false);
      setCurrentIndex(-1);
    }
  }
  const processed = results.filter(
    (item) => item.status === 'processed',
  ).length;
  const duplicates = results.filter(
    (item) => item.status === 'duplicate',
  ).length;
  const failed = results.filter((item) => item.status === 'failed').length;
  const progress = files.length
    ? Math.round(
        ((results.length +
          (processing && currentIndex >= results.length ? 0.35 : 0)) /
          files.length) *
          100,
      )
    : 0;
  return (
    <div className="content narrow-content">
      <PageHeading
        eyebrow="Resume intake"
        title="Bulk resume processing"
        copy="Upload authorized resumes. Every file is stored, parsed, scored against the selected job, and added to the permanent talent pool."
      />
      <section className="upload-layout">
        <div className="upload-main">
          <label className="field-label">
            Match candidates to job
            <select
              value={activeJobId}
              onChange={(event) => setActiveJobId(event.target.value)}
              disabled={processing}
            >
              {jobs.map((job) => (
                <option value={job.id} key={job.id}>
                  {job.title} · {job.client || 'Internal'}
                </option>
              ))}
            </select>
          </label>
          <div
            className="drop-zone"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              pick(event.dataTransfer.files);
            }}
          >
            <span className="upload-icon">
              <UploadCloud size={25} />
            </span>
            <h2>Drop resumes here</h2>
            <p>
              PDF, DOC, DOCX or TXT · up to 20 MB each · processed safely in
              sequence
            </p>
            <div className="drop-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => inputRef.current?.click()}
              >
                Choose files
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={chooseFolder}
              >
                Select LinkedIn resume folder
              </button>
            </div>
            <input
              ref={inputRef}
              type="file"
              hidden
              multiple
              accept=".pdf,.doc,.docx,.txt"
              onChange={(event) => {
                pickFolder(event.target.files);
                event.target.value = '';
              }}
            />
            <input
              ref={folderRef}
              type="file"
              hidden
              multiple
              accept=".pdf,.doc,.docx,.txt"
              {...({
                webkitdirectory: '',
                directory: '',
              } as React.InputHTMLAttributes<HTMLInputElement>)}
              onChange={(event) => pick(event.target.files)}
            />
          </div>
          {files.length > 0 && (
            <div className="file-queue">
              <div className="queue-heading">
                <b>
                  {processing
                    ? `Processing ${currentIndex + 1} of ${files.length}`
                    : `${files.length} resume${files.length === 1 ? '' : 's'} ready`}
                </b>
                <span>
                  {processed} processed · {duplicates} duplicates · {failed}{' '}
                  failed
                </span>
              </div>
              <div className="progress-track">
                <span style={{ width: `${progress}%` }} />
              </div>
              {files.map((file, index) => {
                const result = results[index];
                const isCurrent = processing && index === currentIndex;
                return (
                  <div
                    className="file-row detailed-file-row"
                    key={`${file.name}-${file.size}-${index}`}
                  >
                    <FileText size={16} />
                    <span>
                      <b>{file.name}</b>
                      <small>
                        {result
                          ? `${result.stage ?? result.status}${result.score != null ? ` · AI score ${result.score}/100` : ''}${result.analysisMode === 'local' ? ' · local evidence fallback' : ''}`
                          : isCurrent
                            ? 'Uploading, parsing and scoring…'
                            : `${(file.size / 1024).toFixed(0)} KB · waiting`}
                        {result?.error ? ` · ${result.error}` : ''}
                      </small>
                    </span>
                    {result ? (
                      result.status === 'failed' ? (
                        <AlertTriangle className="failed-icon" size={16} />
                      ) : (
                        <Check className="success-icon" size={16} />
                      )
                    ) : isCurrent ? (
                      <RefreshCw className="spin" size={16} />
                    ) : (
                      <button
                        type="button"
                        className="remove-file"
                        aria-label={`Remove ${file.name}`}
                        onClick={() =>
                          setFiles((current) =>
                            current.filter(
                              (_, itemIndex) => itemIndex !== index,
                            ),
                          )
                        }
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                );
              })}
              <div className="queue-actions">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={processing}
                  onClick={() => {
                    setFiles([]);
                    setResults([]);
                  }}
                >
                  Clear queue
                </button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={processing || !activeJobId}
                  onClick={() => void processFiles()}
                >
                  {processing
                    ? `Processing ${currentIndex + 1}/${files.length}…`
                    : `Submit and process ${files.length} resume${files.length === 1 ? '' : 's'}`}
                </button>
                {results.some((item) => item.status !== 'failed') &&
                  !processing && (
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={onViewTalent}
                    >
                      View in talent pool
                    </button>
                  )}
              </div>
            </div>
          )}
        </div>
        <aside className="workflow-aside">
          <h3>Secure processing flow</h3>
          {[
            'Private file storage',
            'Duplicate detection',
            'Resume parsing',
            'AI candidate profile',
            'Job-specific scoring',
            'Saved to talent pool',
          ].map((step, index) => (
            <div key={step}>
              <span>{index + 1}</span>
              <p>
                <b>{step}</b>
                <small>
                  {index === 1
                    ? 'Email, phone, profile URL and file fingerprint'
                    : 'Runs independently for each file'}
                </small>
              </p>
            </div>
          ))}
          <p className="safety-note">
            <ShieldCheck size={16} /> One unreadable file never stops the rest
            of the batch.
          </p>
        </aside>
      </section>
    </div>
  );
}

function TalentPool({
  candidates,
  onCandidate,
  title,
  activeJob,
  initialMinScore = 0,
  onRerun,
  onFiltersChange,
}: {
  candidates: Candidate[];
  onCandidate: (candidate: Candidate) => void;
  title: string;
  activeJob?: Job;
  initialMinScore?: number;
  onRerun?: () => Promise<void>;
  onFiltersChange?: (filters: Record<string, string>) => Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [rerunning, setRerunning] = useState(false);
  const [minScore, setMinScore] = useState(initialMinScore);
  const [role, setRole] = useState('');
  const [family, setFamily] = useState('');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState('');
  const [minimumExperience, setMinimumExperience] = useState(0);
  const [architectureLevel, setArchitectureLevel] = useState(-1);
  const firstFilterRender = useRef(true);
  const [sort, setSort] = useState<'score' | 'experience' | 'date' | 'name'>(
    activeJob ? 'score' : 'experience',
  );
  const filtered = useMemo(() => {
    const terms = query
      .toLowerCase()
      .split(/[+\s]+/)
      .filter(Boolean);
    const matches = candidates.filter(
      (candidate) =>
        candidate.score >= minScore &&
        (!role || candidate.primaryRole === role) &&
        (!family || candidate.primaryDomain === family) &&
        (!location || candidate.location === location) &&
        (!status || candidate.status === status) &&
        candidate.experience >= minimumExperience &&
        (architectureLevel < 0 ||
          candidate.architectureOwnershipLevel === architectureLevel) &&
        (!terms.length ||
          terms.every((term) =>
            JSON.stringify(candidate).toLowerCase().includes(term),
          )),
    );
    return matches.sort((a, b) =>
      sort === 'score'
        ? b.score - a.score
        : sort === 'experience'
          ? b.experience - a.experience
          : sort === 'name'
            ? a.name.localeCompare(b.name)
            : (b.applications[0]?.date ?? 0) - (a.applications[0]?.date ?? 0),
    );
  }, [
    query,
    candidates,
    minScore,
    role,
    family,
    location,
    status,
    minimumExperience,
    architectureLevel,
    sort,
  ]);
  const filterOptions = useMemo(
    () => ({
      roles: [
        ...new Set(
          candidates.map((candidate) => candidate.primaryRole).filter(Boolean),
        ),
      ].sort(),
      families: [
        ...new Set(
          candidates
            .map((candidate) => candidate.primaryDomain)
            .filter(Boolean),
        ),
      ].sort(),
      locations: [
        ...new Set(
          candidates.map((candidate) => candidate.location).filter(Boolean),
        ),
      ].sort(),
      statuses: [
        ...new Set(
          candidates.map((candidate) => candidate.status).filter(Boolean),
        ),
      ].sort(),
    }),
    [candidates],
  );
  useEffect(() => {
    if (activeJob || !onFiltersChange) return;
    if (firstFilterRender.current) {
      firstFilterRender.current = false;
      return;
    }
    const timeout = setTimeout(() => {
      void onFiltersChange({
        ...(query ? { q: query } : {}),
        ...(role ? { role } : {}),
        ...(family ? { family } : {}),
        ...(location ? { location } : {}),
        ...(status ? { status } : {}),
        ...(minimumExperience
          ? { minExperience: String(minimumExperience) }
          : {}),
        ...(architectureLevel >= 0
          ? { architecture: String(architectureLevel) }
          : {}),
      });
    }, 350);
    return () => clearTimeout(timeout);
  }, [
    activeJob,
    onFiltersChange,
    query,
    role,
    family,
    location,
    status,
    minimumExperience,
    architectureLevel,
  ]);
  function search() {
    setSearching(true);
    setTimeout(() => setSearching(false), 650);
  }
  return (
    <div className="content">
      <PageHeading
        eyebrow={
          activeJob ? 'Job-specific AI ranking' : 'Reusable candidate database'
        }
        title={
          activeJob
            ? `${initialMinScore >= 80 ? 'Strong matches' : 'AI ranking'} for ${activeJob.title}`
            : title
        }
        copy={
          activeJob
            ? `${candidates.length} candidate${candidates.length === 1 ? '' : 's'} scored against the responsibilities, required skills, and experience defined for ${activeJob.client || 'this job'}.`
            : `${candidates.length} permanent candidate profile${candidates.length === 1 ? '' : 's'}, searchable across skills, evidence, roles and application history.`
        }
        action={
          activeJob && onRerun ? (
            <button
              type="button"
              className="primary-button"
              disabled={rerunning}
              onClick={async () => {
                setRerunning(true);
                await onRerun();
                setRerunning(false);
              }}
            >
              <RefreshCw size={16} />{' '}
              {rerunning ? 'Matching…' : 'Re-run AI matching'}
            </button>
          ) : undefined
        }
      />
      {activeJob && (
        <section className="job-intelligence-band">
          <div>
            <span>Job family</span>
            <b>{activeJob.jobFamily || 'Analyzing'}</b>
          </div>
          <div>
            <span>Primary role</span>
            <b>{activeJob.primaryRole || activeJob.title}</b>
          </div>
          <div>
            <span>Matching status</span>
            <b>{activeJob.matchingStatus || 'Completed'}</b>
          </div>
          <div>
            <span>Seniority / experience</span>
            <b>
              {activeJob.seniority || 'Professional'} ·{' '}
              {activeJob.requiredExperience || activeJob.minimumExperience || 0}
              + years
            </b>
          </div>
          <div>
            <span>Architecture requirement</span>
            <b>
              Level {activeJob.requiredArchitectureLevel ?? 0}/5 ·{' '}
              {activeJob.roleType || 'individual contributor'}
            </b>
          </div>
          <div>
            <span>Critical requirements</span>
            <b>
              {activeJob.criticalRequirements?.join(' · ') || 'Being analyzed'}
            </b>
          </div>
          <div>
            <span>Important requirements</span>
            <b>
              {activeJob.importantRequirements?.join(' · ') || 'None specified'}
            </b>
          </div>
          <div>
            <span>Optional requirements</span>
            <b>
              {activeJob.optionalRequirements?.join(' · ') || 'None specified'}
            </b>
          </div>
          <div>
            <span>Core technologies</span>
            <b>
              {activeJob.technicalRequirements?.join(' · ') ||
                'No technology requirement identified'}
            </b>
          </div>
          <div>
            <span>Industry / regulatory</span>
            <b>
              {[
                ...(activeJob.industryRequirements ?? []),
                ...(activeJob.regulatoryRequirements ?? []),
              ].join(' · ') || 'No specific requirement'}
            </b>
          </div>
          <div>
            <span>Certifications</span>
            <b>{activeJob.certifications?.join(' · ') || 'Not required'}</b>
          </div>
        </section>
      )}
      {activeJob &&
        (() => {
          const recommended = filtered.find(
            (candidate) =>
              candidate.score >= 80 &&
              Number(candidate.domainMatchScore ?? 0) >= 70,
          );
          return recommended ? (
            <section className="ranking-panel ai-recommendation">
              <div>
                <p className="eyebrow">AI recommended candidate</p>
                <h2>{recommended.name}</h2>
                <p>
                  {recommended.primaryRole} · {recommended.experience} years ·{' '}
                  {recommended.score}% job-specific match
                </p>
              </div>
              <div className="role-tags">
                {recommended.matched.slice(0, 5).map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </div>
              <p className="recommendation-copy">
                {recommended.recommendation}
              </p>
              <button
                className="secondary-button"
                onClick={() => onCandidate(recommended)}
              >
                Review evidence
              </button>
            </section>
          ) : (
            <section className="ranking-panel ai-recommendation empty-recommendation">
              <h2>
                No strong matching candidates currently available in the Talent
                Pool.
              </h2>
              <p>
                Potential or adjacent profiles remain available below for
                recruiter review.
              </p>
            </section>
          );
        })()}
      <section className="talent-search">
        <div>
          <Sparkles size={20} />
          <span>
            <b>Find candidates for a new requirement</b>
            <small>
              Search profiles, best-fit roles and demonstrated resume evidence.
            </small>
          </span>
        </div>
        <label>
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && search()}
            placeholder="Salesforce + Migration + Government"
          />
          <button onClick={search}>
            {searching ? 'Searching…' : 'Search talent pool'}
          </button>
        </label>
      </section>
      <div className="filter-row">
        {!activeJob && (
          <>
            <label>
              Primary role
              <select
                value={role}
                onChange={(event) => setRole(event.target.value)}
              >
                <option value="">All roles</option>
                {filterOptions.roles.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              Job family
              <select
                value={family}
                onChange={(event) => setFamily(event.target.value)}
              >
                <option value="">All families</option>
                {filterOptions.families.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              Experience
              <select
                value={minimumExperience}
                onChange={(event) =>
                  setMinimumExperience(Number(event.target.value))
                }
              >
                <option value="0">Any experience</option>
                <option value="3">3+ years</option>
                <option value="5">5+ years</option>
                <option value="8">8+ years</option>
                <option value="12">12+ years</option>
              </select>
            </label>
            <label>
              Location
              <select
                value={location}
                onChange={(event) => setLocation(event.target.value)}
              >
                <option value="">All locations</option>
                {filterOptions.locations.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              Architecture
              <select
                value={architectureLevel}
                onChange={(event) =>
                  setArchitectureLevel(Number(event.target.value))
                }
              >
                <option value="-1">All levels</option>
                {[0, 1, 2, 3, 4, 5].map((item) => (
                  <option value={item} key={item}>
                    Level {item}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Status
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="">All statuses</option>
                {filterOptions.statuses.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
          </>
        )}
        {activeJob && (
          <label>
            Minimum score
            <select
              value={minScore}
              onChange={(event) => setMinScore(Number(event.target.value))}
            >
              <option value="0">All scores</option>
              <option value="90">90+</option>
              <option value="80">80+</option>
              <option value="70">70+</option>
              <option value="60">60+</option>
            </select>
          </label>
        )}
        <label>
          Sort by
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as typeof sort)}
          >
            {activeJob && <option value="score">JD match score</option>}
            <option value="experience">Total experience</option>
            <option value="date">Application date</option>
            <option value="name">Name</option>
          </select>
        </label>
        <button
          type="button"
          onClick={() => {
            setQuery('');
            setMinScore(0);
            setSort(activeJob ? 'score' : 'experience');
            setRole('');
            setFamily('');
            setLocation('');
            setStatus('');
            setMinimumExperience(0);
            setArchitectureLevel(-1);
          }}
        >
          Clear filters
        </button>
      </div>
      <section className="ranking-panel talent-results">
        <div className="panel-header">
          <div>
            <h2>
              {query
                ? `${filtered.length} relevant candidates`
                : activeJob
                  ? `AI-ranked candidates for ${activeJob.title}`
                  : 'Recently updated candidates'}
            </h2>
            <p>
              {query
                ? 'Semantic and structured profile matches, ordered by relevance'
                : activeJob
                  ? 'Ordered by job-specific evidence. Open any candidate for the full score breakdown.'
                  : 'Your full saved talent pool remains available for every future job.'}
            </p>
          </div>
          <span className="live-result-count">
            {filtered.length} live result{filtered.length === 1 ? '' : 's'}
          </span>
        </div>
        {filtered.length ? (
          <CandidateTable
            items={filtered}
            onCandidate={onCandidate}
            showJobScore={Boolean(activeJob)}
          />
        ) : (
          <div className="empty-state">
            <UserRoundSearch size={28} />
            <h3>
              {activeJob
                ? 'No strong matching candidates found in Talent Pool.'
                : 'No candidates match these filters.'}
            </h3>
            <p>
              {activeJob
                ? 'The ranking intentionally excludes weak career-domain and role-level matches.'
                : 'Clear or adjust the filters to see more profiles.'}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

function ProcessedResumes({
  candidates,
  onCandidate,
}: {
  candidates: Candidate[];
  onCandidate: (candidate: Candidate, tab?: CandidateDetailTab) => void;
}) {
  type ProcessingRecord = {
    id: string;
    candidate_id?: string | null;
    candidate_name?: string | null;
    filename?: string | null;
    status?: string | null;
    stage?: string | null;
    error_message?: string | null;
    primary_role?: string | null;
    primary_domain?: string | null;
    resume_id?: string | null;
    created_at?: number | null;
    updated_at?: number | null;
  };
  const [records, setRecords] = useState<ProcessingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    async function loadProcessing() {
      try {
        const response = await fetch('/api/processing');
        const data = (await response.json()) as { jobs?: ProcessingRecord[] };
        setRecords(data.jobs ?? []);
      } finally {
        setLoading(false);
      }
    }
    void loadProcessing();
  }, []);
  return (
    <div className="content">
      <PageHeading
        eyebrow="Resume operations"
        title="Processed resumes"
        copy="Actual resume processing records, classification results, and retained original files."
      />
      <section className="ranking-panel talent-results">
        <div className="panel-header">
          <div>
            <h2>Resume processing history</h2>
            <p>
              {loading
                ? 'Loading processing records…'
                : `${records.length} processing records`}
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Resume</th>
                <th>Processed</th>
                <th>Parse status</th>
                <th>Classification</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => {
                const candidate = candidates.find(
                  (item) => item.id === record.candidate_id,
                );
                return (
                  <tr key={record.id}>
                    <td>
                      <b>{record.candidate_name ?? 'Candidate unavailable'}</b>
                    </td>
                    <td>{record.filename ?? ''}</td>
                    <td>
                      {new Date(
                        Number(record.updated_at ?? record.created_at ?? 0),
                      ).toLocaleString()}
                    </td>
                    <td>
                      <span
                        className={
                          record.status === 'processed'
                            ? 'status-pill'
                            : 'status-pill draft'
                        }
                      >
                        {record.stage ?? record.status}
                      </span>
                      {record.error_message ? (
                        <small className="table-subtext">
                          {record.error_message}
                        </small>
                      ) : null}
                    </td>
                    <td>
                      <b>{record.primary_role ?? 'Not classified'}</b>
                      <small className="table-subtext">
                        {record.primary_domain ?? ''}
                      </small>
                    </td>
                    <td>
                      <div className="row-actions">
                        {candidate && (
                          <button onClick={() => onCandidate(candidate)}>
                            View candidate
                          </button>
                        )}
                        {record.resume_id ? (
                          <a
                            href={`/api/resumes?id=${encodeURIComponent(record.resume_id)}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            View resume
                          </a>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function StrongMatchesView({
  matches,
  onOpen,
}: {
  matches: DashboardData['strongMatches'];
  onOpen: (jobId: string) => void;
}) {
  return (
    <div className="content">
      <PageHeading
        eyebrow="Job-specific recommendations"
        title="Strong candidate matches"
        copy="Each candidate is shown with the exact job and evidence-based score that made the match strong."
      />
      <section className="ranking-panel talent-results">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Primary role</th>
                <th>Matched job</th>
                <th>AI match</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {matches.map((match) => (
                <tr key={`${match.candidateId}-${match.jobId}`}>
                  <td>
                    <b>{match.candidateName}</b>
                    <small className="table-subtext">
                      {match.currentTitle}
                    </small>
                  </td>
                  <td>{match.primaryRole}</td>
                  <td>
                    <b>{match.jobTitle}</b>
                  </td>
                  <td>
                    <span className="score excellent-score">{match.score}</span>{' '}
                    {match.matchLevel}
                  </td>
                  <td>
                    <button
                      className="secondary-button"
                      onClick={() => onOpen(match.jobId)}
                    >
                      View match
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!matches.length && (
          <div className="empty-state">
            <UserRoundSearch size={24} />
            <h3>No strong matches yet</h3>
            <p>
              Create a job or re-run matching to evaluate the latest Talent
              Pool.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

function Reports({
  candidates,
  jobs,
}: {
  candidates: Candidate[];
  jobs: Job[];
}) {
  const counts = {
    excellent: candidates.filter((item) => item.score >= 90).length,
    strong: candidates.filter((item) => isStrongMatch(item.score) && item.score < 90)
      .length,
    possible: candidates.filter((item) => item.score >= 70 && item.score < 80)
      .length,
    low: candidates.filter((item) => item.score < 70).length,
  };
  const max = Math.max(1, ...Object.values(counts));
  const bands = [
    { label: 'Excellent match', value: counts.excellent, tone: 'excellent' },
    { label: 'Strong match', value: counts.strong, tone: 'strong' },
    { label: 'Possible match', value: counts.possible, tone: 'possible' },
    { label: 'Recruiter review', value: counts.low, tone: 'low' },
  ];
  const statusCounts = [
    'AI Reviewed',
    'Recruiter Reviewed',
    'Shortlisted',
    'Contacted',
    'Interviewing',
    'Submitted',
  ].map(
    (status) =>
      [
        status,
        candidates.filter((candidate) => candidate.status === status).length,
      ] as const,
  );
  return (
    <div className="content">
      <PageHeading
        eyebrow="Recruiting insights"
        title="Reports"
        copy="Live operational visibility from stored jobs, applications, and candidate scores."
        action={
          <button className="secondary-button" onClick={() => window.print()}>
            <FileText size={16} /> Export report
          </button>
        }
      />
      <section className="metric-strip">
        <div>
          <span>Candidates reviewed</span>
          <strong>{candidates.length}</strong>
          <small>Live database</small>
        </div>
        <div>
          <span>Open jobs</span>
          <strong>{jobs.filter((job) => job.status === 'Open').length}</strong>
          <small>Active requirements</small>
        </div>
        <div>
          <span>Strong-match rate</span>
          <strong>
            {candidates.length
              ? Math.round(
                  ((counts.excellent + counts.strong) / candidates.length) *
                    100,
                )
              : 0}
            %
          </strong>
          <small className="positive">Score 80+</small>
        </div>
        <div>
          <span>Original resumes</span>
          <strong>
            {candidates.reduce(
              (sum, candidate) => sum + candidate.resumes.length,
              0,
            )}
          </strong>
          <small>Securely retained</small>
        </div>
      </section>
      <section className="report-grid">
        <article className="report-panel">
          <div className="panel-header">
            <div>
              <h2>Match distribution</h2>
              <p>Current selected-job scores</p>
            </div>
          </div>
          <div className="report-bars">
            {bands.map((band) => (
              <div key={band.label}>
                <span>{band.label}</span>
                <i>
                  <b
                    className={band.tone}
                    style={{ width: `${(band.value / max) * 100}%` }}
                  />
                </i>
                <strong>{band.value}</strong>
              </div>
            ))}
          </div>
        </article>
        <article className="report-panel">
          <div className="panel-header">
            <div>
              <h2>Pipeline movement</h2>
              <p>Current candidate statuses</p>
            </div>
          </div>
          <div className="pipeline-list">
            {statusCounts.map(([label, value], index) => (
              <div key={label}>
                <span>{index + 1}</span>
                <p>{label}</p>
                <b>{value}</b>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}

function SettingsView({
  user,
  setUser,
  setNotice,
}: {
  user: User;
  setUser: (user: User) => void;
  setNotice: (notice: string) => void;
}) {
  const router = useRouter();
  const [weights, setWeights] = useState({
    mustHave: 35,
    experience: 25,
    projects: 20,
    preferred: 10,
    evidence: 10,
  });
  const [saving, setSaving] = useState(false);
  const [reprocessing, setReprocessing] = useState(false);
  const [intake, setIntake] = useState({
    maxFileSize: 20,
    processingConcurrency: 1,
    automaticScoring: true,
    duplicateDetection: true,
  });
  const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
  async function save(
    event: React.SyntheticEvent<HTMLFormElement, SubmitEvent>,
  ) {
    event.preventDefault();
    setSaving(true);
    const form = new FormData(event.currentTarget);
    const payload = {
      fullName: form.get('fullName'),
      organizationName: form.get('organizationName'),
      ...weights,
      ...intake,
    };
    try {
      const response = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string; user: User };
      if (!response.ok) throw new Error(data.error);
      setUser(data.user);
      setNotice('Settings saved successfully.');
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : 'Unable to save settings.',
      );
    } finally {
      setSaving(false);
    }
  }
  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
    router.refresh();
  }
  return (
    <div className="content narrow-content">
      <PageHeading
        eyebrow="Workspace administration"
        title="Settings"
        copy="Manage your recruiter profile, organization and evidence-based scoring defaults."
      />
      <form className="settings-layout" onSubmit={save}>
        <section className="settings-main">
          <div className="settings-section">
            <div>
              <h2>Recruiter profile</h2>
              <p>This name appears in TalentRank AI and on recruiter notes.</p>
            </div>
            <div className="form-grid settings-fields">
              <label>
                Full name
                <input name="fullName" defaultValue={user.fullName} required />
              </label>
              <label>
                Email address
                <input value={user.email} disabled />
              </label>
              <label className="full-field">
                Organization name
                <input
                  name="organizationName"
                  defaultValue="TalentRank Recruiting"
                  required
                />
              </label>
            </div>
          </div>
          <div className="settings-section">
            <div>
              <h2>Default scoring weights</h2>
              <p>
                Every score remains candidate × specific job description.
                Weights must total 100.
              </p>
            </div>
            <div className="weight-list">
              {(
                [
                  ['mustHave', 'Must-have skills & technologies', 35],
                  ['experience', 'Relevant hands-on experience', 25],
                  ['projects', 'Similar project / domain experience', 20],
                  ['preferred', 'Preferred skills & certifications', 10],
                  ['evidence', 'Quality of resume evidence', 10],
                ] as const
              ).map(([key, label, max]) => (
                <label key={key}>
                  <span>{label}</span>
                  <input
                    type="range"
                    min="0"
                    max={Math.max(50, max)}
                    value={weights[key]}
                    onChange={(event) =>
                      setWeights((current) => ({
                        ...current,
                        [key]: Number(event.target.value),
                      }))
                    }
                  />
                  <output>{weights[key]}</output>
                </label>
              ))}
            </div>
            <div
              className={
                total === 100 ? 'weight-total valid' : 'weight-total invalid'
              }
            >
              <span>Total</span>
              <strong>{total}/100</strong>
            </div>
          </div>
          <div className="settings-section">
            <div>
              <h2>Resume intake</h2>
              <p>
                Control safe batch-processing defaults for manual and folder
                uploads.
              </p>
            </div>
            <div className="intake-settings-grid">
              <label>
                Allowed file types
                <input value="PDF, DOC, DOCX, TXT" disabled />
              </label>
              <label>
                Maximum file size
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={intake.maxFileSize}
                  onChange={(event) =>
                    setIntake((current) => ({
                      ...current,
                      maxFileSize: Number(event.target.value),
                    }))
                  }
                />
                <span>MB per resume</span>
              </label>
              <label>
                Processing concurrency
                <input
                  type="number"
                  min="1"
                  max="5"
                  value={intake.processingConcurrency}
                  onChange={(event) =>
                    setIntake((current) => ({
                      ...current,
                      processingConcurrency: Number(event.target.value),
                    }))
                  }
                />
                <span>Sequential is safest for large batches</span>
              </label>
              <label
                className="toggle-setting"
                aria-label="Duplicate detection"
              >
                <input
                  type="checkbox"
                  checked={intake.duplicateDetection}
                  onChange={(event) =>
                    setIntake((current) => ({
                      ...current,
                      duplicateDetection: event.target.checked,
                    }))
                  }
                />
                <span>
                  <b>Duplicate detection</b>
                  <small>
                    Check file fingerprint, email, and phone before creating
                    profiles.
                  </small>
                </span>
              </label>
              <label
                className="toggle-setting"
                aria-label="Automatic job scoring"
              >
                <input
                  type="checkbox"
                  checked={intake.automaticScoring}
                  onChange={(event) =>
                    setIntake((current) => ({
                      ...current,
                      automaticScoring: event.target.checked,
                    }))
                  }
                />
                <span>
                  <b>Automatic job scoring</b>
                  <small>
                    Analyze every resume against its selected active job.
                  </small>
                </span>
              </label>
            </div>
          </div>
          <div className="settings-section safety-settings">
            <div>
              <h2>Decision-support safeguards</h2>
              <p>These protections are always active and cannot be disabled.</p>
            </div>
            <div className="safeguard-list">
              <span>
                <ShieldCheck size={16} /> No automatic rejection from AI scores
              </span>
              <span>
                <ShieldCheck size={16} /> Protected characteristics are excluded
              </span>
              <span>
                <ShieldCheck size={16} /> Recruiters can inspect original resume
                evidence
              </span>
              <span>
                <ShieldCheck size={16} /> Human notes stay separate from AI
                content
              </span>
            </div>
          </div>
        </section>
        <aside className="settings-actions">
          <button className="primary-button" disabled={saving || total !== 100}>
            <Save size={16} />
            {saving ? 'Saving…' : 'Save settings'}
          </button>
          {user.role === 'admin' && (
            <>
              <button
                type="button"
                className="secondary-button"
                disabled={reprocessing}
                onClick={async () => {
                  if (
                    !window.confirm(
                      'Reprocess resumes marked incomplete or failed from their original stored files?',
                    )
                  )
                    return;
                  setReprocessing(true);
                  const response = await fetch('/api/candidates', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'reprocess-incomplete' }),
                  });
                  const data = (await response.json()) as {
                    error?: string;
                    candidates?: number;
                    complete?: number;
                    incomplete?: number;
                    missingOriginal?: number;
                  };
                  setReprocessing(false);
                  setNotice(
                    response.ok
                      ? `Reprocessed ${data.candidates ?? 0} resumes: ${data.complete ?? 0} recovered, ${data.incomplete ?? 0} still incomplete, ${data.missingOriginal ?? 0} missing originals.`
                      : (data.error ?? 'Resume reprocessing failed.'),
                  );
                }}
              >
                <RefreshCw size={16} />
                {reprocessing
                  ? 'Reprocessing resumes…'
                  : 'Reprocess incomplete resumes'}
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={reprocessing}
                onClick={async () => {
                if (
                  !window.confirm(
                    'Re-analyze every stored resume, update professional roles, and recalculate all active-job matches?',
                  )
                )
                  return;
                setReprocessing(true);
                const response = await fetch('/api/candidates', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ action: 'reanalyze-all' }),
                });
                const data = (await response.json()) as {
                  error?: string;
                  candidates?: number;
                  jobs?: number;
                  changed?: number;
                  changes?: Array<{
                    candidateName: string;
                    beforeRole: string;
                    afterRole: string;
                  }>;
                };
                setReprocessing(false);
                const examples = (data.changes ?? [])
                  .slice(0, 3)
                  .map(
                    (change) =>
                      `${change.candidateName}: ${change.beforeRole} → ${change.afterRole}`,
                  )
                  .join('; ');
                setNotice(
                  response.ok
                    ? `Re-analyzed ${data.candidates ?? 0} candidates; ${data.changed ?? 0} roles changed; recalculated ${data.jobs ?? 0} active jobs.${examples ? ` ${examples}` : ''}`
                    : (data.error ?? 'Reprocessing failed.'),
                );
                }}
              >
                <RefreshCw size={16} />
                {reprocessing
                  ? 'Reprocessing all resumes…'
                  : 'Reprocess all resumes'}
              </button>
            </>
          )}
          <button
            type="button"
            className="secondary-button danger-button"
            onClick={logout}
          >
            <LogOut size={16} /> Sign out
          </button>
          <p>
            Signed in as
            <br />
            <b>{user.email}</b>
          </p>
        </aside>
      </form>
    </div>
  );
}

function CandidateDetail({
  candidate,
  initialTab,
  onClose,
  setNotice,
  canReanalyze,
  onReanalyzed,
}: {
  candidate: Candidate;
  initialTab: CandidateDetailTab;
  onClose: () => void;
  setNotice: (notice: string) => void;
  canReanalyze: boolean;
  onReanalyzed: () => Promise<void>;
}) {
  const [tab, setTab] = useState<CandidateDetailTab>(initialTab);
  const [note, setNote] = useState('');
  const [reanalyzing, setReanalyzing] = useState(false);
  async function reanalyze() {
    setReanalyzing(true);
    const response = await fetch('/api/candidates', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateId: candidate.id, action: 'reanalyze' }),
    });
    const payload = (await response.json()) as { error?: string };
    setReanalyzing(false);
    if (!response.ok)
      return setNotice(payload.error ?? 'Candidate re-analysis failed.');
    setNotice('Candidate profile and all active-job scores were re-analyzed.');
    await onReanalyzed();
  }
  async function saveNote() {
    if (!note.trim()) return;
    try {
      const response = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ candidateId: candidate.id, note }),
      });
      if (!response.ok) throw new Error();
      setNote('');
      setNotice('Recruiter note saved separately from AI analysis.');
    } catch {
      setNotice('The note could not be saved.');
    }
  }
  return (
    <div className="modal-layer">
      <dialog
        open
        className="candidate-modal"
        aria-label={`${candidate.name} candidate profile`}
      >
        <header>
          <div className="candidate-cell">
            <span className="avatar detail-avatar">{candidate.initials}</span>
            <span>
              <b>{candidate.name}</b>
              <small>
                {candidate.title} · {candidate.company}
              </small>
            </span>
          </div>
          <div className="candidate-contact">
            <span>
              <MapPin size={14} />
              {candidate.location}
            </span>
            <span>
              <Mail size={14} />
              {candidate.email}
            </span>
            <span>
              <Phone size={14} />
              {candidate.phone}
            </span>
          </div>
          {canReanalyze && (
            <button
              type="button"
              className="secondary-button"
              disabled={reanalyzing}
              onClick={reanalyze}
            >
              <RefreshCw size={15} />
              {reanalyzing ? 'Re-analyzing…' : 'Re-analyze candidate'}
            </button>
          )}
          <button
            className="close-button"
            aria-label="Close candidate"
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </header>
        <nav className="detail-tabs">
          {(
            [
              'analysis',
              'recruiter-notes',
              'screening',
              'red-flags',
              'resume',
              'applications',
              'notes',
            ] as const
          ).map((item) => (
            <button
              className={tab === item ? 'active' : ''}
              onClick={() => setTab(item)}
              key={item}
            >
              {item === 'analysis'
                ? 'AI analysis'
                : item === 'recruiter-notes'
                  ? 'AI Why Check'
                : item === 'red-flags'
                  ? 'Resume red flags'
                  : item[0].toUpperCase() + item.slice(1)}
            </button>
          ))}
        </nav>
        <div className="candidate-body">
          {tab === 'analysis' && (
            <>
              <div className="resume-pane">
                <article className="resume-paper">
                  <div className="resume-top">
                    <h2>{candidate.name}</h2>
                    <p>{candidate.primaryRole}</p>
                    <span>{candidate.title}</span>
                  </div>
                  <section>
                    <h3>Professional summary</h3>
                    <p>
                      {candidate.summary ||
                        'Loading the stored candidate analysis…'}
                    </p>
                  </section>
                  <section>
                    <h3>Top skills</h3>
                    <p>{candidate.skills.join(' · ') || 'Loading skills…'}</p>
                  </section>
                </article>
              </div>
              <div className="analysis-pane">
                {candidate.scoreBreakdown ? (
                  <div className="overall-score">
                    <div>
                      <p>Overall AI match</p>
                      <strong>
                        {candidate.score}
                        <small>/100</small>
                      </strong>
                      <span>
                        {candidate.score >= 90
                          ? 'Strong fit'
                          : candidate.score >= 80
                            ? 'Good fit'
                            : candidate.score >= 70
                              ? 'Possible fit'
                              : 'Recruiter review'}
                      </span>
                    </div>
                    <p>
                      <ShieldCheck size={15} /> Decision support only. Review
                      resume evidence before acting.
                    </p>
                  </div>
                ) : (
                  <div className="analysis-section">
                    <h3>No Talent Pool score</h3>
                    <p className="recommendation-copy">
                      Scores appear only after you open a specific Job ranking.
                      The Talent Pool keeps this profile neutral and reusable.
                    </p>
                  </div>
                )}
                {candidate.scoreBreakdown && (
                  <ScoreBreakdown candidate={candidate} />
                )}
                <div className="analysis-section">
                  <h3>Primary-role alignment</h3>
                  <p className="recommendation-copy">
                    {candidate.roleAlignment.reason}
                  </p>
                </div>
                <div className="analysis-section">
                  <h3>Career classification</h3>
                  <p className="recommendation-copy">
                    <b>{candidate.primaryRole}</b> ·{' '}
                    {candidate.primaryRoleConfidence}% confidence · architecture
                    ownership {candidate.architectureOwnershipLevel}/5
                  </p>
                  <div className="role-tags">
                    <span>
                      Developer strength {candidate.developerStrength}%
                    </span>
                    <span>
                      Architect strength {candidate.architectStrength}%
                    </span>
                    <span>{candidate.seniority}</span>
                    <span>{candidate.leadershipLevel}</span>
                    {candidate.specializations.map((item) => (
                      <span key={item}>{item}</span>
                    ))}
                    {Object.entries(candidate.roleStrengths ?? {})
                      .filter(
                        ([name]) => !['developer', 'architect'].includes(name),
                      )
                      .map(([name, score]) => (
                        <span key={name}>
                          {name.replace(/([A-Z])/g, ' $1')} {score}%
                        </span>
                      ))}
                  </div>
                  <ul>
                    {candidate.classificationReasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
                <div className="analysis-section">
                  <h3>AI professional assessment</h3>
                  <p className="recommendation-copy">
                    {candidate.professionalSummary || candidate.summary}
                  </p>
                  <div className="role-tags">
                    <span>Current title: {candidate.title}</span>
                    <span>AI role: {candidate.primaryRole}</span>
                    <span>
                      Role cluster: {candidate.roleCluster || 'Not classified'}
                    </span>
                    <span>Hands-on level: {candidate.handsOnLevel}</span>
                  </div>
                  {candidate.careerDirection && (
                    <p className="recommendation-copy">
                      <b>Career direction:</b> {candidate.careerDirection}
                    </p>
                  )}
                  <div className="role-tags">
                    {(candidate.domainExperience ?? []).map((item) => (
                      <span key={item.domain}>
                        {item.domain}: {item.estimatedYears} estimated years
                      </span>
                    ))}
                    {(candidate.industries ?? []).map((item) => (
                      <span key={item}>{item}</span>
                    ))}
                    {(candidate.regulatoryKnowledge ?? []).map((item) => (
                      <span key={item}>{item}</span>
                    ))}
                  </div>
                </div>
                {(candidate.skillContexts?.length ?? 0) > 0 && (
                  <div className="analysis-section">
                    <h3>Skill proficiency and context</h3>
                    <div className="evidence-grid">
                      {candidate.skillContexts?.map((item) => (
                        <article key={item.skill}>
                          <b>{item.skill}</b>
                          <span>
                            {item.proficiency} · {item.usageContext}
                          </span>
                          <small>
                            {item.estimatedYears
                              ? `${item.estimatedYears} years · `
                              : ''}
                            {item.recency}
                          </small>
                          <p>{item.evidence}</p>
                        </article>
                      ))}
                    </div>
                  </div>
                )}
                {(candidate.employmentHistory?.length ?? 0) > 0 && (
                  <div className="analysis-section">
                    <h3>Experience timeline</h3>
                    <div className="evidence-grid">
                      {candidate.employmentHistory?.map((item, index) => (
                        <article key={`${item.dates}-${index}`}>
                          <b>{item.title}</b>
                          <span>{item.company}</span>
                          <small>{item.dates}</small>
                          <p>{item.responsibilities.join(' ')}</p>
                        </article>
                      ))}
                    </div>
                  </div>
                )}
                <AnalysisList
                  title="Matched requirements"
                  tone="match"
                  items={candidate.matched}
                />
                <AnalysisList
                  title="Missing or unclear"
                  tone="gap"
                  items={candidate.missing}
                />
                <div className="analysis-section">
                  <h3>Strengths and evidence</h3>
                  <ul>
                    {(candidate.strengths.length
                      ? candidate.strengths
                      : candidate.evidence
                    ).map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="analysis-section">
                  <h3>Recommendation</h3>
                  <p className="recommendation-copy">
                    {candidate.recommendation}
                  </p>
                </div>
                <div className="analysis-section">
                  <h3>Best-fit alternative roles</h3>
                  <div className="role-tags">
                    {candidate.bestFit.map((item) => (
                      <span key={item.title}>
                        {item.title} · {Math.round(item.confidence)}%
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
          {tab === 'recruiter-notes' && (
            <RecruiterNotesContent
              candidate={candidate}
              setNotice={setNotice}
            />
          )}
          {tab === 'screening' && (
            <div className="single-pane screening-pane">
              <p className="eyebrow">Structured recruiter screen</p>
              <h2>Questions and answer guides</h2>
              <p className="muted-copy">
                Use these prompts to verify the resume’s strongest claims and JD
                gaps. The answer guides describe evidence to listen for; they
                are not answers supplied by the candidate.
              </p>
              <div className="screening-list">
                {candidate.screeningQuestions.map((item, index) => (
                  <article key={`${item.focus}-${index}`}>
                    <span>{index + 1}</span>
                    <div>
                      <small>{item.focus}</small>
                      <h3>{item.question}</h3>
                      <p>
                        <b>Strong answer should include</b>
                        {item.answerGuide}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
          {tab === 'red-flags' && (
            <div className="single-pane red-flag-pane">
              <p className="eyebrow">Resume verification</p>
              <h2>Claims to verify during screening</h2>
              <p className="muted-copy">
                These are evidence gaps or patterns that need validation, not
                proof of dishonesty and not automatic rejection reasons.
              </p>
              <div className="red-flag-list">
                {candidate.redFlags.map((flag) => (
                  <article key={flag.label}>
                    <span className={flag.severity}>
                      <AlertTriangle size={16} />
                    </span>
                    <div>
                      <small>
                        {flag.severity === 'verify'
                          ? 'Verification required'
                          : 'Review point'}
                      </small>
                      <h3>{flag.label}</h3>
                      <p>{flag.detail}</p>
                      {flag.verifyWith && (
                        <p>
                          <b>How to verify</b>
                          {flag.verifyWith}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
          {tab === 'resume' && (
            <div className="single-pane">
              <ResumeContent candidate={candidate} />
            </div>
          )}
          {tab === 'applications' && (
            <div className="single-pane">
              <h2>Application history</h2>
              <div className="timeline">
                {candidate.applications.map((item) => (
                  <div key={`${item.date}-${item.job}`}>
                    <span />
                    <p>
                      <small>{new Date(item.date).toLocaleDateString()}</small>
                      <b>{item.job}</b>
                      <em>
                        {item.score}% match · {item.status}
                      </em>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {tab === 'notes' && (
            <div className="single-pane">
              <h2>Recruiter notes</h2>
              <p className="muted-copy">
                Notes remain separate from AI-generated content and never change
                the match score.
              </p>
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Called candidate, availability, interview notes…"
              />
              <div className="quick-notes">
                {[
                  'Candidate interested',
                  'Available immediately',
                  'Interview scheduled',
                  'Future opportunity',
                  'Do not contact',
                ].map((item) => (
                  <button
                    key={item}
                    onClick={() =>
                      setNote(
                        (current) => `${current}${current ? '\n' : ''}${item}`,
                      )
                    }
                  >
                    {item}
                  </button>
                ))}
              </div>
              <button className="primary-button" onClick={saveNote}>
                <MessageSquare size={16} /> Save note
              </button>
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}

function RecruiterNotesContent({
  candidate,
  setNotice,
}: {
  candidate: Candidate;
  setNotice: (notice: string) => void;
}) {
  const notes = candidate.aiRecruiterNotes;
  async function copyNotes() {
    if (!notes) return;
    const list = (title: string, values: string[]) =>
      values.length
        ? `\n\n${title}\n${values.map((value) => `- ${value}`).join('\n')}`
        : '';
    const content = [
      `AI Why Check: ${candidate.name} for ${notes.jobTitle}`,
      `AI Match: ${candidate.score}/100`,
      `Overall Fit: ${notes.fitLabel ?? notes.recommendation}`,
      `Recommendation: ${notes.recruiterRecommendation ?? notes.recommendation}`,
      `AI Confidence: ${notes.confidence ?? 'Medium'}`,
      `\nOverall Fit Summary\n${(notes.overallSummary ?? notes.whyFit).join(' ')}`,
      list('Strongest Matching Areas', notes.strongestMatches),
      list(
        'Top Reasons This Candidate Matches',
        (notes.topMatchReasons ?? notes.relevantEvidence).map(
          (item) => `${item.requirement}: ${item.evidence}${(item as { whyItMatters?: string }).whyItMatters ? ` Why it matters: ${String((item as { whyItMatters?: string }).whyItMatters)}` : ''}`,
        ),
      ),
      list(
        'Gaps / Areas to Validate',
        notes.gaps.map((gap) => `${gap.severity}: ${gap.explanation}`),
      ),
      list('Potential Risks', notes.risks),
      `\n\nWhy the AI Score Is High\n${notes.scoreExplanation}`,
      list('Main Score Drivers', notes.scoreDrivers),
      list('Suggested Screening Questions', notes.screeningQuestions),
      notes.submissionJustification
        ? `\n\nWhy I Would Submit\n${notes.submissionJustification}`
        : '',
      notes.nonSubmissionReason
        ? `\n\nWhy I Would Not Submit\n${notes.nonSubmissionReason}`
        : '',
    ].join('');
    try {
      await navigator.clipboard.writeText(content);
      setNotice('AI Why Check copied to the clipboard.');
    } catch {
      setNotice('The notes could not be copied. Please retry.');
    }
  }

  if (!notes)
    return (
      <div className="single-pane recruiter-notes-pane">
        <div className="notes-loading">
          <RefreshCw size={18} />
          <div>
            <h2>Generating AI Why Check…</h2>
            <p>
              The candidate ranking is ready. The job-specific evidence notes
              are still being prepared.
            </p>
          </div>
        </div>
      </div>
    );

  return (
    <div className="single-pane recruiter-notes-pane">
      <div className="recruiter-notes-heading">
        <div>
          <p className="eyebrow">Candidate + job evidence analysis</p>
          <h2>AI Why Check</h2>
          <p className="muted-copy">
            Why this exact candidate received this score for the {notes.jobTitle}
            job, based only on the stored JD and resume evidence.
          </p>
        </div>
        <button className="secondary-button" onClick={copyNotes}>
          <Copy size={15} /> Copy Why Check
        </button>
      </div>

      <section className="notes-recommendation">
        <span>{candidate.score}% match</span>
        <strong>{notes.fitLabel ?? notes.recommendation}</strong>
        <p>{(notes.overallSummary ?? notes.whyFit).join(' ')}</p>
      </section>

      <section className="notes-section">
        <h3>Top Reasons This Candidate Matches</h3>
        <div className="why-check-grid">
          {(notes.topMatchReasons ?? notes.relevantEvidence).map((item, index) => (
            <article className="why-check-card" key={`${item.requirement}-${index}`}>
              <span>{index + 1}</span>
              <div>
                <b>{item.requirement}</b>
                {(item as { evidenceLevel?: string }).evidenceLevel && <small>{String((item as { evidenceLevel?: string }).evidenceLevel)}</small>}
                <p><strong>Resume evidence:</strong> {item.evidence}</p>
                {(item as { whyItMatters?: string }).whyItMatters && <p><strong>Why it matters:</strong> {String((item as { whyItMatters?: string }).whyItMatters)}</p>}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="notes-section">
        <h3>JD Requirement-by-Requirement Match</h3>
        <div className="requirement-note-table">
          {notes.requirementAnalysis.map((item) => (
            <article key={`${item.requirement}-${item.importance}`}>
              <div>
                <b>{item.requirement}</b>
                <small>{item.importance} requirement</small>
              </div>
              <span
                className={
                  item.status === 'Strong Match'
                    ? 'note-match'
                    : item.status === 'Partial Match'
                      ? 'note-partial'
                      : 'note-missing'
                }
              >
                {item.matchLevel ?? item.status}
              </span>
              <p><b>Evidence:</b> {item.evidence}<br />{item.explanation}</p>
              <small>{item.evidenceLevel ?? item.responsibilityLevel}</small>
            </article>
          ))}
        </div>
      </section>

      <section className="notes-section split-notes-section">
        <div>
          <h3>Must-Have Skills Analysis</h3>
          <div className="why-check-stack">
            {(notes.mustHaveAnalysis ?? []).map((item) => (
              <article key={item.requirement}>
                <b>{item.requirement}</b><span>{item.status}</span>
                <p><strong>Evidence:</strong> {item.evidence}</p>
                <p>{item.explanation}</p>
              </article>
            ))}
            {!notes.mustHaveAnalysis?.length && <p>No critical requirement list was extracted from the JD.</p>}
          </div>
        </div>
        <div>
          <h3>Nice-to-Have Skills</h3>
          <div className="why-check-stack">
            {(notes.niceToHaveAnalysis ?? []).map((item) => (
              <article key={item.skill}>
                <b>{item.skill}</b>
                <p><strong>Evidence:</strong> {item.evidence}</p>
                <p>{item.valueToRole}</p>
              </article>
            ))}
            {!notes.niceToHaveAnalysis?.length && <p>No separate optional requirements were identified in the JD.</p>}
          </div>
        </div>
      </section>

      <section className="notes-section">
        <h3>Direct Experience vs Keyword Match</h3>
        <div className="evidence-level-grid">
          {(notes.directExperienceAnalysis ?? []).map((item) => (
            <article key={item.label}>
              <strong>{item.count}</strong><b>{item.label}</b><p>{item.explanation}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="notes-section split-notes-section">
        <div>
          <h3>Recent Experience Analysis</h3>
          <ul>{(notes.recentExperienceAnalysis ?? [notes.experienceSummary]).map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
        <div>
          <h3>Domain Experience</h3>
          {(notes.domainAnalysis ?? []).length ? (
            <ul>{notes.domainAnalysis?.map((item) => <li key={item.domain}><b>{item.domain}{item.estimatedYears ? ` – ${item.estimatedYears} years` : ''}:</b> {item.explanation}</li>)}</ul>
          ) : <p>No deep domain experience could be measured reliably from the resume.</p>}
        </div>
      </section>

      <section className="notes-section">
        <h3>Architecture / Leadership Level</h3>
        <p>{notes.leadershipAnalysis ?? 'Leadership scope should be confirmed during screening.'}</p>
      </section>

      <section className="notes-section">
        <h3>Most Relevant Resume Experience</h3>
        <div className="why-check-projects">
          {(notes.relevantProjects ?? []).map((project, index) => (
            <article key={`${project.company}-${project.role}-${index}`}>
              <div><b>{project.company}</b><span>{project.role} · {project.dates}</span></div>
              <ul>{project.relevantWork.map((work) => <li key={work}>{work}</li>)}</ul>
              <p><strong>Why this matters:</strong> {project.whyThisMatters}</p>
            </article>
          ))}
          {!notes.relevantProjects?.length && <p>No sufficiently structured project or position history was extracted.</p>}
        </div>
      </section>

      <section className="notes-section split-notes-section">
        <div>
          <h3>Gaps / Areas to Validate</h3>
          <ul>
            {notes.gaps.length ? (
              notes.gaps.map((gap) => (
                <li key={gap.requirement}>
                  <b>{gap.severity}:</b> {gap.explanation}
                </li>
              ))
            ) : (
              <li>No material requirement gap found in the extracted evidence.</li>
            )}
          </ul>
        </div>
        <div>
          <h3>Potential Risks</h3>
          <ul>
            {notes.risks.length ? (
              notes.risks.map((risk) => <li key={risk}>{risk}</li>)
            ) : (
              <li>No additional professional risk identified from the resume.</li>
            )}
          </ul>
        </div>
      </section>

      <section className="notes-section split-notes-section">
        <div>
          <h3>Candidate Strengths</h3>
          <ol>{(notes.strengths ?? notes.strongestMatches).map((item) => <li key={item}>{item}</li>)}</ol>
        </div>
        <div>
          <h3>Candidate Weaknesses</h3>
          <ol>{(notes.weaknesses ?? notes.risks).map((item) => <li key={item}>{item}</li>)}</ol>
        </div>
      </section>

      <section className="notes-section">
        <h3>Transferable Skills</h3>
        {(notes.transferableSkills ?? []).length ? <ul>{notes.transferableSkills?.map((item) => <li key={item}>{item}</li>)}</ul> : <p>No separate transferable-skill claim is needed; the assessment is based on direct job evidence.</p>}
      </section>

      <section className="notes-section">
        <h3>Why the AI Score Is High</h3>
        <p>{notes.scoreExplanation}</p>
        <p>{notes.experienceSummary}</p>
        <ul>
          {notes.scoreDrivers.map((driver) => (
            <li key={driver}>{driver}</li>
          ))}
        </ul>
        {candidate.scoreBreakdown && <ScoreBreakdown candidate={candidate} />}
      </section>

      <section className="notes-section">
        <h3>Suggested Screening Questions</h3>
        <ol className="notes-questions">
          {notes.screeningQuestions.map((question) => (
            <li key={question}>{question}</li>
          ))}
        </ol>
      </section>

      <section className="notes-section why-check-decision">
        <div>
          <h3>{notes.submissionJustification ? 'Why I Would Submit This Candidate' : 'Why I Would Not Submit This Candidate'}</h3>
          <p>{notes.submissionJustification ?? notes.nonSubmissionReason ?? notes.preview}</p>
        </div>
        <div>
          <h3>Recruiter Recommendation</h3>
          <strong>{notes.recruiterRecommendation ?? notes.recommendation}</strong>
          <p>{notes.scoreExplanation}</p>
        </div>
        <div className="why-check-confidence">
          <h3>AI Confidence</h3>
          <strong>{notes.confidence ?? 'Medium'}</strong>
          <p>{notes.confidenceExplanation ?? 'Review the resume evidence and validate unclear claims during screening.'}</p>
        </div>
      </section>

      <section className="notes-section notes-safety">
        <ShieldCheck size={16} />
        <p>
          Evidence-based decision support only. No personal or protected
          characteristics are used. Verify resume claims during recruiter
          screening before making a decision.
        </p>
      </section>
    </div>
  );
}

function ResumeContent({ candidate }: { candidate: Candidate }) {
  const resume = candidate.resumes[0];
  if (resume?.contentType === 'application/pdf')
    return (
      <article className="original-resume-frame">
        <div className="resume-frame-toolbar">
          <span>
            <FileText size={15} />
            {resume.filename}
            <small>
              {resume.completenessStatus.replace(/_/g, ' ')} ·{' '}
              {resume.completenessScore}% extraction
              {resume.pageCount ? ` · ${resume.pageCount} pages` : ''}
            </small>
          </span>
          <a
            href={`/api/resumes?id=${encodeURIComponent(resume.id)}`}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink size={14} /> Open original
          </a>
        </div>
        <iframe
          title={`${candidate.name} original resume`}
          src={`/api/resumes?id=${encodeURIComponent(resume.id)}`}
        />
      </article>
    );
  return (
    <article className="resume-paper">
      <div className="resume-top">
        <h2>{candidate.name}</h2>
        <p>{candidate.title}</p>
        <span>
          {[candidate.email, candidate.phone, candidate.location]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </div>
      {resume && (
        <>
          <a
            className="resume-download"
            href={`/api/resumes?id=${encodeURIComponent(resume.id)}`}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink size={14} /> Open original {resume.filename}
          </a>
          <p className="recommendation-copy">
            Resume extraction: {resume.completenessStatus.replace(/_/g, ' ')} ·{' '}
            {resume.completenessScore}%
            {resume.parseError ? ` · ${resume.parseError}` : ''}
          </p>
        </>
      )}
      <section>
        <h3>Professional summary</h3>
        <p>{candidate.summary}</p>
      </section>
      <section>
        <h3>Core skills</h3>
        <p>
          {candidate.skills.join(' · ') || 'No structured skills extracted.'}
        </p>
      </section>
      <section>
        <h3>Resume evidence</h3>
        <ul>
          {candidate.evidence.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      {candidate.projects.length > 0 && (
        <section>
          <h3>Projects</h3>
          <ul>
            {candidate.projects.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h3>Education & credentials</h3>
        <p>
          {[...candidate.education, ...candidate.certifications].join(' · ') ||
            'Not listed in structured profile.'}
        </p>
      </section>
    </article>
  );
}

function ScoreBreakdown({ candidate }: { candidate: Candidate }) {
  const breakdown = candidate.scoreBreakdown ?? {};
  const rows =
    'professionalFunction' in breakdown
      ? ([
          ['Professional function', breakdown.professionalFunction ?? 0, 25],
          ['Role-level alignment', breakdown.roleAlignment ?? 0, 15],
          ['Critical requirements', breakdown.critical ?? 0, 20],
          ['Relevant responsibilities', breakdown.responsibilities ?? 0, 15],
          ['Relevant experience', breakdown.functionalExperience ?? 0, 10],
          ['Technical skills', breakdown.technical ?? 0, 7],
          ['Seniority', breakdown.seniority ?? 0, 3],
          ['Platform alignment', breakdown.platform ?? 0, 3],
          ['Industry / regulatory', breakdown.industryRegulatory ?? 0, 2],
        ] as const)
      : 'domain' in breakdown
      ? ([
          ['Professional domain', breakdown.domain ?? 0, 20],
          ['Role-level alignment', breakdown.roleAlignment ?? 0, 15],
          ['Critical requirements', breakdown.critical ?? 0, 20],
          ['Relevant responsibilities', breakdown.responsibilities ?? 0, 15],
          ['Seniority', breakdown.seniority ?? 0, 5],
          ['Architecture ownership', breakdown.architectureRole ?? 0, 10],
          ['Technical skills', breakdown.technical ?? 0, 10],
          ['Industry / regulatory', breakdown.industryRegulatory ?? 0, 5],
        ] as const)
      : ([
          ['Critical requirements', breakdown.mustHave ?? 0, 25],
          ['Architecture / experience', breakdown.experience ?? 0, 15],
          ['Relevant responsibilities', breakdown.projects ?? 0, 20],
          ['Technical / important', breakdown.preferred ?? 0, 15],
          ['Domain / evidence', breakdown.evidence ?? 0, 25],
        ] as const);
  return (
    <div className="analysis-section">
      <h3>Score breakdown</h3>
      {rows.map(([label, value, max]) => (
        <div className="score-row" key={label}>
          <span>{label}</span>
          <i>
            <b style={{ width: `${(value / max) * 100}%` }} />
          </i>
          <strong>
            {value}/{max}
          </strong>
        </div>
      ))}
      {candidate.requirementResults?.length ? (
        <div className="requirement-evidence">
          <h4>Requirement evidence</h4>
          {candidate.requirementResults.map((result) => (
            <div key={`${result.importance}-${result.requirement}`}>
              <span
                className={
                  result.status === 'strong_match'
                    ? 'evidence-found'
                    : 'evidence-missing'
                }
              >
                {result.status === 'strong_match' ? 'Matched' : 'Not found'}
              </span>
              <b>{result.requirement}</b>
              <small>
                {result.evidence ||
                  'No supporting statement was found in the stored resume.'}
              </small>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
function AnalysisList({
  title,
  tone,
  items,
}: {
  title: string;
  tone: 'match' | 'gap';
  items: string[];
}) {
  return (
    <div className="analysis-section">
      <h3>{title}</h3>
      <div className={`analysis-list ${tone}`}>
        {items.map((item) => (
          <span key={item}>
            {tone === 'match' ? (
              <Check size={13} />
            ) : (
              <AlertTriangle size={13} />
            )}
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

function JobForm({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (job: Job) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function submit(
    event: React.SyntheticEvent<HTMLFormElement, SubmitEvent>,
  ) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form);
    try {
      const response = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as {
        id: string;
        error?: string;
        analysis?: { must_have_skills?: string[]; preferred_skills?: string[] };
      };
      if (!response.ok) throw new Error(payload.error);
      const value = (name: string) => {
        const item = form.get(name);
        return typeof item === 'string' ? item : '';
      };
      onCreated({
        id: payload.id,
        title: value('title'),
        client: value('client'),
        location: value('location'),
        employmentType: value('employmentType'),
        minimumExperience: Number(value('minimumExperience')),
        jdText: value('jdText'),
        requiredSkills: payload.analysis?.must_have_skills ?? [],
        preferredSkills: payload.analysis?.preferred_skills ?? [],
        applicants: 0,
        strongMatches: 0,
        status: 'Open',
        updatedAt: Date.now(),
      });
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Unable to create job',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="modal-layer">
      <form className="job-form" onSubmit={submit}>
        <header>
          <div>
            <p className="eyebrow">AI-assisted setup</p>
            <h2>Create job</h2>
            <p>
              Paste the full JD. TalentRank will structure the requirements
              before saving.
            </p>
          </div>
          <button type="button" className="close-button" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <div className="form-grid">
          <label>
            Job title
            <input name="title" required placeholder="Salesforce QA Engineer" />
          </label>
          <label>
            Client
            <input name="client" placeholder="Northstar Digital" />
          </label>
          <label>
            Location
            <input name="location" placeholder="Remote, US" />
          </label>
          <label>
            Employment type
            <select name="employmentType">
              <option>Full-time</option>
              <option>Contract</option>
              <option>Part-time</option>
            </select>
          </label>
          <label>
            Minimum experience
            <input
              name="minimumExperience"
              type="number"
              min="0"
              defaultValue="5"
            />
          </label>
          <label className="full-field">
            Job description
            <textarea
              name="jdText"
              required
              minLength={40}
              placeholder="Paste the complete job description…"
            />
          </label>
          <label className="full-field">
            Recruiter notes
            <textarea
              name="notes"
              placeholder="Internal notes, target start date, client context…"
            />
          </label>
        </div>
        {error && <p className="form-error">{error}</p>}
        <footer>
          <button type="button" className="secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary-button" disabled={saving}>
            <Sparkles size={16} />
            {saving ? 'Analyzing JD…' : 'Analyze and create job'}
          </button>
        </footer>
      </form>
    </div>
  );
}
