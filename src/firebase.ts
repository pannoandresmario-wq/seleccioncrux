import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/gmail.send',
];

// Public Web OAuth Client ID from the user's own Google Cloud project (seleccioncrux)
// used strictly client-side via Google Identity Services (no client secret, no redirect URI).
const DEFAULT_WORKSPACE_CLIENT_ID =
  '266532912891-q6fedn0efho6lfeum4rm1o0pfe1pkdjv.apps.googleusercontent.com';

export const GOOGLE_WORKSPACE_CLIENT_ID =
  (import.meta.env.VITE_GOOGLE_WORKSPACE_CLIENT_ID as string | undefined)?.trim() ||
  DEFAULT_WORKSPACE_CLIENT_ID;

// Basic sign-in provider (no sensitive Workspace scopes required just to enter SeleccionCrux)
const basicProvider = new GoogleAuthProvider();
basicProvider.setCustomParameters({ prompt: 'select_account' });

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
  error_description?: string;
  scope?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: {
    prompt?: '' | 'none' | 'consent' | 'select_account';
    hint?: string;
  }) => void;
}

interface GisOAuth2Namespace {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GisTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GisTokenClient;
  revoke?: (token: string, done?: () => void) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GisOAuth2Namespace;
      };
    };
  }
}

let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedTokenExpiresAt = 0;

function loadGisOAuth2(): Promise<GisOAuth2Namespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Identity Services solo está disponible en el navegador.'));
  }
  const existing = window.google?.accounts?.oauth2;
  if (existing) {
    return Promise.resolve(existing);
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      window.clearInterval(pollId);
      fn();
    };

    const checkReady = () => {
      const oauth2 = window.google?.accounts?.oauth2;
      if (oauth2) {
        finish(() => resolve(oauth2));
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.addEventListener('load', checkReady);
      script.addEventListener('error', () => {
        finish(() =>
          reject(
            new Error(
              'No se pudo cargar Google Identity Services. Revisá si un bloqueador impide accounts.google.com.'
            )
          )
        );
      });
      document.head.appendChild(script);
    } else {
      existingScript.addEventListener('load', checkReady);
      existingScript.addEventListener('error', () => {
        finish(() =>
          reject(
            new Error(
              'No se pudo cargar Google Identity Services. Revisá si un bloqueador impide accounts.google.com.'
            )
          )
        );
      });
    }

    const pollId = window.setInterval(checkReady, 120);
    const timeoutId = window.setTimeout(() => {
      finish(() =>
        reject(
          new Error(
            'La conexión con Google tardó demasiado en cargar. Recargá la página e intentá de nuevo.'
          )
        )
      );
    }, 10000);
  });
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firestore connection offline. Please check your Firebase configuration.');
    }
  }
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (!isSigningIn) {
        onAuthSuccess?.(user, getAccessToken() || '');
      }
    } else {
      clearAccessToken();
      onAuthFailure?.();
    }
  });
};

export function formatAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const combined = `${code} ${raw}`.toLowerCase();

  if (combined.includes('popup-closed-by-user') || combined.includes('popup_closed')) {
    return 'Se cerró la ventana de inicio de sesión antes de terminar.';
  }
  if (combined.includes('popup-blocked') || combined.includes('popup_failed_to_open')) {
    return 'El navegador bloqueó la ventana de Google. Permití las ventanas emergentes e intentá de nuevo.';
  }
  if (combined.includes('cancelled-popup-request')) {
    return 'Se canceló la solicitud anterior. Volvé a hacer clic en Iniciar sesión.';
  }
  if (combined.includes('unauthorized-domain')) {
    return 'Este dominio aún no está autorizado en Firebase Authentication.';
  }
  if (combined.includes('origin_mismatch') || combined.includes('invalid_origin')) {
    return 'Agregá la URL actual en "Orígenes de JavaScript autorizados" de tu cliente OAuth en Google Cloud (proyecto seleccioncrux).';
  }
  if (combined.includes('invalid_client')) {
    return 'El ID de cliente OAuth no es válido o está deshabilitado en Google Cloud.';
  }
  if (combined.includes('access_denied') || combined.includes('org_internal')) {
    return 'Google bloqueó el acceso para esta cuenta. Agregá ese correo en Usuarios de prueba dentro de Google Cloud OAuth (proyecto seleccioncrux) o publicá la app.';
  }
  if (combined.includes('network-request-failed')) {
    return 'Error de conexión al intentar validar con Google. Revisá tu internet.';
  }
  return raw || 'No se pudo iniciar sesión con Google.';
}

/** Standard Firebase Google sign-in without sensitive Workspace scopes */
export const googleSignIn = async (): Promise<{ user: User; accessToken: string }> => {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, basicProvider);
    clearAccessToken();
    return { user: result.user, accessToken: '' };
  } finally {
    isSigningIn = false;
  }
};

/** Request Google Calendar & Gmail permissions on demand via GIS (user's seleccioncrux OAuth client, in-memory token only) */
export const connectWorkspaceScopes = async (options?: {
  prompt?: '' | 'select_account' | 'consent';
}): Promise<string> => {
  const oauth2 = await loadGisOAuth2();

  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const finishResolve = (token: string) => {
      if (settled) return;
      settled = true;
      resolve(token);
    };
    const finishReject = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    try {
      const client = oauth2.initTokenClient({
        client_id: GOOGLE_WORKSPACE_CLIENT_ID,
        scope: WORKSPACE_SCOPES.join(' '),
        callback: (response) => {
          if (response.error) {
            finishReject(
              new Error(
                response.error_description || response.error || 'access_denied'
              )
            );
            return;
          }
          if (!response.access_token) {
            finishReject(new Error('No se otorgó permiso para Google Calendar y Gmail.'));
            return;
          }
          const expiresInSec = Number(response.expires_in || 3599);
          cachedAccessToken = response.access_token;
          cachedTokenExpiresAt = Date.now() + Math.max(60, expiresInSec - 60) * 1000;
          finishResolve(response.access_token);
        },
        error_callback: (err) => {
          finishReject(new Error(err?.type || err?.message || 'popup_closed'));
        },
      });

      client.requestAccessToken({
        prompt: options?.prompt ?? '',
        hint: auth.currentUser?.email || undefined,
      });
    } catch (err) {
      finishReject(err instanceof Error ? err : new Error(String(err)));
    }
  });
};

export const getAccessToken = (): string | null => {
  if (!cachedAccessToken) return null;
  if (cachedTokenExpiresAt > 0 && Date.now() >= cachedTokenExpiresAt) {
    clearAccessToken();
    return null;
  }
  return cachedAccessToken;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
  cachedTokenExpiresAt = 0;
};

export const logout = async () => {
  clearAccessToken();
  await auth.signOut();
};
