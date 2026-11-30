import { attr, parseJsonAttr, text } from './dom';

export interface SessionOption {
  value: string;
  label: string;
  selected: boolean;
}

export interface ShellData {
  displayName: string;
  username?: string;
  avatar?: string;
  sessions: SessionOption[];
  /** Formulaire Symfony de changement de session (POST + jeton CSRF). */
  sessionForm?: { action: string; field: string; tokenField: string; token: string };
  /** Entrées du menu d'origine, pour ne perdre aucun lien si César en ajoute. */
  nav: { label: string; href: string }[];
}

export function parseShell(doc: Document): ShellData {
  const select = doc.querySelector<HTMLSelectElement>('form[name="training_session_select"] select');
  const form = select?.closest('form');
  const token = form?.querySelector('input[type="hidden"][name$="[_token]"]');
  const user = parseJsonAttr<{ username?: string }>(doc.querySelector('meta[name="app-user"]'), 'content');

  return {
    displayName: text(doc.querySelector('.dropdown-header h6')) || text(doc.querySelector('.header-right p')),
    username: user?.username,
    avatar: attr(doc.querySelector('.nav-profile img'), 'src'),
    sessions: [...(select?.querySelectorAll('option') ?? [])].map((o) => ({
      value: o.getAttribute('value') ?? '',
      label: text(o),
      selected: o.hasAttribute('selected'),
    })),
    sessionForm:
      form && select && token
        ? {
            action: form.getAttribute('action') ?? '/session/update',
            field: select.getAttribute('name') ?? '',
            tokenField: token.getAttribute('name') ?? '',
            token: token.getAttribute('value') ?? '',
          }
        : undefined,
    nav: [...doc.querySelectorAll('aside ul.sidebar-nav a[href]')]
      .map((a) => ({ label: text(a), href: a.getAttribute('href') ?? '' }))
      .filter((l) => l.href && !l.href.startsWith('#')),
  };
}
