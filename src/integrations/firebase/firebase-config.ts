/**
 * CRYPTIC v0.9.3 — Public Firebase Client Configuration Resolver
 *
 * Returns only public client SDK configuration fields from explicitly named
 * environment variables. Never returns Firebase Admin credentials, private keys,
 * or service-account JSON. Returns structured 503 when unconfigured.
 */

export interface FirebasePublicConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  messagingSenderId: string;
  storageBucket?: string;
}

export interface FirebaseConfigResolution {
  httpStatus: 200 | 503;
  status: 'configured' | 'unconfigured';
  ok: boolean;
  config: FirebasePublicConfig | null;
  missingFields: string[];
  missingEnvVars: string[];
  initialization: {
    configured: boolean;
    readyToInitializeClientSdk: boolean;
  };
  auth: {
    provider: 'firebase-auth-client';
    status: 'ready' | 'unconfigured';
    authenticated: false;
    note: string;
  };
  correlationId: string;
  timestamp: string;
}

const REQUIRED_MAPPINGS: Array<{
  field: keyof Omit<FirebasePublicConfig, 'storageBucket'>;
  envNames: string[];
}> = [
  { field: 'apiKey', envNames: ['FIREBASE_API_KEY', 'VITE_FIREBASE_API_KEY'] },
  { field: 'authDomain', envNames: ['FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_AUTH_DOMAIN'] },
  { field: 'projectId', envNames: ['FIREBASE_PROJECT_ID', 'VITE_FIREBASE_PROJECT_ID'] },
  { field: 'appId', envNames: ['FIREBASE_APP_ID', 'VITE_FIREBASE_APP_ID'] },
  { field: 'messagingSenderId', envNames: ['FIREBASE_MESSAGING_SENDER_ID', 'VITE_FIREBASE_MESSAGING_SENDER_ID'] },
];

export function resolvePublicFirebaseConfig(
  envOverride?: Record<string, string | undefined>,
  correlationId?: string
): FirebaseConfigResolution {
  const env = envOverride ?? process.env;
  const corId = correlationId || `cor_fb_${Date.now()}`;

  const resolved: Partial<FirebasePublicConfig> = {};
  const missingFields: string[] = [];
  const missingEnvVars: string[] = [];

  for (const mapping of REQUIRED_MAPPINGS) {
    let foundValue = '';
    for (const envKey of mapping.envNames) {
      const candidate = env[envKey]?.trim();
      if (candidate) {
        foundValue = candidate;
        break;
      }
    }
    if (foundValue) {
      resolved[mapping.field] = foundValue;
    } else {
      missingFields.push(mapping.field);
      missingEnvVars.push(mapping.envNames[0]);
    }
  }

  const bucket = (env.FIREBASE_STORAGE_BUCKET || env.VITE_FIREBASE_STORAGE_BUCKET || '').trim();
  if (bucket) {
    resolved.storageBucket = bucket;
  }

  if (missingFields.length > 0) {
    return {
      httpStatus: 503,
      status: 'unconfigured',
      ok: false,
      config: null,
      missingFields,
      missingEnvVars,
      initialization: {
        configured: false,
        readyToInitializeClientSdk: false,
      },
      auth: {
        provider: 'firebase-auth-client',
        status: 'unconfigured',
        authenticated: false,
        note: 'Firebase client configuration missing; initialization and user authentication are evaluated independently once config is supplied.',
      },
      correlationId: corId,
      timestamp: new Date().toISOString(),
    };
  }

  return {
    httpStatus: 200,
    status: 'configured',
    ok: true,
    config: resolved as FirebasePublicConfig,
    missingFields: [],
    missingEnvVars: [],
    initialization: {
      configured: true,
      readyToInitializeClientSdk: true,
    },
    auth: {
      provider: 'firebase-auth-client',
      status: 'ready',
      authenticated: false,
      note: 'Public client config validated; browser user authentication proceeds client-side after SDK initializeApp().',
    },
    correlationId: corId,
    timestamp: new Date().toISOString(),
  };
}
