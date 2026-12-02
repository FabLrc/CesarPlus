import { attr, ParseError, pageTitle, text } from './dom';

export interface AmaRating {
  kind: 'rating';
  name: string;
  id: string;
  question?: string;
  prompt: string;
  min: number;
  max: number;
  step?: number;
  /** Valeur courante publiée par César (absente tant que rien n'a été répondu). */
  value?: string;
  /** Cinq libellés d'accord, du plus négatif au plus positif. */
  labels: string[];
}

export interface AmaComment {
  kind: 'comment';
  name: string;
  id: string;
  question?: string;
  prompt: string;
  value: string;
  placeholder?: string;
}

export interface AmaRadioOption {
  id: string;
  value: string;
  label: string;
  checked: boolean;
}

export interface AmaRadio {
  kind: 'radio';
  name: string;
  question?: string;
  prompt: string;
  options: AmaRadioOption[];
}

export type AmaField = AmaRating | AmaComment | AmaRadio;

export interface AmaSatisfaction {
  name: string;
  legend: string;
  options: { value: string; label: string; checked: boolean }[];
}

export interface AmaHiddenField {
  name: string;
  value: string;
}

export interface AmaData {
  title: string;
  formName: string;
  /** URL de soumission : celle du formulaire, sinon la page courante. */
  action: string;
  method: 'post';
  description: string[];
  fields: AmaField[];
  satisfaction?: AmaSatisfaction;
  hidden: AmaHiddenField[];
}

function labelFor(doc: Document, control: Element): string {
  const id = attr(control, 'id');
  if (id) {
    for (const label of doc.querySelectorAll('label[for]')) {
      if (label.getAttribute('for') === id) return text(label);
    }
  }
  const wrapping = control.closest('label');
  if (wrapping) return text(wrapping);
  const sibling = control.nextElementSibling;
  return sibling?.tagName === 'LABEL' ? text(sibling) : '';
}

function parseForm(form: HTMLFormElement, doc: Document, href: string): AmaData {
  const grouped = new Map<string, Element[]>();
  for (const control of form.querySelectorAll('input, textarea')) {
    const name = attr(control, 'name');
    const tag = control.tagName;
    const type = attr(control, 'type');
    if (!name || name.endsWith('[satisfaction]')) continue;
    if (tag === 'INPUT' && type === 'hidden') continue;
    const list = grouped.get(name) ?? [];
    list.push(control);
    grouped.set(name, list);
  }

  const fields: AmaField[] = [];
  let index = 0;
  for (const [name, controls] of grouped) {
    const control = controls[0];
    if (!control) continue;
    const tag = control.tagName;
    const type = attr(control, 'type');
    const wrapper = control.closest('.col-12') ?? control.closest('.col-lg-6') ?? control.parentElement ?? control;
    const question = text(wrapper.querySelector('small')) || undefined;
    const prompt = text(wrapper.querySelector('p')) || question || name;
    const id = attr(control, 'id') ?? `ama-${name.replace(/[^a-z0-9]+/gi, '-')}-${index}`;

    if (tag === 'INPUT' && type === 'range') {
      const min = Number(attr(control, 'min')) || 1;
      const max = Number(attr(control, 'max')) || 5;
      const labels = [...wrapper.querySelectorAll('[class*="justify-content-between"] span')].map((span) => text(span));
      fields.push({
        kind: 'rating',
        name,
        id,
        question,
        prompt,
        min,
        max,
        step: Number(attr(control, 'step')) || undefined,
        value: attr(control, 'value'),
        labels,
      });
    } else if (tag === 'TEXTAREA') {
      fields.push({
        kind: 'comment',
        name,
        id,
        question,
        prompt,
        value: control.textContent ?? '',
        placeholder: attr(control, 'placeholder'),
      });
    } else if (tag === 'INPUT' && type === 'radio') {
      fields.push({
        kind: 'radio',
        name,
        question,
        prompt,
        options: controls.map((option) => {
          const value = attr(option, 'value') ?? '';
          return {
            id: attr(option, 'id') ?? `${id}-${value}`,
            value,
            label: labelFor(doc, option) || value,
            checked: option.hasAttribute('checked'),
          };
        }),
      });
    } else if (tag === 'INPUT' && type === 'checkbox') {
      fields.push({
        kind: 'radio',
        name,
        question,
        prompt,
        options: [
          {
            id,
            value: attr(control, 'value') || '1',
            label: labelFor(doc, control) || prompt,
            checked: control.hasAttribute('checked'),
          },
        ],
      });
    }
    index += 1;
  }

  const satisfactionSelect = form.querySelector('select[name$="[satisfaction]"]');
  let satisfaction: AmaSatisfaction | undefined;
  if (satisfactionSelect) {
    const options = [...satisfactionSelect.querySelectorAll('option')]
      .filter((option) => (option.getAttribute('value') ?? '') !== '')
      .map((option) => {
        const value = option.getAttribute('value') ?? '';
        const button = form.querySelector(`[data-course-evaluation--satisfaction-button-target][value="${value}"]`);
        return {
          value,
          label: attr(button, 'data-bs-title') || text(option) || value,
          checked: option.hasAttribute('selected'),
        };
      });
    satisfaction = {
      name: attr(satisfactionSelect, 'name') ?? '',
      legend: text(satisfactionSelect.closest('.text-center')?.querySelector('p')) || 'Votre satisfaction',
      options,
    };
  }

  const description = [
    ...new Set(
      [...form.querySelectorAll('.bg-primary-subtle p')]
        .map((paragraph) => text(paragraph))
        .filter((value) => value.length > 0),
    ),
  ];

  const hidden = [...form.querySelectorAll('input[type="hidden"][name]')]
    .map((input) => ({ name: input.getAttribute('name') ?? '', value: input.getAttribute('value') ?? '' }))
    .filter((field) => field.name);

  return {
    title: pageTitle(doc),
    formName: attr(form, 'name') ?? 'course_evaluation_feedback',
    action: attr(form, 'action') ?? href,
    method: 'post',
    description,
    fields,
    satisfaction,
    hidden,
  };
}

/** Formulaire d'appréciation d'un cours (AMA) : questions, notes, commentaires, radios et satisfaction. */
export function parseAma(doc: Document, href: string): AmaData {
  const form =
    doc.querySelector<HTMLFormElement>('form[name="course_evaluation_feedback"]') ??
    [...doc.querySelectorAll<HTMLFormElement>('form')].find((candidate) =>
      candidate.querySelector('input[name^="course_evaluation_feedback"]'),
    ) ??
    null;
  if (!form) throw new ParseError('Appréciation du cours', 'le formulaire d’évaluation');
  return parseForm(form, doc, href);
}

/** Valeur initiale d'un curseur : celle de César, sinon le milieu de l'échelle comme le navigateur. */
export function ratingStartingValue(field: AmaRating): string {
  return field.value ?? String((field.min + field.max) / 2);
}

/** Libellé d'accord correspondant à la valeur d'un curseur. */
export function ratingLabel(field: AmaRating, value: string): string | undefined {
  const position = Number(value) - field.min;
  return field.labels[position];
}

