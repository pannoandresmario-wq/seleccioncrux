import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  FileText,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { evaluateCandidateFit } from './aiApi';
import { AdminUsersModal } from './components/AdminUsersModal';
import { AgendaView } from './components/AgendaView';
import { CandidateDrawer } from './components/CandidateDrawer';
import { CandidateFormModal } from './components/CandidateFormModal';
import { CandidatesPoolView } from './components/CandidatesPoolView';
import { ConfirmModal } from './components/ConfirmModal';
import { DashboardView } from './components/DashboardView';
import { LegalDocType, LegalPage } from './components/LegalPage';
import { PipelineView } from './components/PipelineView';
import { ReferencesDirectoryView } from './components/ReferencesDirectoryView';
import { SettingsView } from './components/SettingsView';
import { SignedOutLanding } from './components/SignedOutLanding';
import { TemplatesView } from './components/TemplatesView';
import { VacanciesView } from './components/VacanciesView';
import { WhatsAppReadyModal } from './components/WhatsAppReadyModal';
import {
  buildDefaultCompanySettings,
  createGeneralDefaultTemplates,
  deleteDemoDataForOwner,
  isDemoAccount,
  seedDemoDataForOwner,
} from './defaults';
import {
  clearAccessToken,
  connectWorkspaceScopes,
  db,
  formatAuthError,
  getAccessToken,
  googleSignIn,
  handleFirestoreError,
  initAuth,
  logout,
  OperationType,
  testConnection,
} from './firebase';
import {
  buildWaMeUrl,
  Candidate,
  CandidateFeedback,
  CandidateReference,
  CandidateStatus,
  CommunicationLog,
  CompanySettings,
  composeFullPhone,
  DEMO_USER_EMAIL,
  emailToUserRoleId,
  formatDateAR,
  getRolePermissions,
  makeId,
  MANAGED_USER_ROLES,
  ManagedUser,
  ManagedUserRole,
  ManagedUserStatus,
  MessageTemplate,
  normalizeCompanyKey,
  normalizeEmail,
  normalizeVacancyStatus,
  PublicApplication,
  RecommendationType,
  ReferenceCompany,
  ReferenceContact,
  TemplateChannelDefault,
  TemplateScope,
  Vacancy,
  VacancyStage,
  VacancyStakeholder,
  VacancyStatus,
  WhatsAppMode,
} from './types';
import {
  createCalendarEvent,
  getWhatsAppStatus,
  isValidEmail,
  sendGmailMessage,
  sendWhatsAppCloud,
  WorkspaceAuthError,
} from './workspaceApi';

type AppRoute =
  | 'vacantes'
  | 'pipeline_detail'
  | 'candidatos'
  | 'referencias'
  | 'plantillas'
  | 'agenda'
  | 'dashboard'
  | 'configuracion';

interface ToastState {
  message: string;
  tone: 'success' | 'info' | 'error';
}

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [route, setRoute] = useState<AppRoute>('vacantes');
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(() => {
    const p = window.location.pathname.toLowerCase();
    if (p === '/privacidad') return 'privacidad';
    if (p === '/condiciones') return 'condiciones';
    return null;
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedVacancyId, setSelectedVacancyId] = useState<string>('');
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [candidateModalOpen, setCandidateModalOpen] = useState(false);

  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [companySettings, setCompanySettings] = useState<CompanySettings | null>(null);
  const [referenceCompanies, setReferenceCompanies] = useState<ReferenceCompany[]>([]);
  const [pendingApplications, setPendingApplications] = useState<PublicApplication[]>([]);
  const [drawerComms, setDrawerComms] = useState<CommunicationLog[]>([]);
  const [drawerFeedback, setDrawerFeedback] = useState<CandidateFeedback[]>([]);

  const [whatsappCloudConfigured, setWhatsappCloudConfigured] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);

  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [accessSuspended, setAccessSuspended] = useState(false);
  const [currentRole, setCurrentRole] = useState<ManagedUserRole>('reclutador');

  const [waModal, setWaModal] = useState<{
    open: boolean;
    candidateName: string;
    phone: string;
    message: string;
    waUrl: string;
    note?: string;
  }>({ open: false, candidateName: '', phone: '', message: '', waUrl: '' });

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'info') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  }, []);

  // Auth lifecycle
  useEffect(() => {
    void testConnection();
    void getWhatsAppStatus().then((st) => setWhatsappCloudConfigured(st.configured));

    const unsub = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setAuthReady(true);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setAuthReady(true);
      }
    );
    return () => unsub();
  }, []);

  // Keep /privacidad and /condiciones synced with browser Back/Forward
  useEffect(() => {
    const onPopState = () => {
      const p = window.location.pathname.toLowerCase();
      if (p === '/privacidad') setLegalDoc('privacidad');
      else if (p === '/condiciones') setLegalDoc('condiciones');
      else setLegalDoc(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openLegalPage = useCallback((docType: LegalDocType) => {
    setLegalDoc(docType);
    window.history.pushState({}, '', `/${docType}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const closeLegalPage = useCallback(() => {
    setLegalDoc(null);
    window.history.pushState({}, '', '/');
  }, []);

  const userEmail = useMemo(() => normalizeEmail(user?.email || ''), [user?.email]);
  const demoUserFlag = useMemo(() => isDemoAccount(userEmail), [userEmail]);
  const effectiveRole: ManagedUserRole = demoUserFlag ? 'admin' : currentRole;
  const perms = useMemo(() => getRolePermissions(effectiveRole), [effectiveRole]);
  const roleBadgeMeta = useMemo(
    () => MANAGED_USER_ROLES.find((r) => r.id === effectiveRole) || MANAGED_USER_ROLES[1],
    [effectiveRole]
  );
  const hasDemoData = useMemo(
    () =>
      vacancies.some((v) => v.isDemo) ||
      candidates.some((c) => c.isDemo) ||
      referenceCompanies.some((r) => r.isDemo),
    [vacancies, candidates, referenceCompanies]
  );

  // Ensure user doc + default company settings exist on login
  useEffect(() => {
    if (!user || !userEmail) return;
    const ensureBootstrap = async () => {
      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid: user.uid,
            email: userEmail,
            displayName: user.displayName || userEmail.split('@')[0],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        const setRef = doc(db, 'companySettings', user.uid);
        const setSnap = await getDoc(setRef);
        if (!setSnap.exists()) {
          await setDoc(setRef, {
            ...buildDefaultCompanySettings(user.uid, userEmail, user.displayName || 'Reclutamiento'),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.error('Bootstrap error:', err);
      }
    };
    void ensureBootstrap();
  }, [user, userEmail]);

  // Firestore real-time listeners (bounded with limit)
  useEffect(() => {
    if (!user || !userEmail) {
      setVacancies([]);
      setCandidates([]);
      setTemplates([]);
      setCompanySettings(null);
      setReferenceCompanies([]);
      setPendingApplications([]);
      return;
    }

    const unsubVac = onSnapshot(
      query(collection(db, 'vacancies'), where('memberEmails', 'array-contains', userEmail), limit(100)),
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Vacancy, 'id'>) }));
        rows.sort((a, b) => a.title.localeCompare(b.title, 'es'));
        setVacancies(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'vacancies')
    );

    const unsubCand = onSnapshot(
      query(collection(db, 'candidates'), where('memberEmails', 'array-contains', userEmail), limit(250)),
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Candidate, 'id'>) }));
        setCandidates(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'candidates')
    );

    const unsubTpl = onSnapshot(
      query(collection(db, 'templates'), where('memberEmails', 'array-contains', userEmail), limit(120)),
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MessageTemplate, 'id'>) }));
        rows.sort((a, b) => a.name.localeCompare(b.name, 'es'));
        setTemplates(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'templates')
    );

    const unsubSet = onSnapshot(
      doc(db, 'companySettings', user.uid),
      (snap) => {
        if (snap.exists()) {
          setCompanySettings(snap.data() as CompanySettings);
        }
      },
      (err) => console.error('companySettings listener error', err)
    );

    const unsubRefs = onSnapshot(
      query(collection(db, 'referenceCompanies'), where('memberEmails', 'array-contains', userEmail), limit(150)),
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReferenceCompany, 'id'>) }));
        rows.sort((a, b) => a.name.localeCompare(b.name, 'es'));
        setReferenceCompanies(rows);
      },
      (err) => console.error('referenceCompanies listener error', err)
    );

    const unsubApps = onSnapshot(
      query(collection(db, 'publicApplications'), where('targetOwnerId', '==', user.uid), limit(100)),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PublicApplication, 'id'>) }))
          .filter((a) => a.status === 'pendiente');
        setPendingApplications(rows);
      },
      (err) => console.error('publicApplications listener error', err)
    );

    return () => {
      unsubVac();
      unsubCand();
      unsubTpl();
      unsubSet();
      unsubRefs();
      unsubApps();
    };
  }, [user, userEmail]);

  // Self role & suspension lookup (deterministic doc ID with legacy fallback)
  useEffect(() => {
    if (!user || !userEmail) {
      setAccessSuspended(false);
      setCurrentRole('reclutador');
      return;
    }
    if (demoUserFlag) {
      setAccessSuspended(false);
      setCurrentRole('admin');
      return;
    }
    const roleDocRef = doc(db, 'managedUsers', emailToUserRoleId(userEmail));
    const unsubSelf = onSnapshot(
      roleDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Omit<ManagedUser, 'id'>;
          setAccessSuspended(data.status === 'suspendido');
          setCurrentRole(data.role || 'reclutador');
        } else {
          // Legacy fallback query for pre-migration random-ID user docs
          void getDocs(
            query(collection(db, 'managedUsers'), where('email', '==', userEmail), limit(1))
          )
            .then((qSnap) => {
              const docData = qSnap.docs[0]?.data() as Omit<ManagedUser, 'id'> | undefined;
              setAccessSuspended(docData?.status === 'suspendido');
              setCurrentRole(docData?.role || 'reclutador');
            })
            .catch(() => {
              setAccessSuspended(false);
              setCurrentRole('reclutador');
            });
        }
      },
      () => {
        setAccessSuspended(false);
        setCurrentRole('reclutador');
      }
    );
    return () => unsubSelf();
  }, [user, userEmail, demoUserFlag]);

  // Admin directory listener (primary admin + active secondary admins)
  useEffect(() => {
    if (!user || !userEmail || !perms.canManageUsers || accessSuspended) {
      setManagedUsers([]);
      return;
    }
    const unsubManaged = onSnapshot(
      query(collection(db, 'managedUsers'), limit(100)),
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ManagedUser, 'id'>) }));
        rows.sort((a, b) => a.displayName.localeCompare(b.displayName, 'es'));
        setManagedUsers(rows);

        // Silently migrate any legacy random-ID user docs to deterministic emailToUserRoleId IDs
        const existingIds = new Set(rows.map((u) => u.id));
        const legacyDocs = rows.filter(
          (u) =>
            normalizeEmail(u.email) !== DEMO_USER_EMAIL &&
            u.id !== emailToUserRoleId(u.email)
        );
        if (legacyDocs.length > 0) {
          const batch = writeBatch(db);
          const migratedTargets = new Set<string>();
          legacyDocs.forEach((u) => {
            const targetId = emailToUserRoleId(u.email);
            if (!existingIds.has(targetId) && !migratedTargets.has(targetId)) {
              batch.set(doc(db, 'managedUsers', targetId), {
                displayName: u.displayName,
                email: normalizeEmail(u.email),
                role: u.role,
                status: u.status,
                notes: u.notes || '',
                createdByEmail: u.createdByEmail || userEmail,
                createdAt: u.createdAt || serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              migratedTargets.add(targetId);
            }
            batch.delete(doc(db, 'managedUsers', u.id));
          });
          void batch.commit().catch((e) => console.error('managedUsers migration error:', e));
        }
      },
      (err) => console.error('managedUsers listener error', err)
    );
    return () => unsubManaged();
  }, [user, userEmail, perms.canManageUsers, accessSuspended]);

  // Subcollection listeners for open Candidate Drawer
  useEffect(() => {
    if (!selectedCandidateId || !user) {
      setDrawerComms([]);
      setDrawerFeedback([]);
      return;
    }

    const unsubComms = onSnapshot(
      query(
        collection(db, 'candidates', selectedCandidateId, 'communications'),
        orderBy('createdAt', 'desc'),
        limit(40)
      ),
      (snap) => {
        setDrawerComms(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunicationLog, 'id'>) })));
      },
      () => setDrawerComms([])
    );

    const unsubFb = onSnapshot(
      query(
        collection(db, 'candidates', selectedCandidateId, 'feedback'),
        orderBy('createdAt', 'desc'),
        limit(30)
      ),
      (snap) => {
        setDrawerFeedback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CandidateFeedback, 'id'>) })));
      },
      () => setDrawerFeedback([])
    );

    return () => {
      unsubComms();
      unsubFb();
    };
  }, [selectedCandidateId, user]);

  const activeVacancy = useMemo(
    () => vacancies.find((v) => v.id === selectedVacancyId) || null,
    [vacancies, selectedVacancyId]
  );
  const selectedCandidate = useMemo(
    () => candidates.find((c) => c.id === selectedCandidateId) || null,
    [candidates, selectedCandidateId]
  );
  const drawerVacancy = useMemo(
    () => (selectedCandidate ? vacancies.find((v) => v.id === selectedCandidate.vacancyId) || null : null),
    [selectedCandidate, vacancies]
  );

  // Handlers
  const handleSignIn = async (openAdminAfter = false) => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const res = await googleSignIn();
      const signedEmail = normalizeEmail(res.user.email || '');
      setUser(res.user);
      setAccessToken(res.accessToken || null);
      setRoute('vacantes');
      if (openAdminAfter) {
        if (isDemoAccount(signedEmail)) {
          setCurrentRole('admin');
          setAdminModalOpen(true);
        } else {
          try {
            const roleSnap = await getDoc(doc(db, 'managedUsers', emailToUserRoleId(signedEmail)));
            let roleData = roleSnap.exists() ? (roleSnap.data() as Omit<ManagedUser, 'id'>) : null;
            if (!roleData) {
              const fallbackSnap = await getDocs(
                query(collection(db, 'managedUsers'), where('email', '==', signedEmail), limit(1))
              );
              roleData = (fallbackSnap.docs[0]?.data() as Omit<ManagedUser, 'id'>) || null;
            }
            if (roleData && roleData.role === 'admin' && roleData.status === 'activo') {
              setCurrentRole('admin');
              setAdminModalOpen(true);
            } else {
              showToast('Esta cuenta no tiene permisos de administrador.', 'error');
            }
          } catch {
            showToast('Esta cuenta no tiene permisos de administrador.', 'error');
          }
        }
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleOpenAdminPanel = async () => {
    if (!user || !perms.canManageUsers) {
      showToast('Esta cuenta no tiene permisos de administrador.', 'error');
      return;
    }
    setAdminModalOpen(true);
    // Ensure primary admin record exists at deterministic role ID
    if (demoUserFlag) {
      const primaryId = emailToUserRoleId(userEmail);
      const hasPrimary = managedUsers.some((u) => u.id === primaryId);
      if (!hasPrimary) {
        try {
          await setDoc(doc(db, 'managedUsers', primaryId), {
            displayName: user.displayName || 'Administrador principal',
            email: userEmail,
            role: 'admin',
            status: 'activo',
            notes: 'Cuenta administradora principal',
            createdByEmail: userEmail,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.error('Could not initialize primary admin record:', err);
        }
      }
    }
  };

  const handleSaveManagedUser = async (data: {
    id?: string;
    displayName: string;
    email: string;
    role: ManagedUserRole;
    status: ManagedUserStatus;
    notes: string;
  }) => {
    if (!user || !perms.canManageUsers) {
      throw new Error('Solo el administrador puede gestionar usuarios.');
    }
    const cleanEmail = normalizeEmail(data.email);
    const deterministicId = emailToUserRoleId(cleanEmail);
    const isEditingPrimary =
      data.id && managedUsers.find((u) => u.id === data.id)?.email === DEMO_USER_EMAIL;

    if (isEditingPrimary && (cleanEmail !== DEMO_USER_EMAIL || data.role !== 'admin' || data.status !== 'activo')) {
      throw new Error('La cuenta administradora principal no puede suspenderse ni cambiar de rol o correo.');
    }

    try {
      if (data.id) {
        if (data.id === deterministicId) {
          await updateDoc(doc(db, 'managedUsers', data.id), {
            displayName: data.displayName,
            email: cleanEmail,
            role: data.role,
            status: data.status,
            notes: data.notes,
            updatedAt: serverTimestamp(),
          });
        } else {
          // Email changed: migrate atomically to the new deterministic doc ID so Firestore RBAC rules match
          const prevSnap = await getDoc(doc(db, 'managedUsers', data.id));
          const prevData = prevSnap.exists() ? (prevSnap.data() as Omit<ManagedUser, 'id'>) : null;
          const batch = writeBatch(db);
          batch.set(doc(db, 'managedUsers', deterministicId), {
            displayName: data.displayName,
            email: cleanEmail,
            role: data.role,
            status: data.status,
            notes: data.notes,
            createdByEmail: prevData?.createdByEmail || userEmail,
            createdAt: prevData?.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.delete(doc(db, 'managedUsers', data.id));
          await batch.commit();
        }
        showToast('Usuario actualizado.', 'success');
      } else {
        await setDoc(doc(db, 'managedUsers', deterministicId), {
          displayName: data.displayName,
          email: cleanEmail,
          role: data.role,
          status: data.status,
          notes: data.notes,
          createdByEmail: userEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('Usuario agregado correctamente.', 'success');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'managedUsers');
    }
  };

  const handleDeleteManagedUser = (target: ManagedUser) => {
    if (!perms.canManageUsers) return;
    if (normalizeEmail(target.email) === DEMO_USER_EMAIL) {
      showToast('No se puede eliminar la cuenta administradora principal.', 'error');
      return;
    }
    setConfirmState({
      title: 'Eliminar usuario',
      description: `¿Confirmas eliminar a "${target.displayName}" (${target.email}) del listado de usuarios autorizados?`,
      confirmLabel: 'Eliminar usuario',
      danger: true,
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'managedUsers', target.id));
          showToast('Usuario eliminado.', 'info');
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `managedUsers/${target.id}`);
        }
      },
    });
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setSelectedCandidateId(null);
    setSelectedVacancyId('');
    setAdminModalOpen(false);
    setAccessSuspended(false);
    setCurrentRole('reclutador');
    setManagedUsers([]);
    setRoute('vacantes');
  };

  const handleWorkspaceAuthError = (err: unknown) => {
    if (err instanceof WorkspaceAuthError) {
      clearAccessToken();
      setAccessToken(null);
      showToast('Reconecta Gmail y Calendar desde el botón del encabezado.', 'error');
      return true;
    }
    return false;
  };

  const handleConnectWorkspace = async () => {
    try {
      const token = await connectWorkspaceScopes({ prompt: 'select_account' });
      setAccessToken(token);
      showToast('Gmail y Google Calendar conectados correctamente.', 'success');
    } catch (err) {
      showToast(formatAuthError(err), 'error');
    }
  };

  const getValidToken = async (): Promise<string | null> => {
    const t = getAccessToken();
    if (t) {
      if (accessToken !== t) setAccessToken(t);
      return t;
    }
    if (accessToken) setAccessToken(null);
    try {
      const fresh = await connectWorkspaceScopes({ prompt: '' });
      setAccessToken(fresh);
      return fresh;
    } catch (err) {
      showToast(formatAuthError(err), 'error');
      return null;
    }
  };

  // Save/sync Vacancy + publicVacancies projection
  const handleSaveVacancy = async (data: {
    id?: string;
    title: string;
    department: string;
    location: string;
    locations: string[];
    description: string;
    requirements: string;
    status: VacancyStatus;
    whatsappMode: WhatsAppMode;
    stakeholders: VacancyStakeholder[];
    stages: VacancyStage[];
  }): Promise<string> => {
    if (!user) throw new Error('Sesión expirada.');
    const vid = data.id || makeId('vac');
    const memberEmails = Array.from(
      new Set([
        userEmail,
        ...data.stakeholders.map((s) => normalizeEmail(s.email)).filter(isValidEmail),
      ])
    );
    const normStatus = normalizeVacancyStatus(data.status);

    try {
      const vacRef = doc(db, 'vacancies', vid);
      const existing = data.id ? await getDoc(vacRef) : null;
      if (existing && existing.exists()) {
        await updateDoc(vacRef, {
          title: data.title,
          department: data.department,
          location: data.location,
          locations: data.locations,
          description: data.description,
          requirements: data.requirements,
          status: normStatus,
          whatsappMode: data.whatsappMode,
          memberEmails,
          stakeholders: data.stakeholders,
          stages: data.stages,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(vacRef, {
          ownerId: user.uid,
          ownerEmail: userEmail,
          title: data.title,
          department: data.department,
          location: data.location,
          locations: data.locations,
          description: data.description,
          requirements: data.requirements,
          status: normStatus,
          whatsappMode: data.whatsappMode,
          memberEmails,
          stakeholders: data.stakeholders,
          stages: data.stages,
          isDemo: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // Mirror non-PII public projection
      await setDoc(doc(db, 'publicVacancies', vid), {
        ownerId: user.uid,
        title: data.title,
        department: data.department,
        location: data.location,
        description: data.description,
        requirements: data.requirements,
        status: normStatus,
        updatedAt: serverTimestamp(),
      });

      showToast(data.id ? 'Vacante actualizada.' : 'Vacante creada y publicada según estado.', 'success');
      return vid;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `vacancies/${vid}`);
    }
  };

  const handleDeleteVacancy = (vacancyId: string) => {
    const target = vacancies.find((v) => v.id === vacancyId);
    if (!target) return;
    setConfirmState({
      title: 'Eliminar vacante',
      description: `¿Seguro que deseas eliminar "${target.title}"? También se quitará de la portada pública.`,
      confirmLabel: 'Eliminar',
      danger: true,
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'vacancies', vacancyId));
          await deleteDoc(doc(db, 'publicVacancies', vacancyId)).catch(() => undefined);
          if (selectedVacancyId === vacancyId) {
            setSelectedVacancyId('');
            setRoute('vacantes');
          }
          showToast('Vacante eliminada.', 'info');
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `vacancies/${vacancyId}`);
        }
      },
    });
  };

  // Company Settings
  const handleSaveCompanySettings = async (next: Omit<CompanySettings, 'updatedAt'>) => {
    if (!user) return;
    await setDoc(doc(db, 'companySettings', user.uid), {
      ...next,
      ownerId: user.uid,
      updatedAt: serverTimestamp(),
    });
    showToast('Configuración de empresa guardada.', 'success');
  };

  // Candidates CRUD
  const handleCreateCandidate = async (data: {
    vacancyId: string;
    firstName: string;
    lastName: string;
    fullName: string;
    cuil: string;
    email: string;
    phoneCountry: string;
    phoneArea: string;
    phoneNumber: string;
    phone: string;
    cvUrl: string;
    cvFileName: string;
    cvFileType: string;
    cvFileData: string;
    cvNotes: string;
    notes: string;
    stageId: string;
  }) => {
    if (!user) return;
    const vac = vacancies.find((v) => v.id === data.vacancyId);
    if (!vac) throw new Error('Vacante no encontrada.');
    const stage = vac.stages.find((s) => s.id === data.stageId) || vac.stages[0];
    const cid = makeId('cand');
    const nowIso = new Date().toISOString();

    await setDoc(doc(db, 'candidates', cid), {
      vacancyId: vac.id,
      vacancyTitle: vac.title,
      ownerId: user.uid,
      memberEmails: vac.memberEmails,
      firstName: data.firstName,
      lastName: data.lastName,
      fullName: data.fullName,
      cuil: data.cuil,
      email: data.email,
      phoneCountry: data.phoneCountry,
      phoneArea: data.phoneArea,
      phoneNumber: data.phoneNumber,
      phone: data.phone,
      cvUrl: data.cvUrl,
      cvFileName: data.cvFileName,
      cvFileType: data.cvFileType,
      cvFileData: data.cvFileData,
      cvNotes: data.cvNotes,
      notes: data.notes,
      stageId: stage.id,
      stageName: stage.name,
      status: 'nuevo',
      stageHistory: [{ stageId: stage.id, stageName: stage.name, status: 'nuevo', at: nowIso }],
      lastMovementAt: serverTimestamp(),
      ratingAvg: 0,
      ratingCount: 0,
      references: [],
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    showToast(`Perfil de ${data.fullName} creado.`, 'success');
  };

  const handleDuplicateCandidateToVacancy = async (candidate: Candidate, targetVacancyId: string) => {
    const vac = vacancies.find((v) => v.id === targetVacancyId);
    if (!vac || !user) return;
    await handleCreateCandidate({
      vacancyId: vac.id,
      firstName: candidate.firstName || candidate.fullName.split(' ')[0] || '',
      lastName: candidate.lastName || candidate.fullName.split(' ').slice(1).join(' ') || '',
      fullName: candidate.fullName,
      cuil: candidate.cuil || '',
      email: candidate.email || '',
      phoneCountry: candidate.phoneCountry || '+54',
      phoneArea: candidate.phoneArea || '11',
      phoneNumber: candidate.phoneNumber || '',
      phone: candidate.phone || '',
      cvUrl: candidate.cvUrl || '',
      cvFileName: candidate.cvFileName || '',
      cvFileType: candidate.cvFileType || '',
      cvFileData: candidate.cvFileData || '',
      cvNotes: candidate.cvNotes || '',
      notes: candidate.notes || '',
      stageId: vac.stages[0]?.id || '',
    });
  };

  const handleImportPublicApplication = async (app: PublicApplication) => {
    if (!user) return;
    const vac = vacancies.find((v) => v.id === app.vacancyId);
    if (!vac) return;
    const fullPhone = composeFullPhone({
      phoneCountry: app.phoneCountry,
      phoneArea: app.phoneArea,
      phoneNumber: app.phoneNumber,
    });
    await handleCreateCandidate({
      vacancyId: vac.id,
      firstName: app.firstName,
      lastName: app.lastName,
      fullName: `${app.firstName} ${app.lastName}`.trim(),
      cuil: app.cuil || '',
      email: app.email,
      phoneCountry: app.phoneCountry || '+54',
      phoneArea: app.phoneArea || '',
      phoneNumber: app.phoneNumber || '',
      phone: fullPhone,
      cvUrl: app.cvUrl || '',
      cvFileName: app.cvFileName || '',
      cvFileType: app.cvFileType || '',
      cvFileData: app.cvFileData || '',
      cvNotes: app.cvNotes || '',
      notes: 'Postulación ingresada desde la portada pública.',
      stageId: vac.stages[0]?.id || '',
    });
    await updateDoc(doc(db, 'publicApplications', app.id), { status: 'incorporado' });
  };

  const handleDiscardPublicApplication = async (appId: string) => {
    await updateDoc(doc(db, 'publicApplications', appId), { status: 'descartado' });
    showToast('Postulación descartada.', 'info');
  };

  // AI Fit Evaluation (1-10)
  const handleEvaluateFit = async (cand: Candidate) => {
    const vac = vacancies.find((v) => v.id === cand.vacancyId);
    if (!vac) return;
    const res = await evaluateCandidateFit({
      vacancyTitle: vac.title,
      requirements: vac.requirements || vac.description || '',
      candidateName: cand.fullName,
      cvText: cand.cvNotes || '',
      notes: cand.notes || '',
      cvFileBase64: cand.cvFileData || undefined,
      cvFileMimeType: cand.cvFileType || undefined,
    });
    if (!res.ok) {
      showToast(res.error || 'No se pudo calcular el Fit con IA.', 'error');
      return;
    }
    await updateDoc(doc(db, 'candidates', cand.id), {
      fitScore: res.fitScore,
      fitSummary: res.summary || '',
      fitStrengths: res.strengths || [],
      fitGaps: res.gaps || [],
      strengthsSummary: cand.strengthsSummary || (res.strengths || []).join(', '),
      updatedAt: serverTimestamp(),
    });
    showToast(`Fit IA actualizado: ${res.fitScore}/10 para ${cand.fullName}.`, 'success');
  };

  // Reference Companies Directory CRUD & Merge
  const handleSaveReferenceCompany = async (params: {
    id?: string;
    name: string;
    contacts: ReferenceContact[];
    aliases?: string[];
  }) => {
    if (!user) return;
    const cid = params.id || makeId('refco');
    const normKey = normalizeCompanyKey(params.name);
    if (params.id) {
      await updateDoc(doc(db, 'referenceCompanies', params.id), {
        name: params.name,
        normalizedKey: normKey,
        aliases: params.aliases || [],
        contacts: params.contacts,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'referenceCompanies', cid), {
        ownerId: user.uid,
        memberEmails: [userEmail],
        name: params.name,
        normalizedKey: normKey,
        aliases: params.aliases || [],
        contacts: params.contacts,
        isDemo: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    showToast('Empresa de referencia guardada.', 'success');
  };

  const handleDeleteReferenceCompany = (companyId: string) => {
    const co = referenceCompanies.find((c) => c.id === companyId);
    if (!co) return;
    setConfirmState({
      title: 'Eliminar empresa',
      description: `¿Eliminar "${co.name}" del directorio de referencias?`,
      confirmLabel: 'Eliminar',
      danger: true,
      onConfirm: async () => {
        await deleteDoc(doc(db, 'referenceCompanies', companyId));
        showToast('Empresa eliminada del directorio.', 'info');
      },
    });
  };

  const handleMergeCompanies = async (targetId: string, sourceId: string) => {
    const target = referenceCompanies.find((c) => c.id === targetId);
    const source = referenceCompanies.find((c) => c.id === sourceId);
    if (!target || !source || target.id === source.id) return;

    const mergedContactsMap = new Map<string, ReferenceContact>();
    [...target.contacts, ...source.contacts].forEach((cnt) => {
      const k = `${(cnt.email || '').toLowerCase()}|${(cnt.phone || '').replace(/\D/g, '')}|${cnt.name.toLowerCase()}`;
      if (!mergedContactsMap.has(k)) mergedContactsMap.set(k, cnt);
    });
    const mergedAliases = Array.from(
      new Set([...(target.aliases || []), source.name, ...(source.aliases || [])])
    );

    const batch = writeBatch(db);
    batch.update(doc(db, 'referenceCompanies', target.id), {
      contacts: Array.from(mergedContactsMap.values()),
      aliases: mergedAliases,
      updatedAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'referenceCompanies', source.id));

    // Also rewrite candidate reference companyName entries matching source name
    const sourceNorm = normalizeCompanyKey(source.name);
    candidates.forEach((cand) => {
      if (!cand.references || cand.references.length === 0) return;
      let changed = false;
      const updatedRefs = cand.references.map((r) => {
        if (normalizeCompanyKey(r.companyName) === sourceNorm) {
          changed = true;
          return { ...r, companyName: target.name };
        }
        return r;
      });
      if (changed) {
        batch.update(doc(db, 'candidates', cand.id), {
          references: updatedRefs,
          updatedAt: serverTimestamp(),
        });
      }
    });

    await batch.commit();
    showToast(`Se unificó "${source.name}" dentro de "${target.name}".`, 'success');
  };

  const handleSaveCandidateReferences = async (
    nextRefs: CandidateReference[],
    syncCompanies: Array<{ companyName: string; contacts: ReferenceContact[] }>
  ) => {
    if (!selectedCandidate || !user) return;
    await updateDoc(doc(db, 'candidates', selectedCandidate.id), {
      references: nextRefs,
      updatedAt: serverTimestamp(),
    });

    // Sync companies into global referenceCompanies directory
    for (const sc of syncCompanies) {
      const key = normalizeCompanyKey(sc.companyName);
      if (!key) continue;
      const existing = referenceCompanies.find(
        (c) =>
          c.normalizedKey === key ||
          (c.aliases || []).some((a) => normalizeCompanyKey(a) === key)
      );
      if (existing) {
        const map = new Map<string, ReferenceContact>();
        [...existing.contacts, ...sc.contacts].forEach((cnt) => {
          const ck = `${(cnt.email || '').toLowerCase()}|${(cnt.phone || '').replace(/\D/g, '')}|${cnt.name.toLowerCase()}`;
          if (!map.has(ck)) map.set(ck, cnt);
        });
        await updateDoc(doc(db, 'referenceCompanies', existing.id), {
          contacts: Array.from(map.values()),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'referenceCompanies', makeId('refco')), {
          ownerId: user.uid,
          memberEmails: [userEmail],
          name: sc.companyName,
          normalizedKey: key,
          aliases: [],
          contacts: sc.contacts,
          isDemo: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  };

  // Send Messages (WhatsApp dual + Gmail candidate + Gmail team briefing)
  const handleSendMessage = async (params: {
    templateName: string;
    subject: string;
    body: string;
    teamBriefing: string;
    sendWhatsApp: boolean;
    sendGmailCandidate: boolean;
    notifyTeam: boolean;
    customRecipientEmails?: string[];
    customWhatsAppPhone?: string;
    recipientLabel?: string;
  }) => {
    if (!selectedCandidate || !drawerVacancy || !user) return;
    const cand = selectedCandidate;
    const vac = drawerVacancy;

    const targetEmails = params.customRecipientEmails
      ? params.customRecipientEmails
      : cand.email
        ? [cand.email]
        : [];
    const targetPhone = params.customWhatsAppPhone || cand.phone || '';

    const runSend = async () => {
      const needsGmail = (params.sendGmailCandidate && targetEmails.length > 0) || params.notifyTeam;
      const token = needsGmail ? await getValidToken() : null;
      let waSent = false;
      let waUrlFallback = '';

      if (params.sendWhatsApp) {
        if (vac.whatsappMode === 'cloud_api' && whatsappCloudConfigured && targetPhone) {
          const res = await sendWhatsAppCloud({ to: targetPhone, body: params.body });
          if (res.ok) {
            waSent = true;
            await addDoc(collection(db, 'candidates', cand.id, 'communications'), {
              ownerId: user.uid,
              vacancyId: vac.id,
              stageId: cand.stageId,
              stageName: cand.stageName,
              channel: 'whatsapp_api',
              recipients: [targetPhone],
              body: params.body,
              deliveryStatus: 'enviado',
              authorEmail: userEmail,
              createdAt: serverTimestamp(),
            });
          } else {
            waUrlFallback = buildWaMeUrl(targetPhone, params.body);
          }
        } else {
          waUrlFallback = buildWaMeUrl(targetPhone, params.body);
          await addDoc(collection(db, 'candidates', cand.id, 'communications'), {
            ownerId: user.uid,
            vacancyId: vac.id,
            stageId: cand.stageId,
            stageName: cand.stageName,
            channel: 'whatsapp_link',
            recipients: [targetPhone || 'manual'],
            body: params.body,
            deliveryStatus: 'enlace_abierto',
            authorEmail: userEmail,
            createdAt: serverTimestamp(),
          });
        }
      }

      if (params.sendGmailCandidate && targetEmails.length > 0 && token) {
        try {
          await sendGmailMessage({
            accessToken: token,
            to: targetEmails,
            subject: params.subject,
            body: params.body,
          });
          await addDoc(collection(db, 'candidates', cand.id, 'communications'), {
            ownerId: user.uid,
            vacancyId: vac.id,
            stageId: cand.stageId,
            stageName: cand.stageName,
            channel: 'gmail_candidate',
            recipients: targetEmails,
            subject: params.subject,
            body: params.body,
            deliveryStatus: 'enviado',
            authorEmail: userEmail,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleWorkspaceAuthError(err);
        }
      }

      if (params.notifyTeam && token) {
        const teamEmails = Array.from(
          new Set(
            vac.stakeholders
              .filter((s) => s.notifyAll || s.stageIds.includes(cand.stageId))
              .map((s) => normalizeEmail(s.email))
              .filter(isValidEmail)
          )
        );
        if (teamEmails.length > 0) {
          try {
            await sendGmailMessage({
              accessToken: token,
              to: teamEmails,
              subject: `[SeleccionCrux] ${cand.fullName} — ${params.templateName}`,
              body: params.teamBriefing,
            });
            await addDoc(collection(db, 'candidates', cand.id, 'communications'), {
              ownerId: user.uid,
              vacancyId: vac.id,
              stageId: cand.stageId,
              stageName: cand.stageName,
              channel: 'gmail_team',
              recipients: teamEmails,
              subject: `[SeleccionCrux] ${cand.fullName} — ${params.templateName}`,
              body: params.teamBriefing,
              deliveryStatus: 'enviado',
              authorEmail: userEmail,
              createdAt: serverTimestamp(),
            });
          } catch (err) {
            handleWorkspaceAuthError(err);
          }
        }
      }

      // Move candidate to contactado automatically when contacting for pipeline stages
      if (!params.customRecipientEmails && cand.status === 'nuevo') {
        const history = [
          ...(cand.stageHistory || []),
          { stageId: cand.stageId, stageName: cand.stageName, status: 'contactado' as const, at: new Date().toISOString() },
        ];
        await updateDoc(doc(db, 'candidates', cand.id), {
          status: 'contactado',
          stageHistory: history,
          lastMovementAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (waUrlFallback) {
        setWaModal({
          open: true,
          candidateName: params.recipientLabel ? `${cand.fullName} (${params.recipientLabel})` : cand.fullName,
          phone: targetPhone,
          message: params.body,
          waUrl: waUrlFallback,
          note: params.sendGmailCandidate ? 'El correo fue enviado (si Gmail estaba conectado). Abrí WhatsApp para completar el envío.' : undefined,
        });
      } else if (waSent) {
        showToast('Mensaje enviado por WhatsApp Cloud API y registrado.', 'success');
      } else {
        showToast('Comunicación registrada correctamente.', 'success');
      }
    };

    setConfirmState({
      title: `Enviar: ${params.templateName}`,
      description: `Se enviará la comunicación para ${cand.fullName}${params.recipientLabel ? ` (${params.recipientLabel})` : ''}.`,
      confirmLabel: 'Enviar ahora',
      onConfirm: runSend,
    });
  };

  // Schedule Interview -> Google Calendar + status 'agendado'
  const handleScheduleInterview = async (params: {
    date: string;
    time: string;
    durationMin: number;
    location: string;
    responsible: string;
    extraNotes: string;
    notifyWhatsApp: boolean;
  }) => {
    if (!selectedCandidate || !drawerVacancy || !user) return;
    const cand = selectedCandidate;
    const vac = drawerVacancy;
    const dateAr = formatDateAR(params.date);

    setConfirmState({
      title: 'Agendar en Google Calendar',
      description: `¿Agendar ${cand.stageName} de ${cand.fullName} el ${dateAr} a las ${params.time} hs y enviar invitación a todos los involucrados?`,
      confirmLabel: 'Agendar ahora',
      onConfirm: async () => {
        const token = await getValidToken();
        const attendees = Array.from(
          new Set(
            [
              cand.email || '',
              ...vac.stakeholders
                .filter((s) => s.notifyAll || s.stageIds.includes(cand.stageId))
                .map((s) => s.email),
            ]
              .map(normalizeEmail)
              .filter(isValidEmail)
          )
        );

        let calendarEventId = '';
        let calendarEventLink = '';
        if (token) {
          try {
            const ev = await createCalendarEvent({
              accessToken: token,
              summary: `${cand.stageName}: ${cand.fullName} — ${vac.title}`,
              description: `Coordinado desde SeleccionCrux\nFecha: ${dateAr}\nHora: ${params.time} hs\nResponsable: ${params.responsible}\n${params.extraNotes}`,
              location: params.location,
              startDate: params.date,
              startTime: params.time,
              durationMin: params.durationMin,
              attendees,
            });
            calendarEventId = ev.id;
            calendarEventLink = ev.htmlLink;
          } catch (err) {
            handleWorkspaceAuthError(err);
          }
        }

        const history = [
          ...(cand.stageHistory || []),
          { stageId: cand.stageId, stageName: cand.stageName, status: 'agendado' as const, at: new Date().toISOString() },
        ];
        await updateDoc(doc(db, 'candidates', cand.id), {
          status: 'agendado',
          scheduledDate: params.date,
          scheduledTime: params.time,
          scheduledDurationMin: params.durationMin,
          scheduledLocation: params.location,
          scheduledResponsible: params.responsible,
          calendarEventId,
          calendarEventLink,
          stageHistory: history,
          lastMovementAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await addDoc(collection(db, 'candidates', cand.id, 'communications'), {
          ownerId: user.uid,
          vacancyId: vac.id,
          stageId: cand.stageId,
          stageName: cand.stageName,
          channel: 'calendar',
          recipients: attendees,
          subject: `${cand.stageName} agendada (${dateAr} ${params.time} hs)`,
          body: `Lugar: ${params.location} · Responsable: ${params.responsible}`,
          deliveryStatus: 'agendado',
          authorEmail: userEmail,
          createdAt: serverTimestamp(),
        });

        if (params.notifyWhatsApp && cand.phone) {
          const msg = `Hola ${cand.fullName}, te confirmamos tu ${cand.stageName} para la vacante ${vac.title}.\n\nFecha: ${dateAr}\nHorario: ${params.time} hs\nLugar: ${params.location}\nResponsable: ${params.responsible}\n${params.extraNotes}\n\n¡Te esperamos!`;
          setWaModal({
            open: true,
            candidateName: cand.fullName,
            phone: cand.phone,
            message: msg,
            waUrl: buildWaMeUrl(cand.phone, msg),
            note: calendarEventLink ? 'Evento creado en Google Calendar.' : undefined,
          });
        } else {
          showToast(`Cita agendada para el ${dateAr} a las ${params.time} hs.`, 'success');
        }
      },
    });
  };

  const handleSaveTemplate = async (data: {
    id?: string;
    scope: TemplateScope;
    vacancyId: string;
    baseTemplateId: string;
    name: string;
    stageKey: string;
    channelDefault: TemplateChannelDefault;
    subject: string;
    body: string;
    teamBriefingBody: string;
    formFields: string[];
  }) => {
    if (!user) return;
    if (data.id) {
      await updateDoc(doc(db, 'templates', data.id), {
        scope: data.scope,
        vacancyId: data.vacancyId,
        baseTemplateId: data.baseTemplateId,
        name: data.name,
        stageKey: data.stageKey,
        channelDefault: data.channelDefault,
        subject: data.subject,
        body: data.body,
        teamBriefingBody: data.teamBriefingBody,
        formFields: data.formFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'templates', makeId('tpl')), {
        ownerId: user.uid,
        memberEmails: [userEmail],
        scope: data.scope,
        vacancyId: data.vacancyId,
        baseTemplateId: data.baseTemplateId,
        name: data.name,
        stageKey: data.stageKey,
        channelDefault: data.channelDefault,
        subject: data.subject,
        body: data.body,
        teamBriefingBody: data.teamBriefingBody,
        formFields: data.formFields,
        isDemo: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    showToast('Plantilla guardada.', 'success');
  };

  // Demo handlers strictly restricted to pannoandresmario@gmail.com
  const handleResetDemoData = async () => {
    if (!user || !demoUserFlag) return;
    setDemoBusy(true);
    try {
      await seedDemoDataForOwner({
        ownerId: user.uid,
        ownerEmail: userEmail,
        displayName: user.displayName || 'Andrés Panno',
        resetExisting: true,
      });
      showToast('Datos demo cargados correctamente (teléfono +54 11 70633710).', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar datos demo.', 'error');
    } finally {
      setDemoBusy(false);
    }
  };

  const handleDeleteDemoData = async () => {
    if (!user || !demoUserFlag) return;
    setConfirmState({
      title: 'Eliminar datos demo',
      description: 'Se borrarán únicamente las vacantes, candidatos, referencias y plantillas marcadas como Demo.',
      confirmLabel: 'Eliminar datos demo',
      danger: true,
      onConfirm: async () => {
        setDemoBusy(true);
        try {
          await deleteDemoDataForOwner(user.uid, userEmail);
          showToast('Datos demo eliminados.', 'info');
        } finally {
          setDemoBusy(false);
        }
      },
    });
  };

  if (legalDoc) {
    return (
      <LegalPage
        docType={legalDoc}
        onBack={closeLegalPage}
        onSwitchDoc={openLegalPage}
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">
        Cargando SeleccionCrux...
      </div>
    );
  }

  if (!user) {
    return (
      <SignedOutLanding
        onSignIn={() => void handleSignIn(false)}
        onAdminSignIn={() => void handleSignIn(true)}
        onOpenLegal={openLegalPage}
        signingIn={signingIn}
        authError={authError}
      />
    );
  }

  if (accessSuspended) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F7FA] p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 shadow-lg p-8 text-center space-y-4">
          <h1 className="font-display text-xl font-bold text-[#0F172A]">Acceso suspendido</h1>
          <p className="text-sm text-[#475569]">
            Tu cuenta se encuentra temporalmente suspendida. Comunicate con el administrador para restablecer tu ingreso.
          </p>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="h-10 px-5 rounded-lg bg-[#0F4C5C] text-white text-sm font-semibold hover:bg-[#0B3A47] cursor-pointer"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  // Sidebar items — NO "Pipeline" item (clicking a vacancy opens its pipeline directly!)
  const navItems: Array<{ id: AppRoute; label: string; icon: typeof Briefcase; badge?: number }> = [
    { id: 'vacantes', label: 'Vacantes', icon: Briefcase, badge: pendingApplications.length || undefined },
    { id: 'candidatos', label: 'Candidatos', icon: Users },
    { id: 'referencias', label: 'Referencias', icon: Building2 },
    { id: 'plantillas', label: 'Plantillas', icon: FileText },
    { id: 'agenda', label: 'Agenda', icon: Calendar },
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { id: 'configuracion', label: 'Configuración', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0F172A] flex flex-col">
      {/* Global Header — NO "+ Candidato" button */}
      <header className="h-15 bg-white border-b border-[#E2E8F0] sticky top-0 z-30 flex items-center justify-between px-4 lg:px-6 shadow-2xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-1.5 rounded-lg text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
            aria-label="Menú"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => setRoute('vacantes')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#0F4C5C] to-[#0891B2] text-white flex items-center justify-center font-display font-bold text-xs shadow-xs">
              SC
            </div>
            <span className="font-display font-bold text-base tracking-tight text-[#0F172A]">
              SeleccionCrux
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {perms.canEditWorkspaces && !accessToken && (
            <button
              type="button"
              onClick={() => void handleConnectWorkspace()}
              className="h-8 px-3 rounded-lg bg-cyan-50 border border-cyan-300 text-[#0F4C5C] text-xs font-semibold hover:bg-cyan-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Autorizar envío de correos y agenda en Google Calendar"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Conectar Gmail y Calendar</span>
              <span className="md:hidden">Conectar</span>
            </button>
          )}
          <div className="hidden sm:flex items-center gap-2 text-xs text-[#475569]">
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${roleBadgeMeta.badgeClass}`}>
              {roleBadgeMeta.label}
            </span>
            <span className="font-medium truncate max-w-[180px]">{user.email}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="h-8 px-3 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#334155] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Salir
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        {/* Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-15 left-0 z-40 w-60 shadow-xl' : 'hidden'
          } lg:flex lg:static lg:w-56 bg-white border-r border-[#E2E8F0] flex-col p-3 gap-1 shrink-0`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = route === item.id || (item.id === 'vacantes' && route === 'pipeline_detail');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setRoute(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-[#0F4C5C] to-[#0891B2] text-white shadow-xs'
                    : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.badge ? (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      isActive ? 'bg-white text-[#0F4C5C]' : 'bg-indigo-600 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}

          {perms.canManageUsers && (
            <div className="mt-auto pt-3 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void handleOpenAdminPanel();
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  Gestión de usuarios
                </span>
                {managedUsers.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-600 text-white tabular-nums">
                    {managedUsers.length}
                  </span>
                )}
              </button>
            </div>
          )}
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0 max-w-7xl w-full mx-auto">
          {toast && (
            <div
              className={`mb-4 px-4 py-2.5 rounded-xl text-xs font-semibold border shadow-xs ${
                toast.tone === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : toast.tone === 'error'
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-cyan-50 text-cyan-900 border-cyan-200'
              }`}
            >
              {toast.message}
            </div>
          )}

          {route === 'vacantes' && (
            <VacanciesView
              vacancies={vacancies}
              candidates={candidates}
              companySettings={companySettings}
              userEmail={userEmail}
              userName={user.displayName || 'Reclutamiento'}
              isDemoUser={demoUserFlag}
              hasDemoData={hasDemoData}
              canEdit={perms.canEditWorkspaces}
              onOpenPipeline={(vid) => {
                setSelectedVacancyId(vid);
                setRoute('pipeline_detail');
              }}
              onSaveVacancy={handleSaveVacancy}
              onDeleteVacancy={handleDeleteVacancy}
              onDuplicateCandidateToVacancy={handleDuplicateCandidateToVacancy}
              onResetDemoData={handleResetDemoData}
              onDeleteDemoData={handleDeleteDemoData}
              demoBusy={demoBusy}
            />
          )}

          {route === 'pipeline_detail' && activeVacancy && (
            <PipelineView
              vacancy={activeVacancy}
              candidates={candidates}
              pendingApplications={pendingApplications}
              canEdit={perms.canEditWorkspaces}
              onBackToVacancies={() => setRoute('vacantes')}
              onAddCandidate={() => setCandidateModalOpen(true)}
              onSelectCandidate={(c) => setSelectedCandidateId(c.id)}
              onImportApplication={handleImportPublicApplication}
              onDiscardApplication={handleDiscardPublicApplication}
              onEvaluateFitForCandidate={handleEvaluateFit}
            />
          )}

          {route === 'candidatos' && (
            <CandidatesPoolView
              candidates={candidates}
              vacancies={vacancies}
              canEdit={perms.canEditWorkspaces}
              onSelectCandidate={(c) => setSelectedCandidateId(c.id)}
              onDuplicateCandidateToVacancy={handleDuplicateCandidateToVacancy}
            />
          )}

          {route === 'referencias' && (
            <ReferencesDirectoryView
              companies={referenceCompanies}
              canEdit={perms.canEditWorkspaces}
              onSaveCompany={handleSaveReferenceCompany}
              onDeleteCompany={handleDeleteReferenceCompany}
              onMergeCompanies={handleMergeCompanies}
            />
          )}

          {route === 'plantillas' && (
            <TemplatesView
              templates={templates}
              vacancies={vacancies}
              canEdit={perms.canEditWorkspaces}
              onSaveTemplate={handleSaveTemplate}
              onDeleteTemplate={async (id) => {
                await deleteDoc(doc(db, 'templates', id));
                showToast('Plantilla eliminada.', 'info');
              }}
              onLoadDefaultTemplates={async () => {
                await createGeneralDefaultTemplates(user.uid, userEmail);
                showToast('Plantillas base cargadas.', 'success');
              }}
            />
          )}

          {route === 'agenda' && (
            <AgendaView
              vacancies={vacancies}
              candidates={candidates}
              canEdit={perms.canEditWorkspaces}
              onOpenCandidate={(c) => setSelectedCandidateId(c.id)}
              onSendWhatsAppReminder={async (c, v) => {
                const msg = `Hola ${c.fullName}, te recordamos tu ${c.stageName} para ${v.title} el ${formatDateAR(c.scheduledDate)} a las ${c.scheduledTime || ''} hs en ${c.scheduledLocation || v.location || 'a confirmar'}.`;
                setWaModal({
                  open: true,
                  candidateName: c.fullName,
                  phone: c.phone || '',
                  message: msg,
                  waUrl: buildWaMeUrl(c.phone, msg),
                });
              }}
            />
          )}

          {route === 'dashboard' && (
            <DashboardView
              vacancies={vacancies}
              candidates={candidates}
              onOpenCandidate={(c) => setSelectedCandidateId(c.id)}
            />
          )}

          {route === 'configuracion' && (
            <SettingsView
              settings={companySettings}
              canEdit={perms.canEditWorkspaces}
              onSaveSettings={handleSaveCompanySettings}
            />
          )}
        </main>
      </div>

      {/* Discreet App Footer */}
      <footer className="py-3.5 px-6 border-t border-[#E2E8F0] bg-white text-[11px] text-[#94A3B8] flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span>SeleccionCrux</span>
          <span aria-hidden="true">·</span>
          <a
            href="/privacidad"
            onClick={(e) => {
              e.preventDefault();
              openLegalPage('privacidad');
            }}
            className="hover:text-[#0F4C5C] transition-colors cursor-pointer"
          >
            Privacidad
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="/condiciones"
            onClick={(e) => {
              e.preventDefault();
              openLegalPage('condiciones');
            }}
            className="hover:text-[#0F4C5C] transition-colors cursor-pointer"
          >
            Condiciones de uso
          </a>
        </div>
        {perms.canManageUsers && (
          <button
            type="button"
            onClick={() => void handleOpenAdminPanel()}
            className="text-[11px] text-[#94A3B8] hover:text-[#0F4C5C] transition-colors cursor-pointer"
          >
            Acceso administrador
          </button>
        )}
      </footer>

      {/* Candidate Create Modal (triggered only from inside a vacancy pipeline) */}
      <CandidateFormModal
        open={candidateModalOpen}
        vacancies={vacancies}
        defaultVacancyId={selectedVacancyId || vacancies[0]?.id}
        onClose={() => setCandidateModalOpen(false)}
        onSubmit={handleCreateCandidate}
      />

      {/* Candidate Perfil Drawer */}
      <CandidateDrawer
        candidate={selectedCandidate}
        vacancy={drawerVacancy}
        templates={templates}
        companySettings={companySettings}
        referenceCompanies={referenceCompanies}
        communications={drawerComms}
        feedbackList={drawerFeedback}
        whatsappCloudConfigured={whatsappCloudConfigured}
        canEdit={perms.canEditWorkspaces}
        canSubmitFeedback={perms.canSubmitFeedback}
        onClose={() => setSelectedCandidateId(null)}
        onMoveStageOrStatus={async (stageId, stageName, status) => {
          if (!selectedCandidate || !perms.canEditWorkspaces) return;
          const history = [
            ...(selectedCandidate.stageHistory || []),
            { stageId, stageName, status, at: new Date().toISOString() },
          ];
          await updateDoc(doc(db, 'candidates', selectedCandidate.id), {
            stageId,
            stageName,
            status,
            hiredAtIso: status === 'contratado' ? new Date().toISOString() : selectedCandidate.hiredAtIso || '',
            stageHistory: history,
            lastMovementAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Estado actualizado.', 'success');
        }}
        onSendMessage={handleSendMessage}
        onScheduleInterview={handleScheduleInterview}
        onAddFeedback={async (params) => {
          if (!selectedCandidate || !drawerVacancy || !user || !perms.canSubmitFeedback) return;
          await addDoc(collection(db, 'candidates', selectedCandidate.id, 'feedback'), {
            ownerId: user.uid,
            vacancyId: drawerVacancy.id,
            stageId: selectedCandidate.stageId,
            stageName: selectedCandidate.stageName,
            interviewerName: params.interviewerName,
            interviewerEmail: userEmail,
            rating: params.rating,
            strengths: params.strengths,
            notes: params.notes,
            recommendation: params.recommendation,
            rejectionCategory: params.rejectionCategory,
            rejectionReason: params.rejectionReason,
            createdAt: serverTimestamp(),
          });
          const nextCount = (selectedCandidate.ratingCount || 0) + 1;
          const nextAvg = ((selectedCandidate.ratingAvg || 0) * (selectedCandidate.ratingCount || 0) + params.rating) / nextCount;
          const updates: Record<string, unknown> = {
            ratingCount: nextCount,
            ratingAvg: nextAvg,
            strengthsSummary: params.strengths || selectedCandidate.strengthsSummary || '',
            updatedAt: serverTimestamp(),
          };
          if (perms.canEditWorkspaces && params.updateCandidateStatus) {
            const nextStatus: CandidateStatus =
              params.recommendation === 'rechazar' ? 'rechazado' : 'en_evaluacion';
            updates.status = nextStatus;
            updates.lastMovementAt = serverTimestamp();
            if (nextStatus === 'rechazado') {
              updates.lastRejectionCategory = params.rejectionCategory;
              updates.lastRejectionReason = params.rejectionReason;
            }
          }
          await updateDoc(doc(db, 'candidates', selectedCandidate.id), updates);
          showToast('Feedback guardado.', 'success');
        }}
        onUpdateProfile={async (params) => {
          if (!selectedCandidate) return;
          await updateDoc(doc(db, 'candidates', selectedCandidate.id), {
            ...params,
            updatedAt: serverTimestamp(),
          });
          showToast('Perfil actualizado.', 'success');
        }}
        onSaveReferences={handleSaveCandidateReferences}
        onEvaluateFit={() => (selectedCandidate ? handleEvaluateFit(selectedCandidate) : Promise.resolve())}
        onSendRawWhatsApp={(phone, body) => {
          setWaModal({
            open: true,
            candidateName: selectedCandidate?.fullName || 'Candidato',
            phone,
            message: body,
            waUrl: buildWaMeUrl(phone, body),
          });
        }}
        onDeleteCandidate={() => {
          if (!selectedCandidate) return;
          const cid = selectedCandidate.id;
          const cname = selectedCandidate.fullName;
          setConfirmState({
            title: 'Eliminar candidato',
            description: `¿Confirmas eliminar el Perfil de "${cname}"?`,
            confirmLabel: 'Eliminar',
            danger: true,
            onConfirm: async () => {
              await deleteDoc(doc(db, 'candidates', cid));
              setSelectedCandidateId(null);
              showToast('Perfil eliminado.', 'info');
            },
          });
        }}
      />

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel}
        danger={confirmState?.danger}
        busy={confirmBusy}
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmBusy(true);
          try {
            await confirmState.onConfirm();
          } finally {
            setConfirmBusy(false);
            setConfirmState(null);
          }
        }}
      />

      <WhatsAppReadyModal
        open={waModal.open}
        candidateName={waModal.candidateName}
        phone={waModal.phone}
        message={waModal.message}
        waUrl={waModal.waUrl}
        note={waModal.note}
        onClose={() => setWaModal((p) => ({ ...p, open: false }))}
      />

      <AdminUsersModal
        open={adminModalOpen && perms.canManageUsers}
        users={managedUsers}
        primaryAdminEmail={DEMO_USER_EMAIL}
        onClose={() => setAdminModalOpen(false)}
        onSaveUser={handleSaveManagedUser}
        onDeleteUser={handleDeleteManagedUser}
      />
    </div>
  );
}
