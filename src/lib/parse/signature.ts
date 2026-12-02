import { attr, pageTitle, parseJsonAttr, ParseError, text } from './dom';

/** L'émargement n'est plus ouvert (fenêtre écoulée, séance annulée, page 403…). */
export class SignatureUnavailableError extends Error {
  constructor(message = 'L’émargement n’est plus disponible pour cette séance.') {
    super(message);
    this.name = 'SignatureUnavailableError';
  }
}

export interface SignatureCanvas {
  /** Dimensions intrinsèques lues dans le HTML ; absentes, le canevas garde ses dimensions par défaut. */
  width?: number;
  height?: number;
}

export interface SignatureFormTarget {
  kind: 'form';
  action: string;
  method: 'post';
  hidden: { name: string; value: string }[];
  /** Nom du champ qui reçoit le data URL PNG (contrat de `written_signature_controller`). */
  fieldName: string;
}

export interface SignatureLiveTarget {
  kind: 'live';
  /** Composant Symfony UX LiveComponent, ex. `Attendance:AttendanceStudentSignatureComponent`. */
  name: string;
  url: string;
  /** Action publique déclenchée par le bouton « Enregistrer ». */
  action: string;
  /** Props d'origine, checksum compris : c'est le jeton d'intégrité du composant. */
  props: Record<string, unknown>;
  /** Modèle lié à l'input caché (`data-model`), ex. `signature.data`. */
  model: string;
}

export interface SignaturePage {
  title: string;
  message: string;
  details: string[];
  canvas: SignatureCanvas;
  target: SignatureFormTarget | SignatureLiveTarget;
}

function dimension(canvas: Element, name: 'width' | 'height'): number | undefined {
  const raw = attr(canvas, name);
  if (!raw) return undefined;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

/**
 * Lit la page d'émargement réelle. Deux contrats sont possibles et reconnus sans invention :
 * un formulaire classique portant le nom du champ, ou le LiveComponent d'émargement dont
 * l'action et les props sont publiées dans le HTML (et dont la requête est décrite par le
 * bundle public de César).
 */
export function parseSignature(doc: Document, href: string): SignaturePage {
  const canvas = doc.querySelector('[data-written-signature-target="canvas"]');
  const input = doc.querySelector('[data-written-signature-target="input"]');
  if (!canvas) throw new ParseError('Émargement', 'le canevas de signature');
  if (!input) throw new ParseError('Émargement', 'le champ de signature');

  const liveRoot = canvas.closest('[data-live-name-value]') ?? input.closest('[data-live-name-value]');
  const form = canvas.closest('form');
  const fieldName = attr(input, 'name');
  const model = attr(input, 'data-model');
  const props = parseJsonAttr<Record<string, unknown>>(liveRoot, 'data-live-props-value');
  const unavailable = props?.cantDoSignature === true;
  if (unavailable) throw new SignatureUnavailableError('César indique que la signature n’est plus possible pour cette séance.');

  let target: SignatureFormTarget | SignatureLiveTarget;
  if (form && fieldName) {
    const hidden = [...form.querySelectorAll('input[type="hidden"][name]')]
      .filter((element) => element.getAttribute('name') !== fieldName)
      .map((element) => ({ name: element.getAttribute('name') ?? '', value: element.getAttribute('value') ?? '' }))
      .filter((field) => field.name);
    target = {
      kind: 'form',
      action: attr(form, 'action') ?? href,
      method: 'post',
      hidden,
      fieldName,
    };
  } else if (liveRoot && model) {
    const url = attr(liveRoot, 'data-live-url-value');
    const action = attr(liveRoot.querySelector('[data-live-action-param]'), 'data-live-action-param');
    if (!url) throw new ParseError('Émargement', 'l’adresse du composant de signature');
    if (!action) throw new ParseError('Émargement', 'l’action d’enregistrement');
    if (!props) throw new ParseError('Émargement', 'les propriétés du composant de signature');
    target = {
      kind: 'live',
      name: attr(liveRoot, 'data-live-name-value') ?? 'Signature',
      url,
      action,
      props,
      model,
    };
  } else {
    throw new ParseError('Émargement', 'le formulaire de signature ou son action LiveComponent');
  }

  const details = [...(liveRoot ?? form ?? doc).querySelectorAll('.text-start p')]
    .map((paragraph) => text(paragraph))
    .filter(Boolean);

  return {
    title: pageTitle(doc),
    message: text((liveRoot ?? doc).querySelector('.h6')) || 'Vous êtes présent, merci de signer.',
    details,
    canvas: { width: dimension(canvas, 'width'), height: dimension(canvas, 'height') },
    target,
  };
}

/** Corps exact attendu par Symfony UX LiveComponent pour une action unique (bundle public de César). */
export function liveComponentBody(target: SignatureLiveTarget, dataUrl: string): FormData {
  const body = new FormData();
  body.append(
    'data',
    JSON.stringify({
      props: target.props,
      updated: { [target.model]: dataUrl },
      args: [],
    }),
  );
  return body;
}
