import { useQuery } from '@tanstack/react-query';
import { loadPage, SessionExpiredError, siteFetch } from '@/app/data';
import {
  type LiveComponent,
  type LiveDialog,
  type PersonalFileGroup,
  parseFiles,
} from '@/lib/parse/files';

export const FILES_QUERY_KEY = ['page', '/profil/fichiers'] as const;

export function useFiles() {
  return useQuery({
    queryKey: FILES_QUERY_KEY,
    queryFn: async () => parseFiles(await loadPage('/profil/fichiers')),
  });
}

function payloadMessages(payload: unknown, messages: string[] = []): string[] {
  if (typeof payload === 'string') messages.push(payload);
  else if (Array.isArray(payload)) payload.forEach((entry) => payloadMessages(entry, messages));
  else if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (typeof record.message === 'string') messages.push(record.message);
    if (typeof record.error === 'string') messages.push(record.error);
    for (const [key, value] of Object.entries(record)) {
      if (key !== 'message' && key !== 'error') payloadMessages(value, messages);
    }
  }
  return messages;
}

function sessionExpired(response: Response): boolean {
  if (!new URL(response.url).pathname.startsWith('/connexion')) return false;
  location.assign(`/connexion?referer=${encodeURIComponent(location.pathname)}`);
  return true;
}

async function readMutation(response: Response, fallback: string): Promise<string> {
  if (sessionExpired(response)) throw new SessionExpiredError();

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('json')) {
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new Error(`César a répondu ${response.status} sans confirmation exploitable.`);
    }
    const messages = [...new Set(payloadMessages(payload))];
    if (!response.ok) throw new Error(messages.join('\n') || `César a refusé la modification (${response.status}).`);
    return messages[0] ?? fallback;
  }

  const html = await response.text();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const errors = [...doc.querySelectorAll('.invalid-feedback, .form-error-message, .alert-danger, .swal2-validation-message')]
    .map((element) => element.textContent?.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (!response.ok || errors.length > 0) {
    throw new Error([...new Set(errors)].join('\n') || `César a refusé la modification (${response.status}).`);
  }
  return fallback;
}

export async function uploadPersonalFile(group: PersonalFileGroup, file: File): Promise<string> {
  if (!group.upload.typologyReference) throw new Error('Type de fichier inconnu : dépôt impossible.');

  const body = new FormData();
  body.append('file', file, file.name);
  body.append('fileTypologyReference', group.upload.typologyReference);
  if (group.file?.id) body.append('fileToReplace', group.file.id);
  if (group.upload.fileUser) body.append('fileUser', group.upload.fileUser);
  if (group.upload.fileOwner) body.append('fileOwner', group.upload.fileOwner);

  const response = await siteFetch(group.upload.action, {
    method: 'POST',
    credentials: 'same-origin',
    body,
  });
  return readMutation(response, group.file ? 'Fichier remplacé.' : 'Fichier déposé.');
}

export async function deletePersonalFile(group: PersonalFileGroup): Promise<string> {
  if (!group.file?.id || !group.deleteToken) throw new Error('Suppression impossible : contrat de fichier incomplet.');
  const body = new FormData();
  body.append('_token', group.deleteToken);

  const response = await siteFetch(`/fichiers/${encodeURIComponent(group.file.id)}/supprimer`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'application/json', 'X-PepalJS-Header': 'POST' },
    body,
  });
  return readMutation(response, 'Fichier supprimé.');
}

export type LiveActionResult =
  | { kind: 'dialog'; dialog: LiveDialog; component?: LiveComponent }
  | { kind: 'redirect'; url: string }
  | { kind: 'download-url'; url: string; filename?: string }
  | { kind: 'download'; blob: Blob; filename: string };

/** Extrait le composant re-rendu (props et checksum à jour) de la réponse HTML de Live Component. */
function liveComponentFromDom(doc: Document, fallback: LiveComponent): LiveComponent | undefined {
  const root = doc.querySelector('[data-controller~="live"][data-live-props-value]');
  if (!root) return undefined;
  try {
    const props = JSON.parse(root.getAttribute('data-live-props-value') ?? '{}') as Record<string, unknown>;
    const button = root.querySelector('button[data-live-action-param], button[data-action-name]');
    return {
      name: root.getAttribute('data-live-name-value') ?? fallback.name,
      url: root.getAttribute('data-live-url-value') ?? fallback.url,
      props,
      action: button?.getAttribute('data-live-action-param') ?? button?.getAttribute('data-action-name') ?? fallback.action,
      buttonLabel: button?.textContent?.trim() || fallback.buttonLabel,
    };
  } catch {
    return undefined;
  }
}

/**
 * Appelle une action Symfony UX LiveComponent selon le protocole du bundle public :
 * POST `<url>/<action>` avec un FormData `data = { props, updated, args }`.
 */
export async function runCertificateAction(
  component: LiveComponent,
  action = component.action,
): Promise<LiveActionResult> {
  const body = new FormData();
  body.append(
    'data',
    JSON.stringify({
      props: component.props,
      updated: {},
      args: {},
    }),
  );

  const response = await siteFetch(`${component.url}/${encodeURIComponent(action)}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      Accept: 'application/vnd.live-component+html',
      'X-Requested-With': 'XMLHttpRequest',
      'X-Live-Url': location.pathname + location.search,
    },
    body,
  });

  if (sessionExpired(response)) throw new SessionExpiredError();
  if (!response.ok) throw new Error(`César a refusé l’action « ${action} » (${response.status}).`);

  const redirect = response.headers.get('X-Live-Redirect') ?? response.headers.get('Location');
  if (redirect) return { kind: 'redirect', url: redirect };

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('json')) {
    const payload = (await response.json()) as {
      html?: unknown;
      redirect_url?: unknown;
      url?: unknown;
    };
    if (typeof payload.redirect_url === 'string') return { kind: 'redirect', url: payload.redirect_url };
    if (typeof payload.url === 'string') return { kind: 'redirect', url: payload.url };
    if (typeof payload.html === 'string') {
      const doc = new DOMParser().parseFromString(payload.html, 'text/html');
      return {
        kind: 'dialog',
        dialog: liveDialogFromDom(doc),
        component: liveComponentFromDom(doc, component),
      };
    }
    throw new Error('César a renvoyé une réponse de génération inexploitable.');
  }

  const downloadUrl = response.headers.get('X-Live-Download-Url');
  const htmlLength = response.headers.get('X-Live-Html-Length');
  let html: string;
  let download: { blob: Blob; filename: string } | undefined;
  if (htmlLength !== null) {
    const buffer = await response.arrayBuffer();
    const offset = Number.parseInt(htmlLength, 10);
    const splitAt = Number.isFinite(offset) ? Math.min(Math.max(offset, 0), buffer.byteLength) : 0;
    html = new TextDecoder().decode(new Uint8Array(buffer, 0, splitAt));
    if (splitAt < buffer.byteLength) {
      download = {
        blob: new Blob([new Uint8Array(buffer, splitAt)], {
          type: response.headers.get('X-Live-Download-Type') ?? 'application/octet-stream',
        }),
        filename: decodeFilename(response.headers.get('X-Live-Download-Filename')),
      };
    }
  } else if (downloadUrl || response.headers.get('content-disposition') || !contentType.includes('html')) {
    const disposition = response.headers.get('content-disposition') ?? '';
    const rawFilename = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)?.[1] ?? 'attestation.pdf';
    download = { blob: await response.blob(), filename: decodeFilename(rawFilename) };
    html = '';
  } else {
    html = await response.text();
  }

  if (downloadUrl) return { kind: 'download-url', url: downloadUrl, filename: response.headers.get('X-Live-Download-Filename') ?? undefined };
  if (download) return { kind: 'download', ...download };

  const doc = new DOMParser().parseFromString(html, 'text/html');
  return {
    kind: 'dialog',
    dialog: liveDialogFromDom(doc),
    component: liveComponentFromDom(doc, component),
  };
}

function decodeFilename(value: string | null): string {
  if (!value) return 'attestation.pdf';
  try {
    return decodeURIComponent(value) || 'attestation.pdf';
  } catch {
    return value;
  }
}

function liveDialogFromDom(doc: Document): LiveDialog {
  const root = doc.querySelector('[role="dialog"], .modal, .swal2-popup') ?? doc.body;
  const cleanText = (element: Element | null): string =>
    element?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const title =
    cleanText(root.querySelector('.modal-title, [data-live-dialog-title], h1, h2, h3')) || undefined;
  const paragraphs = [...root.querySelectorAll('p, li, blockquote')]
    .map((element) => cleanText(element))
    .filter(Boolean);
  const actions = [...root.querySelectorAll('button[data-live-action-param], button[data-action-name]')]
    .map((button) => ({
      label: cleanText(button),
      action: button.getAttribute('data-live-action-param') ?? button.getAttribute('data-action-name') ?? '',
    }))
    .filter((entry) => entry.label && entry.action);
  const links = [...root.querySelectorAll('a[href]')]
    .map((link) => {
      const href = link.getAttribute('href')?.trim() ?? '';
      return { name: cleanText(link) || href, href };
    })
    .filter((link) => /^(?:https?:|\/|\.{0,2}\/|#)/i.test(link.href));
  if (paragraphs.length === 0) {
    const fallback = cleanText(root);
    if (fallback && fallback !== title) paragraphs.push(fallback);
  }
  return { title, paragraphs: [...new Set(paragraphs)], links, actions };
}
