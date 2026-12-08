// Google Drive via REST. Only files created by this extension are visible to it (drive.file scope).
import { GOOGLE_CLIENT_ID } from './config.ts';

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const FOLDER_NAME = 'Zemolu Backups';
const API = 'https://www.googleapis.com/drive/v3';
/** A hung request must not block the worker's queue (Dismiss, Disconnect, Keep, Delete behind it): uploads and downloads get longer. */
const TIMEOUT = 20_000;
const LONG_TIMEOUT = 60_000;
/** Our own error texts are `msg.*` keys of the page translations; the page shows them through tMsg. */
const TIMED_OUT = 'msg.driveTimeout';

/** `.catch` for a request or a body read: Chrome's own text for an aborted request is "The operation was aborted due to timeout", say it plainly. */
const plain = (e: Error): never => {
  throw e.name === 'TimeoutError' || e.name === 'AbortError' ? new Error(TIMED_OUT) : e;
};
const readJson = (res: Response) => res.json().catch(plain);

/** A sign-in problem. `expired` is a real refusal (the user has to sign in again); otherwise it is an ordinary failure such as being offline. */
export class AuthError extends Error {
  expired: boolean;
  constructor(message: string, expired = false) {
    super(message);
    this.expired = expired;
  }
}

/** Does this failure mean the user has to sign in again? */
export const needsSignIn = (e: unknown) => e instanceof AuthError && e.expired;

/** Key of the text shown for a silent sign-in refusal and for a repeated Drive 401: Google's raw code ("interaction_required") means nothing to the user. */
export const SIGN_IN_AGAIN = 'msg.driveSignInAgain';
export const REFUSALS = ['interaction_required', 'login_required', 'consent_required', 'account_selection_required', 'access_denied'];

type Token = { token: string; exp: number };
export type CloudFile = { id: string; name: string; size: number; createdTime: string; dials: number };

export const isConfigured = () => !!GOOGLE_CLIENT_ID;

async function getToken(interactive: boolean): Promise<string> {
  const { driveToken } = await chrome.storage.local.get<{ driveToken?: Token }>('driveToken');
  if (driveToken && driveToken.exp > Date.now() + 60_000) return driveToken.token;

  // With several Google accounts signed in, a silent request without a hint is refused: ask for the account that was connected.
  const { driveAccount } = interactive ? {} : await chrome.storage.local.get<{ driveAccount?: string }>('driveAccount');
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    response_type: 'token',
    redirect_uri: chrome.identity.getRedirectURL(),
    scope: SCOPE,
    ...(interactive ? { prompt: 'select_account' } : { prompt: 'none', ...(driveAccount && { login_hint: driveAccount }) }),
  }).toString();
  let res: string | undefined;
  try {
    res = await chrome.identity.launchWebAuthFlow({ url: url.href, interactive });
  } catch (e) {
    // Chrome throws this when the silent sign-in needs the user; any other message (page not loaded, offline) is not a refusal.
    const refused = /interaction required/i.test((e as Error).message);
    if (refused && !interactive) console.warn('Silent sign-in refused:', (e as Error).message);
    throw new AuthError(refused && !interactive ? SIGN_IN_AGAIN : (e as Error).message, refused);
  }
  if (!res) throw new AuthError('msg.signInCancelled');
  const p = new URLSearchParams(new URL(res).hash.slice(1));
  if (!p.get('access_token')) {
    const refused = REFUSALS.includes(p.get('error') ?? '');
    if (refused && !interactive) console.warn('Silent sign-in refused:', p.get('error'));
    throw new AuthError(refused && !interactive ? SIGN_IN_AGAIN : p.get('error') || 'msg.noAccessToken', refused);
  }
  const token: Token = { token: p.get('access_token')!, exp: Date.now() + Number(p.get('expires_in')) * 1000 };
  await chrome.storage.local.set({ driveToken: token });
  return token.token;
}

async function api(url: string, opts: RequestInit = {}, retry = true): Promise<Response> {
  const token = await getToken(false);
  const signal = AbortSignal.timeout(opts.body instanceof FormData || url.includes('alt=media') ? LONG_TIMEOUT : TIMEOUT);
  const res = await fetch(url, { ...opts, signal, headers: { ...opts.headers, Authorization: 'Bearer ' + token } }).catch(plain);
  if (res.status === 401 && retry) {
    await chrome.storage.local.remove('driveToken');
    return api(url, opts, false);
  }
  if (res.status === 401) {
    console.warn('Google Drive answered 401 twice');
    throw new AuthError(SIGN_IN_AGAIN, true);
  }
  if (!res.ok) throw new Error(`Google Drive ${res.status}: ${(await res.text().catch(plain)).slice(0, 200)}`);
  return res;
}

export async function connect() {
  await chrome.storage.local.remove('driveToken');
  const token = await getToken(true);
  await chrome.storage.local.remove('driveAccount');
  // The email only becomes the login_hint of later silent sign-ins: any failure here leaves them without one.
  try {
    const res = await fetch(`${API}/about?fields=user(emailAddress)`, { signal: AbortSignal.timeout(TIMEOUT), headers: { Authorization: 'Bearer ' + token } });
    if (!res.ok) console.warn('Account lookup failed:', res.status);
    const email = res.ok ? (await res.json()).user?.emailAddress : undefined;
    if (typeof email === 'string' && email) await chrome.storage.local.set({ driveAccount: email });
  } catch (e) {
    console.warn('Account lookup failed:', (e as Error).message);
  }
}

export async function disconnect() {
  const { driveToken } = await chrome.storage.local.get<{ driveToken?: Token }>('driveToken');
  await chrome.storage.local.remove(['driveToken', 'driveAccount', 'driveFolderId']);
  if (driveToken) fetch('https://oauth2.googleapis.com/revoke?token=' + driveToken.token, { method: 'POST' }).catch(() => {});
}

async function folderId(): Promise<string> {
  const { driveFolderId } = await chrome.storage.local.get<{ driveFolderId?: string }>('driveFolderId');
  if (driveFolderId) {
    const r = await api(`${API}/files/${driveFolderId}?fields=id,trashed`).catch((e) => {
      if (e instanceof AuthError) throw e;
      return null;
    });
    if (r && !(await readJson(r)).trashed) return driveFolderId;
  }
  const q = `name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const found = await readJson(await api(`${API}/files?q=${encodeURIComponent(q)}&fields=files(id)`));
  let id: string = found.files[0]?.id;
  if (!id) {
    const created = await api(`${API}/files?fields=id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }),
    });
    id = (await readJson(created)).id as string;
  }
  await chrome.storage.local.set({ driveFolderId: id });
  return id;
}

/** Newest first by createdTime. A missing or invalid createdTime sorts last. Defensive: Drive already orders by createdTime desc, but rotation and the Latest marker rely on position, so do not trust the response order. */
export const newestFirst = <F extends { createdTime: string }>(files: F[]): F[] =>
  [...files].sort((a, b) => (Date.parse(b.createdTime) || 0) - (Date.parse(a.createdTime) || 0));

/** Newest first: [{ id, name, size, createdTime, dials }] */
export async function list(): Promise<CloudFile[]> {
  const q = `'${await folderId()}' in parents and trashed=false`;
  const fields = 'files(id,name,size,createdTime,appProperties)';
  const res = await readJson(await api(`${API}/files?q=${encodeURIComponent(q)}&orderBy=createdTime desc&fields=${fields}`));
  // Drive returns size and appProperties as strings
  return newestFirst(res.files.map((f: { id: string; name: string; size: string; createdTime: string; appProperties?: { dials?: string } }) => ({ ...f, size: Number(f.size), dials: Number(f.appProperties?.dials ?? 0) })));
}

export async function upload(name: string, json: string, dials: number) {
  const meta = { name, parents: [await folderId()], mimeType: 'application/json', appProperties: { dials: String(dials) } };
  const body = new FormData();
  body.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
  body.append('file', new Blob([json], { type: 'application/json' }));
  return readJson(await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', body }));
}

export async function download(id: string): Promise<unknown> {
  return readJson(await api(`${API}/files/${id}?alt=media`));
}

export const remove = (id: string) => api(`${API}/files/${id}`, { method: 'DELETE' });
