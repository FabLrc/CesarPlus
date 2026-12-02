import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent, type HTMLAttributes } from 'react';
import { toast } from 'sonner';
import { useLocation, navigate } from '@/app/router';
import { SessionExpiredError } from '@/app/data';
import { submitBooklet, useBooklet } from '@/app/learning-data';
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageError, PageHeader, PageSkeleton } from '@/components/page';
import type {
  BookletBlock,
  BookletCollectionField,
  BookletField,
  BookletForm,
  BookletFormNode,
  BookletHiddenField,
  BookletPage as BookletPageData,
  BookletTone,
} from '@/lib/parse/booklet';

const TEXTAREA_CLASS =
  'min-h-24 w-full min-w-0 resize-y rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30';
const SELECT_CLASS =
  'h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30';

function toneClass(tone: BookletTone): string {
  if (tone === 'success') return 'border-green-500/40 bg-green-500/10 text-green-800 dark:text-green-200';
  if (tone === 'warning') return 'border-yellow-500/40 bg-yellow-500/10 text-yellow-800 dark:text-yellow-200';
  if (tone === 'danger') return 'border-destructive/40 bg-destructive/10 text-destructive';
  if (tone === 'info') return 'border-primary/40 bg-primary/10';
  return 'border-border bg-muted/40';
}

function Block({ block }: { block: BookletBlock }) {
  if (block.kind === 'heading') {
    const Heading = block.level <= 2 ? 'h3' : 'h4';
    return <Heading className="font-semibold">{block.text}</Heading>;
  }
  if (block.kind === 'paragraph') return <p className="text-sm leading-6">{block.text}</p>;
  if (block.kind === 'quote') return <blockquote className="border-l-4 border-primary/40 pl-4 text-sm italic">{block.text}</blockquote>;
  if (block.kind === 'list') {
    const List = block.ordered ? 'ol' : 'ul';
    return <List className="list-inside list-disc space-y-1 text-sm">{block.items.map((item) => <li key={item}>{item}</li>)}</List>;
  }
  if (block.kind === 'definitions') {
    return (
      <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[minmax(10rem,auto)_1fr]">
        {block.items.map((item) => (
          <div className="contents" key={`${item.term}-${item.value}`}>
            <dt className="font-medium text-muted-foreground">{item.term}</dt>
            <dd>{item.href ? <a className="text-primary underline-offset-4 hover:underline" href={item.href}>{item.value}</a> : item.value}</dd>
          </div>
        ))}
      </dl>
    );
  }
  if (block.kind === 'badges') {
    return <div className="flex flex-wrap gap-2">{block.items.map((item) => <Badge key={item.label} variant={item.tone === 'danger' ? 'destructive' : 'secondary'}>{item.label}</Badge>)}</div>;
  }
  return (
    <div className={`rounded-md border px-4 py-3 text-sm ${toneClass(block.tone)}`}>
      <p className="font-medium">{block.text}</p>
      {block.details.map((detail) => <p className="mt-1" key={detail}>{detail}</p>)}
    </div>
  );
}

type RenderableField = Exclude<BookletField, BookletCollectionField>;
function FieldLabel({ field }: { field: RenderableField }) {
  if (!field.label) return null;
  return <label className="text-sm font-medium" htmlFor={field.id}>{field.label}{field.required ? <span className="ml-1 text-destructive" aria-hidden="true">*</span> : null}</label>;
}

function FieldHelp({ field }: { field: RenderableField }) {
  return field.help ? <p className="text-xs text-muted-foreground">{field.help}</p> : null;
}

function commonProps(field: Exclude<BookletField, BookletCollectionField>) {
  return {
    id: field.id,
    name: field.name,
    required: field.required,
    disabled: field.disabled,
    readOnly: field.readonly,
    placeholder: field.placeholder,
    autoComplete: field.autocomplete,
    minLength: field.minLength,
    maxLength: field.maxLength,
    pattern: field.pattern,
    min: field.min,
    max: field.max,
    step: field.step,
    inputMode: field.inputMode as HTMLAttributes<HTMLInputElement>['inputMode'],
  };
}

function Field({ field }: { field: RenderableField }) {
  if (field.kind === 'radio') {
    return (
      <fieldset className="space-y-2">
        {field.label ? <legend className="mb-2 text-sm font-medium">{field.label}{field.required ? <span className="ml-1 text-destructive" aria-hidden="true">*</span> : null}</legend> : null}
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {field.options.map((option) => (
            <label className="flex items-center gap-2 text-sm" key={option.id ?? option.value}>
              <input type="radio" name={field.name} value={option.value} id={option.id} required={field.required} disabled={option.disabled || field.disabled} defaultChecked={option.checked} />
              {option.label}
            </label>
          ))}
        </div>
        <FieldHelp field={field} />
      </fieldset>
    );
  }
  if (field.kind === 'select') {
    return (
      <div className="space-y-1.5">
        <FieldLabel field={field} />
        <select {...commonProps(field)} className={SELECT_CLASS} multiple={field.multiple} defaultValue={field.multiple ? field.values : field.value}>
          {field.options.map((option) => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
        </select>
        <FieldHelp field={field} />
      </div>
    );
  }
  if (field.kind === 'textarea') {
    return (
      <div className="space-y-1.5">
        <FieldLabel field={field} />
        <textarea {...commonProps(field)} className={TEXTAREA_CLASS} rows={field.rows} defaultValue={field.value} />
        <FieldHelp field={field} />
      </div>
    );
  }
  if (field.kind === 'checkbox') {
    return (
      <div className="space-y-1.5">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input {...commonProps(field)} type="checkbox" value={field.value} defaultChecked={field.checked} className="size-4 accent-primary" />
          {field.label}{field.required ? <span className="text-destructive" aria-hidden="true">*</span> : null}
        </label>
        <FieldHelp field={field} />
      </div>
    );
  }
  return (
    <div className="space-y-1.5">
      <FieldLabel field={field} />
      <Input {...commonProps(field)} type={field.inputType} defaultValue={field.value} multiple={field.multiple} accept={field.accept} />
      <FieldHelp field={field} />
    </div>
  );
}

function hiddenInput(field: BookletHiddenField, key: string) {
  return <input key={key} type="hidden" name={field.name} value={field.value} />;
}

function replaceCollectionToken<T extends { name: string; id?: string }>(field: T, key: string): T {
  return { ...field, name: field.name.replaceAll('__name__', key), id: field.id?.replaceAll('__name__', key) };
}

function Collection({ field }: { field: BookletCollectionField }) {
  const [items, setItems] = useState(field.items);
  const nextKey = useRef(field.items.length);
  const addItem = () => {
    const key = String(nextKey.current++);
    setItems((current) => [...current, { key, fields: field.template.map((item) => replaceCollectionToken(item, key)), hidden: field.templateHidden.map((item) => ({ ...item, name: item.name.replaceAll('__name__', key) })) }]);
  };
  return (
    <fieldset className="space-y-3">
      {field.legend ? <legend className="text-sm font-medium">{field.legend}</legend> : null}
      {items.map((item) => (
        <div className="relative space-y-3 rounded-md border border-border/70 p-3 pr-12" key={item.key}>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute top-2 right-2 text-destructive"
            aria-label={`Supprimer ${field.legend || 'cette entrée'}`}
            onClick={() => setItems((current) => current.filter((entry) => entry.key !== item.key))}
          >
            <Trash2 />
          </Button>
          {item.hidden.map((hidden, index) => hiddenInput(hidden, `${item.key}-hidden-${index}`))}
          {item.fields.map((itemField) => itemField.kind === 'collection' ? null : <Field field={itemField} key={itemField.id ?? itemField.name} />)}
        </div>
      ))}
      {field.template.length > 0 ? <Button type="button" variant="outline" size="sm" onClick={addItem}><Plus /> Ajouter</Button> : null}
    </fieldset>
  );
}

function Node({ node }: { node: BookletFormNode }) {
  if (node.kind === 'content') return <Block block={node.block} />;
  if (node.kind === 'group') return <fieldset className="space-y-3 rounded-md border border-border/70 p-3"><legend className="px-1 text-sm font-medium">{node.legend}</legend><div className="space-y-3">{node.nodes.map((child, index) => <Node node={child} key={index} />)}</div></fieldset>;
  return node.field.kind === 'collection' ? <Collection field={node.field} /> : <Field field={node.field} />;
}

function submitterBody(form: HTMLFormElement, submitter: HTMLElement | null): FormData {
  const body = new FormData(form);
  if (submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement) {
    if (submitter.name) body.append(submitter.name, submitter.value);
  }
  return body;
}

function BookletFormView({ form }: { form: BookletForm }) {
  const queryClient = useQueryClient();
  const location = useLocation();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [dirty, setDirty] = useState(false);
  useUnsavedChanges(dirty);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    if (form.method !== 'post') return;
    event.preventDefault();
    setPending(true);
    setError(undefined);
    try {
      const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
      const result = await submitBooklet(form.action, submitterBody(event.currentTarget, submitter));
      setDirty(false);
      if (result.redirect) navigate(result.redirect, { force: true });
      else {
        await queryClient.invalidateQueries({ queryKey: ['page', location.href] });
        toast.success('Enregistrement effectué.');
      }
    } catch (reason) {
      if (!(reason instanceof SessionExpiredError)) setError(reason instanceof Error ? reason.message : 'Échec de l’enregistrement.');
    } finally {
      setPending(false);
    }
  };
  return (
    <form
      action={form.action}
      method={form.method}
      onSubmit={submit}
      onChange={() => setDirty(true)}
      onClickCapture={(event) => {
        const target = event.target;
        if (target instanceof HTMLElement && target.closest('button[type="button"]')) setDirty(true);
      }}
      className="space-y-4"
    >
      {form.hidden.map((field, index) => hiddenInput(field, `${form.name}-hidden-${index}`))}
      {error ? <Alert variant="destructive"><AlertTitle>Validation impossible</AlertTitle><AlertDescription className="whitespace-pre-line">{error}</AlertDescription></Alert> : null}
      <div className="space-y-4">{form.nodes.map((node, index) => <Node node={node} key={index} />)}</div>
      {form.buttons.length > 0 ? <div className="flex flex-wrap justify-center gap-2">{form.buttons.map((button, index) => <Button key={`${button.name ?? 'submit'}-${index}`} type="submit" name={button.name} value={button.value} disabled={button.disabled || pending} variant={button.variant}>{pending && index === 0 ? 'Enregistrement…' : button.label}</Button>)}</div> : null}
    </form>
  );
}

function BookletCardView({ card }: { card: BookletPageData['cards'][number] }) {
  return <Card><CardHeader><CardTitle>{card.title}</CardTitle></CardHeader><CardContent className="space-y-4">{card.blocks.map((block, index) => <Block block={block} key={index} />)}{card.forms.map((form) => <BookletFormView form={form} key={form.name} />)}</CardContent></Card>;
}

export function BookletPage() {
  const location = useLocation();
  const booklet = useBooklet(location.href);
  if (booklet.isPending) return <PageSkeleton variant="cards" kpis={3} />;
  if (booklet.error) return <PageError error={booklet.error} onRetry={() => void booklet.refetch()} />;
  const data = booklet.data;
  if (!data) return <PageError error={new Error('Livret introuvable.')} />;
  return (
    <>
      <PageHeader
        title={data.title}
        actions={
          <Button variant="outline" size="sm" asChild>
            <a href="/fiche-etudiant">
              <ArrowLeft /> Fiche étudiant
            </a>
          </Button>
        }
      />
      <div className="space-y-4">{data.cards.map((card, index) => <BookletCardView card={card} key={`${card.title}-${index}`} />)}</div>
    </>
  );
}
