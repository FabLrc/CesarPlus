import { attr, clean, ParseError, readEmail, text } from './dom';

/** Pages du livret d'apprentissage rendues nativement. */
export type BookletKind = 'mission' | 'rencontre' | 'evaluation' | 'other';

export interface BookletBreadcrumb {
  label: string;
  href?: string;
}

export type BookletTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface BookletDefinition {
  term: string;
  value: string;
  href?: string;
}

export type BookletBlock =
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'definitions'; items: BookletDefinition[] }
  | { kind: 'callout'; tone: BookletTone; text: string; details: string[] }
  | { kind: 'badges'; items: { label: string; tone: BookletTone }[] }
  | { kind: 'quote'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] };

interface BookletFieldBase {
  name: string;
  id?: string;
  label: string;
  required: boolean;
  disabled: boolean;
  readonly: boolean;
  placeholder?: string;
  autocomplete?: string;
  inputMode?: string;
  min?: string;
  max?: string;
  step?: string;
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  help?: string;
}

export interface BookletInputField extends BookletFieldBase {
  kind: 'input';
  inputType: string;
  value: string;
  multiple: boolean;
  accept?: string;
}

export interface BookletTextareaField extends BookletFieldBase {
  kind: 'textarea';
  value: string;
  rows?: number;
}

export interface BookletSelectOption {
  value: string;
  label: string;
  selected: boolean;
  disabled: boolean;
}

export interface BookletSelectField extends BookletFieldBase {
  kind: 'select';
  multiple: boolean;
  value: string;
  values: string[];
  options: BookletSelectOption[];
}

export interface BookletCheckboxField extends BookletFieldBase {
  kind: 'checkbox';
  value: string;
  checked: boolean;
}

export interface BookletRadioOption {
  value: string;
  label: string;
  id?: string;
  checked: boolean;
  disabled: boolean;
}

export interface BookletRadioGroup extends BookletFieldBase {
  kind: 'radio';
  options: BookletRadioOption[];
}

export interface BookletHiddenField {
  name: string;
  value: string;
}

export interface BookletCollectionItem {
  key: string;
  fields: BookletField[];
  hidden: BookletHiddenField[];
}

export interface BookletCollectionField {
  kind: 'collection';
  name: string;
  legend: string;
  template: BookletField[];
  templateHidden: BookletHiddenField[];
  items: BookletCollectionItem[];
}

export type BookletField =
  | BookletInputField
  | BookletTextareaField
  | BookletSelectField
  | BookletCheckboxField
  | BookletRadioGroup
  | BookletCollectionField;

export type BookletFormNode =
  | { kind: 'field'; field: BookletField }
  | { kind: 'group'; legend: string; nodes: BookletFormNode[] }
  | { kind: 'content'; block: BookletBlock };

export interface BookletSubmitButton {
  label: string;
  name?: string;
  value?: string;
  disabled: boolean;
  variant: 'default' | 'outline';
}

export interface BookletForm {
  name: string;
  action: string;
  method: 'post' | 'get';
  hidden: BookletHiddenField[];
  nodes: BookletFormNode[];
  buttons: BookletSubmitButton[];
  notes: string[];
}

export interface BookletCard {
  title: string;
  kind: 'context' | 'form' | 'signature' | 'validation';
  blocks: BookletBlock[];
  forms: BookletForm[];
}

export interface BookletPage {
  kind: BookletKind;
  title: string;
  breadcrumbs: BookletBreadcrumb[];
  cards: BookletCard[];
}

function hasClass(el: Element, name: string): boolean {
  return (el.getAttribute('class') ?? '').split(/\s+/).includes(name);
}

function numberAttr(el: Element, name: string): number | undefined {
  const raw = attr(el, name);
  if (raw === undefined) return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

function toneOf(el: Element): BookletTone {
  const className = el.getAttribute('class') ?? '';
  if (className.includes('success')) return 'success';
  if (className.includes('warning')) return 'warning';
  if (className.includes('danger') || className.includes('error')) return 'danger';
  if (className.includes('info') || className.includes('primary')) return 'info';
  return 'neutral';
}

function findById(root: ParentNode, id: string): Element | undefined {
  return [...root.querySelectorAll('[id]')].find((el) => el.getAttribute('id') === id);
}

function labelFor(el: Element, form: Element): string {
  const id = attr(el, 'id');
  if (id) {
    const label = findById(form, id)?.ownerDocument.querySelector(`label[for="${id.replace(/"/g, '\\"')}"]`);
    // `findById` ne cherche que dans le formulaire : le libellé, lui, peut être juste avant.
    const direct = [...form.querySelectorAll('label[for]')].find((candidate) => candidate.getAttribute('for') === id);
    if (direct) return text(direct);
    if (label && label !== el) return text(label);
  }
  const wrapping = el.closest('label');
  if (wrapping) return text(wrapping);
  const wrapper = el.closest('.form-check, .form-floating, .mb-3, .mb-0, .col-12');
  const own = wrapper?.querySelector('label');
  return text(own) || attr(el, 'placeholder') || '';
}

function helpFor(el: Element, form: Element): string | undefined {
  const described = attr(el, 'aria-describedby');
  if (described) {
    const messages = described
      .split(/\s+/)
      .map((id) => text(findById(form, id)))
      .filter(Boolean);
    if (messages.length > 0) return messages.join(' ');
  }
  const wrapper = el.closest('.mb-3, .mb-0, .col-12');
  return text(wrapper?.querySelector('.form-text, .form-help')) || undefined;
}

function radioLabel(input: Element, form: Element): string {
  const id = attr(input, 'id');
  if (id) {
    const direct = [...form.querySelectorAll('label[for]')].find((candidate) => candidate.getAttribute('for') === id);
    if (direct) return text(direct);
  }
  const aria = attr(input, 'aria-label');
  if (aria) return aria;
  const cell = input.closest('td, th');
  const cellText = text(cell);
  if (cellText) return cellText;
  const table = input.closest('table');
  if (table) {
    const header = text(table.querySelector('thead th:last-child'));
    if (header) return header;
  }
  return attr(input, 'value') ?? '';
}

interface ParseContext {
  hidden: BookletHiddenField[];
  notes: string[];
  radios: Set<string>;
}

function parseOptions(select: Element): BookletSelectOption[] {
  return [...select.querySelectorAll('option')].map((option) => ({
    value: option.getAttribute('value') ?? text(option),
    label: text(option),
    selected: option.hasAttribute('selected'),
    disabled: option.hasAttribute('disabled'),
  }));
}

function parseInput(el: Element, form: Element): BookletField | BookletHiddenField | undefined {
  const type = (attr(el, 'type') ?? 'text').toLowerCase();
  if (type === 'submit' || type === 'button' || type === 'reset' || type === 'image') return undefined;

  const base: BookletFieldBase = {
    name: attr(el, 'name') ?? '',
    id: attr(el, 'id'),
    label: labelFor(el, form),
    required: el.hasAttribute('required'),
    disabled: el.hasAttribute('disabled'),
    readonly: el.hasAttribute('readonly'),
    placeholder: attr(el, 'placeholder'),
    autocomplete: attr(el, 'autocomplete'),
    inputMode: attr(el, 'inputmode'),
    min: attr(el, 'min'),
    max: attr(el, 'max'),
    step: attr(el, 'step'),
    maxLength: numberAttr(el, 'maxlength'),
    minLength: numberAttr(el, 'minlength'),
    pattern: attr(el, 'pattern'),
    help: helpFor(el, form),
  };

  if (type === 'hidden') return { name: base.name, value: attr(el, 'value') ?? '' };
  if (type === 'checkbox') {
    return { ...base, kind: 'checkbox', value: attr(el, 'value') ?? '1', checked: el.hasAttribute('checked') };
  }
  return {
    ...base,
    kind: 'input',
    inputType: type,
    value: attr(el, 'value') ?? '',
    multiple: el.hasAttribute('multiple'),
    accept: attr(el, 'accept'),
  };
}

function parseTextarea(el: Element, form: Element): BookletTextareaField {
  return {
    kind: 'textarea',
    name: attr(el, 'name') ?? '',
    id: attr(el, 'id'),
    label: labelFor(el, form),
    required: el.hasAttribute('required'),
    disabled: el.hasAttribute('disabled'),
    readonly: el.hasAttribute('readonly'),
    placeholder: attr(el, 'placeholder'),
    autocomplete: attr(el, 'autocomplete'),
    maxLength: numberAttr(el, 'maxlength'),
    minLength: numberAttr(el, 'minlength'),
    help: helpFor(el, form),
    value: el.textContent ?? '',
    rows: numberAttr(el, 'rows'),
  };
}

function parseSelect(el: Element, form: Element): BookletSelectField {
  const options = parseOptions(el);
  const selected = options.filter((option) => option.selected).map((option) => option.value);
  const multiple = el.hasAttribute('multiple');
  return {
    kind: 'select',
    name: attr(el, 'name') ?? '',
    id: attr(el, 'id'),
    label: labelFor(el, form),
    required: el.hasAttribute('required'),
    disabled: el.hasAttribute('disabled'),
    readonly: false,
    help: helpFor(el, form),
    multiple,
    value: selected[0] ?? (multiple ? '' : (options[0]?.value ?? '')),
    values: selected,
    options,
  };
}

function parseRadio(el: Element, form: Element): BookletRadioGroup {
  const name = attr(el, 'name') ?? '';
  const inputs = [...form.querySelectorAll('input[type="radio"]')].filter(
    (input) => (input.getAttribute('name') ?? '') === name,
  );
  const options = inputs.map((input) => {
    const value = attr(input, 'value') ?? 'on';
    return {
      value,
      label: radioLabel(input, form) || value,
      id: attr(input, 'id'),
      checked: input.hasAttribute('checked'),
      disabled: input.hasAttribute('disabled'),
    };
  });
  const fieldset = el.closest('fieldset');
  const legend = text(fieldset?.querySelector(':scope > legend')) || attr(el, 'aria-label') || '';
  return {
    kind: 'radio',
    name,
    id: attr(el, 'id'),
    label: legend,
    required: inputs.some((input) => input.hasAttribute('required')),
    disabled: options.length > 0 && options.every((option) => option.disabled),
    readonly: false,
    help: helpFor(el, form),
    options,
  };
}

function flattenFields(nodes: BookletFormNode[]): BookletField[] {
  const fields: BookletField[] = [];
  const walk = (items: BookletFormNode[]) => {
    for (const node of items) {
      if (node.kind === 'field') fields.push(node.field);
      else if (node.kind === 'group') walk(node.nodes);
    }
  };
  walk(nodes);
  return fields;
}

function parsePrototype(html: string, form: Element): { fields: BookletField[]; hidden: BookletHiddenField[] } {
  if (!html.trim()) return { fields: [], hidden: [] };
  const doc = new DOMParser().parseFromString(`<form id="booklet-prototype">${html}</form>`, 'text/html');
  const wrapper = doc.querySelector('form');
  if (!wrapper) return { fields: [], hidden: [] };
  const context: ParseContext = { hidden: [], notes: [], radios: new Set() };
  const nodes = walkForm(wrapper, wrapper, context);
  return { fields: flattenFields(nodes), hidden: context.hidden };
}

function parseCollection(container: Element, form: Element, legend: string, context: ParseContext): BookletCollectionField {
  const prototype = attr(container, 'data-prototype') ?? '';
  const template = parsePrototype(prototype, form);
  const items: BookletCollectionItem[] = [];

  for (const child of container.children) {
    const itemContext: ParseContext = { hidden: [], notes: [], radios: new Set() };
    const nodes = walkForm(child, form, itemContext);
    const fields = flattenFields(nodes);
    if (fields.length === 0 && itemContext.hidden.length === 0) continue;
    items.push({
      key: fields[0]?.name || itemContext.hidden[0]?.name || `item-${items.length}`,
      fields,
      hidden: itemContext.hidden,
    });
  }

  context.notes.push(...template.hidden.map((field) => field.name));
  return {
    kind: 'collection',
    name: attr(container, 'id') ?? legend,
    legend,
    template: template.fields,
    templateHidden: template.hidden,
    items,
  };
}

function walkForm(root: Element, form: Element, context: ParseContext): BookletFormNode[] {
  const nodes: BookletFormNode[] = [];

  for (const child of root.children) {
    const tag = child.tagName.toLowerCase();

    if (tag === 'input' || tag === 'select' || tag === 'textarea') {
      const type = (attr(child, 'type') ?? 'text').toLowerCase();
      if (tag === 'input' && type === 'radio') {
        const name = attr(child, 'name') ?? '';
        if (name && !context.radios.has(name)) {
          context.radios.add(name);
          nodes.push({ kind: 'field', field: parseRadio(child, form) });
        }
        continue;
      }
      if (tag === 'textarea') {
        nodes.push({ kind: 'field', field: parseTextarea(child, form) });
        continue;
      }
      if (tag === 'select') {
        nodes.push({ kind: 'field', field: parseSelect(child, form) });
        continue;
      }
      const field = parseInput(child, form);
      if (!field) continue;
      if ('value' in field && !('kind' in field)) context.hidden.push(field as BookletHiddenField);
      else nodes.push({ kind: 'field', field: field as BookletField });
      continue;
    }

    if (tag === 'fieldset' && hasClass(child, 'form-collection')) {
      const container =
        child.querySelector('[data-form-collection-target="collectionContainer"]') ??
        child.querySelector('[data-prototype]') ??
        child;
      nodes.push({
        kind: 'field',
        field: parseCollection(container, form, text(child.querySelector(':scope > legend')), context),
      });
      continue;
    }

    if (child.matches('[data-form-collection-target="collectionContainer"]')) {
      nodes.push({ kind: 'field', field: parseCollection(child, form, '', context) });
      continue;
    }

    if (tag === 'fieldset') {
      nodes.push({
        kind: 'group',
        legend: text(child.querySelector(':scope > legend')),
        nodes: walkForm(child, form, context),
      });
      continue;
    }

    if (tag === 'table') {
      const body = child.querySelector('tbody') ?? child;
      nodes.push(...walkForm(body, form, context));
      continue;
    }

    if (/^h[1-6]$/.test(tag)) {
      const value = text(child);
      if (value) nodes.push({ kind: 'content', block: { kind: 'heading', level: Number(tag[1]), text: value } });
      continue;
    }

    if (tag === 'p') {
      if (child.matches('.form-text, .form-help, .invalid-feedback, .form-error-message')) continue;
      const value = text(child);
      if (value) nodes.push({ kind: 'content', block: { kind: 'paragraph', text: value } });
      continue;
    }

    if (tag === 'button' || tag === 'label' || tag === 'legend' || tag === 'script' || tag === 'style') continue;
    if (hasClass(child, 'error')) continue;

    nodes.push(...walkForm(child, form, context));
  }

  return nodes;
}

function collectDefinitions(dl: Element): BookletDefinition[] {
  const items: BookletDefinition[] = [];
  for (const child of dl.children) {
    if (child.tagName.toLowerCase() !== 'dt') continue;
    const valueEl = child.nextElementSibling?.tagName.toLowerCase() === 'dd' ? child.nextElementSibling : undefined;
    if (!valueEl) continue;
    const email = readEmail(valueEl);
    const link = valueEl.querySelector('a[href]');
    items.push({
      term: text(child),
      value: email ?? text(valueEl),
      href: email ? `mailto:${email}` : attr(link, 'href'),
    });
  }
  return items;
}

function collectBlocks(root: Element): BookletBlock[] {
  const blocks: BookletBlock[] = [];

  const walk = (parent: Element) => {
    for (const child of parent.children) {
      if (child.matches('form, .card-header, .card, script, style, nav')) continue;
      if (child.matches('dl')) {
        const items = collectDefinitions(child);
        if (items.length > 0) blocks.push({ kind: 'definitions', items });
        continue;
      }
      if (child.matches('.bd-callout')) {
        const paragraphs = [...child.querySelectorAll('p')].map(text).filter(Boolean);
        blocks.push({
          kind: 'callout',
          tone: toneOf(child),
          text: paragraphs[0] ?? text(child),
          details: paragraphs.slice(1),
        });
        continue;
      }
      if (child.matches('.badge')) {
        const label = text(child);
        if (label) blocks.push({ kind: 'badges', items: [{ label, tone: toneOf(child) }] });
        continue;
      }
      if (child.matches('p, blockquote')) {
        const value = text(child);
        if (!value) continue;
        const quote = child.tagName.toLowerCase() === 'blockquote' || (hasClass(child, 'border') && hasClass(child, 'p-2'));
        blocks.push(quote ? { kind: 'quote', text: value } : { kind: 'paragraph', text: value });
        continue;
      }
      if (child.matches('ul, ol')) {
        const items = [...child.querySelectorAll(':scope > li')].map(text).filter(Boolean);
        if (items.length > 0) blocks.push({ kind: 'list', ordered: child.tagName.toLowerCase() === 'ol', items });
        continue;
      }
      if (/^h[2-6]$/.test(child.tagName.toLowerCase())) {
        const value = text(child);
        if (value) blocks.push({ kind: 'heading', level: Number(child.tagName[1]), text: value });
        continue;
      }
      if (child.tagName.toLowerCase() === 'span') {
        if (child.hasAttribute('data-signature-target') || hasClass(child, 'badge')) continue;
        const value = text(child);
        if (value) blocks.push({ kind: 'paragraph', text: value });
        continue;
      }
      walk(child);
    }
  };

  walk(root);
  return blocks;
}

function parseButtons(form: Element): BookletSubmitButton[] {
  const formId = attr(form, 'id');
  const buttons = [
    ...form.querySelectorAll('button, input[type="submit"]'),
    ...(formId ? [...form.ownerDocument.querySelectorAll(`button[form="${formId}"], input[type="submit"][form="${formId}"]`)] : []),
  ];
  return [...new Set(buttons)]
    .filter((element) => {
      if (element.tagName.toLowerCase() === 'button') {
        return (attr(element, 'type') ?? 'submit').toLowerCase() === 'submit';
      }
      return (attr(element, 'type') ?? '').toLowerCase() === 'submit';
    })
    .map((element) => {
      const label = text(element) || attr(element, 'value') || 'Enregistrer';
      const className = element.getAttribute('class') ?? '';
      const outline = className.includes('btn-outline');
      return {
        label,
        name: attr(element, 'name'),
        value: attr(element, 'value'),
        disabled: element.hasAttribute('disabled'),
        variant: outline ? ('outline' as const) : ('default' as const),
      };
    });
}

function parseForm(form: Element, href: string, index: number): BookletForm {
  const context: ParseContext = { hidden: [], notes: [], radios: new Set() };
  const nodes = walkForm(form, form, context);
  const action = attr(form, 'action') ?? href;
  return {
    name: attr(form, 'name') ?? `form-${index}`,
    action,
    method: (attr(form, 'method') ?? 'post').toLowerCase() === 'get' ? 'get' : 'post',
    hidden: context.hidden,
    nodes,
    buttons: parseButtons(form),
    notes: [...new Set(context.notes.filter(Boolean))],
  };
}

function cardTitle(card: Element): string {
  const header = card.querySelector(':scope > .card-header, :scope > h5.card-header');
  if (!header) return '';
  return text(header.querySelector('h5') ?? header);
}

function pageKind(href: string, title: string): BookletKind {
  const path = href.split('?')[0]?.toLowerCase() ?? '';
  if (/rencontre/.test(path) || /rencontre/i.test(title)) return 'rencontre';
  if (/\/mission(?:\/|$)|\/mission$/.test(path) || /d[ée]finition de mission/i.test(title)) return 'mission';
  if (/evaluation|évaluation/i.test(path) || /[ée]valuation/i.test(title)) return 'evaluation';
  return 'other';
}

function cardKind(title: string, forms: BookletForm[], blocks: BookletBlock[]): BookletCard['kind'] {
  if (forms.some((form) => form.name === 'signature') || /^validation/i.test(title)) return 'signature';
  if (forms.length > 0) return 'form';
  if (blocks.some((block) => block.kind === 'callout')) return 'validation';
  return 'context';
}

export function parseBookletPage(doc: Document, href: string): BookletPage {
  const main = doc.querySelector('main');
  if (!main) throw new ParseError('Livret', 'le contenu principal');

  const title = text(main.querySelector('.pagetitle h1')) || clean(doc.title.replace(/^Cesar\s*:\s*/i, ''));
  const breadcrumbs: BookletBreadcrumb[] = [...doc.querySelectorAll('main nav .breadcrumb-item')].map((item) => {
    const link = item.querySelector('a');
    return { label: text(item), href: attr(link, 'href') };
  });

  const cards: BookletCard[] = [];
  let formIndex = 0;

  for (const card of main.querySelectorAll('section .card')) {
    const titleText = cardTitle(card);
    if (!titleText) continue;

    const forms = [...card.querySelectorAll('form')]
      .filter((form) => form.closest('.card') === card)
      .map((form) => parseForm(form, href, formIndex++));
    const blocks = collectBlocks(card.querySelector(':scope > .card-body') ?? card);

    cards.push({
      title: titleText,
      kind: cardKind(titleText, forms, blocks),
      blocks,
      forms,
    });
  }

  if (cards.length === 0 && main.querySelectorAll('form').length === 0) {
    throw new ParseError('Livret', 'les cartes du formulaire');
  }

  return {
    kind: pageKind(href, title),
    title: title || 'Livret d’apprentissage',
    breadcrumbs,
    cards,
  };
}
