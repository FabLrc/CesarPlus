/** Helpers de lecture du HTML rendu par César (Symfony/Twig). */

/** Structure attendue absente de la page : César a probablement changé son HTML (≠ page légitimement vide). */
export class ParseError extends Error {
  constructor(page: string, missing: string) {
    super(`La page « ${page} » n’a plus la structure attendue (${missing} introuvable).`);
    this.name = 'ParseError';
  }
}

export function clean(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

export function text(el: Element | null | undefined): string {
  return clean(el?.textContent);
}

export function attr(el: Element | null | undefined, name: string): string | undefined {
  const value = el?.getAttribute(name);
  return value == null || value === '' ? undefined : value;
}

/** Carte Bootstrap (`.card`) dont le titre `h5` correspond, utilisé par l'accueil et la fiche étudiant. */
export function findCardByTitle(root: ParentNode, title: string | RegExp): Element | undefined {
  const match = (value: string) =>
    typeof title === 'string' ? value.toLowerCase() === title.toLowerCase() : title.test(value);
  for (const heading of root.querySelectorAll('.card h5, .card h2')) {
    if (match(text(heading))) return heading.closest('.card') ?? undefined;
  }
  return undefined;
}

/** Décode une adresse protégée par Cloudflare (`data-cfemail` ou `/cdn-cgi/l/email-protection#…`). */
export function decodeCfEmail(hex: string): string {
  const key = Number.parseInt(hex.slice(0, 2), 16);
  let out = '';
  for (let i = 2; i < hex.length; i += 2) {
    out += String.fromCharCode(Number.parseInt(hex.slice(i, i + 2), 16) ^ key);
  }
  return out;
}

/** Retourne l'email visible dans `el`, encodé ou non par Cloudflare. */
export function readEmail(el: Element): string | undefined {
  const encoded = el.querySelector('[data-cfemail]') ?? (el.matches('[data-cfemail]') ? el : null);
  const hex = encoded?.getAttribute('data-cfemail');
  if (hex) return decodeCfEmail(hex);
  const link = el.querySelector('a[href*="email-protection#"]');
  const hash = link?.getAttribute('href')?.split('#')[1];
  if (hash) return decodeCfEmail(hash);
  const mailto = el.querySelector('a[href^="mailto:"]')?.getAttribute('href');
  if (mailto) return mailto.slice('mailto:'.length);
  const value = text(el);
  return value.includes('@') ? value : undefined;
}

export function parseJsonAttr<T>(el: Element | null | undefined, name: string): T | undefined {
  const raw = el?.getAttribute(name);
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

/**
 * Champs que le navigateur enverrait pour ce formulaire (équivalent de `new FormData(form)`),
 * hors fichiers : les fichiers sont ajoutés par l'appelant.
 */
export function formFields(form: Element): { name: string; value: string }[] {
  const fields: { name: string; value: string }[] = [];
  for (const control of form.querySelectorAll('input[name], select[name], textarea[name]')) {
    const name = control.getAttribute('name');
    if (!name || control.hasAttribute('disabled')) continue;
    if (control.tagName === 'SELECT') {
      const options = [...control.querySelectorAll('option')];
      const selected = options.filter((option) => option.hasAttribute('selected'));
      const chosen = selected.length > 0 ? selected : control.hasAttribute('multiple') ? [] : options.slice(0, 1);
      for (const option of chosen) fields.push({ name, value: option.getAttribute('value') ?? option.textContent ?? '' });
    } else if (control.tagName === 'TEXTAREA') {
      fields.push({ name, value: control.textContent ?? '' });
    } else {
      const type = (control.getAttribute('type') ?? 'text').toLowerCase();
      if (['file', 'submit', 'button', 'image', 'reset'].includes(type)) continue;
      if ((type === 'checkbox' || type === 'radio') && !control.hasAttribute('checked')) continue;
      fields.push({ name, value: control.getAttribute('value') ?? (type === 'checkbox' || type === 'radio' ? 'on' : '') });
    }
  }
  return fields;
}

export function pageTitle(doc: Document): string {
  return text(doc.querySelector('main .pagetitle h1')) || clean(doc.title.replace(/^Cesar\s*:\s*/i, ''));
}
