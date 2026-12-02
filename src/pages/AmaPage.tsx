import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, LoaderCircle, Send } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { submitAma, useAma } from '@/app/learning-data';
import { navigate, useLocation } from '@/app/router';
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes';
import { formatSubject } from '@/lib/format';
import { PageError, PageHeader, PageSkeleton } from '@/components/page';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  type AmaData,
  type AmaField,
  type AmaRating,
  ratingLabel,
  ratingStartingValue,
} from '@/lib/parse/ama';

function initialValues(data: AmaData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of data.fields) {
    if (field.kind === 'rating') values[field.name] = ratingStartingValue(field);
    else if (field.kind === 'comment') values[field.name] = field.value;
    else values[field.name] = field.options.find((option) => option.checked)?.value ?? '';
  }
  if (data.satisfaction) {
    values[data.satisfaction.name] = data.satisfaction.options.find((option) => option.checked)?.value ?? '';
  }
  return values;
}

function buildBody(data: AmaData, values: Record<string, string>): FormData {
  const body = new FormData();
  for (const field of data.hidden) body.append(field.name, field.value);
  for (const field of data.fields) {
    const value = values[field.name];
    if (field.kind === 'comment') body.append(field.name, value ?? '');
    else if (value !== undefined && value !== '') body.append(field.name, value);
  }
  const satisfied = data.satisfaction ? values[data.satisfaction.name] : undefined;
  if (data.satisfaction && satisfied) {
    body.append(data.satisfaction.name, satisfied);
  }
  return body;
}

function RatingField({
  field,
  value,
  answered,
  onChange,
}: {
  field: AmaRating;
  value: string;
  answered: boolean;
  onChange: (value: string) => void;
}) {
  const label = ratingLabel(field, value);
  return (
    <div className="min-w-0">
      {field.question && <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{field.question}</p>}
      <p className="mt-1 text-sm font-medium">{field.prompt}</p>
      {field.labels.length > 0 && (
        <div className="mt-2 flex justify-between gap-1 px-1 text-[0.65rem] leading-tight text-muted-foreground">
          {field.labels.map((item, index) => (
            <span
              key={index}
              className={
                index === 0
                  ? 'text-left'
                  : index === field.labels.length - 1
                    ? 'text-right'
                    : 'text-center'
              }
            >
              {item}
            </span>
          ))}
        </div>
      )}
      <input
        type="range"
        id={field.id}
        name={field.name}
        min={field.min}
        max={field.max}
        step={field.step ?? 1}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={field.prompt}
        aria-valuetext={answered ? label : 'Non répondu'}
        className="mt-2 w-full accent-primary"
      />
      <output htmlFor={field.id} className="block text-xs text-muted-foreground">
        {answered ? (label ?? `Valeur ${value}`) : 'Non répondu'}
      </output>
    </div>
  );
}

function CommentField({
  field,
  value,
  onChange,
}: {
  field: Extract<AmaField, { kind: 'comment' }>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="min-w-0">
      {field.question && <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{field.question}</p>}
      <label htmlFor={field.id} className="mt-1 block text-sm font-medium">
        {field.prompt}
      </label>
      <textarea
        id={field.id}
        name={field.name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={field.placeholder}
        rows={4}
        className="mt-2 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring"
      />
    </div>
  );
}

function RadioField({
  field,
  value,
  onChange,
}: {
  field: Extract<AmaField, { kind: 'radio' }>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-medium">
        {field.question && <span className="block text-xs tracking-wide text-muted-foreground uppercase">{field.question}</span>}
        {field.prompt}
      </legend>
      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
        {field.options.map((option) => (
          <label key={option.id} htmlFor={option.id} className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="radio"
              id={option.id}
              name={field.name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="size-4 accent-primary"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function SatisfactionField({
  data,
  value,
  onChange,
}: {
  data: NonNullable<AmaData['satisfaction']>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="border-t pt-4">
      <legend className="px-1 text-sm font-medium">{data.legend}</legend>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {data.options.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-3 text-center text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5"
          >
            <input
              type="radio"
              name={data.name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="size-4 shrink-0 accent-primary"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function AmaForm({ data }: { data: AmaData }) {
  const queryClient = useQueryClient();
  const location = useLocation();
  const [values, setValues] = useState(() => initialValues(data));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [answered, setAnswered] = useState<Set<string>>(
    () => new Set(data.fields.flatMap((field) => (field.kind === 'rating' && field.value !== undefined ? [field.name] : []))),
  );
  useUnsavedChanges(dirty);

  const set = (name: string, value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
    setDirty(true);
  };
  const courseHref = '/mes-cours';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const unanswered = data.fields.filter((field) => field.kind === 'rating' && !answered.has(field.name));
    if (unanswered.length > 0) {
      setError('Répondez à chaque question avant d’envoyer votre appréciation.');
      const first = unanswered[0];
      if (first?.kind === 'rating') {
        requestAnimationFrame(() => {
          const element = document.getElementById(first.id);
          element?.scrollIntoView({ block: 'center' });
          element?.focus();
        });
      }
      return;
    }
    setPending(true);
    setError(undefined);
    try {
      const result = await submitAma(data.action, buildBody(data, values));
      setDirty(false);
      if (result.redirect) {
        navigate(result.redirect, { force: true });
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ['page', location.href] });
      setSent(true);
      toast.success('Votre appréciation a été transmise.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setPending(false);
    }
  };

  if (sent) {
    return (
      <Card>
        <CardContent className="flex flex-col items-start gap-3 py-10">
          <CheckCircle2 className="size-8 text-emerald-600" aria-hidden />
          <p className="font-medium">Appréciation transmise.</p>
          <p className="text-sm text-muted-foreground">Merci, votre retour a bien été pris en compte.</p>
          <Button asChild variant="outline">
            <a href={courseHref}>Retour au cours</a>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      {data.description.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Votre avis compte</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
            {data.description.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="grid gap-6 py-6 lg:grid-cols-2">
          {data.fields.map((field) => {
            const value = values[field.name] ?? '';
            if (field.kind === 'rating') {
              return (
                <RatingField
                  key={field.name}
                  field={field}
                  value={value}
                  answered={answered.has(field.name)}
                  onChange={(next) => {
                    set(field.name, next);
                    setAnswered((current) => new Set(current).add(field.name));
                  }}
                />
              );
            }
            if (field.kind === 'comment') {
              return <CommentField key={field.name} field={field} value={value} onChange={(next) => set(field.name, next)} />;
            }
            return <RadioField key={field.name} field={field} value={value} onChange={(next) => set(field.name, next)} />;
          })}
          {data.satisfaction && (
            <div className="lg:col-span-2">
              <SatisfactionField
                data={data.satisfaction}
                value={values[data.satisfaction.name] ?? ''}
                onChange={(next) => set(data.satisfaction!.name, next)}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>
            {error.startsWith('Répondez') ? 'Appréciation incomplète' : 'L’appréciation n’a pas pu être envoyée'}
          </AlertTitle>
          <AlertDescription className="whitespace-pre-line">{error}</AlertDescription>
        </Alert>
      )}

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? <LoaderCircle className="motion-safe:animate-spin" /> : <Send />}
          Soumettre
        </Button>
      </div>
    </form>
  );
}

export function AmaPage() {
  const location = useLocation();
  const ama = useAma(location.href);
  if (ama.isPending) return <PageSkeleton variant="cards" />;
  if (ama.isError) return <PageError error={ama.error} onRetry={() => ama.refetch()} />;

  const separator = ama.data.title.indexOf(':');
  const title = separator > 0 ? ama.data.title.slice(0, separator).trim() : 'Appréciation du cours';
  const course = separator > 0 ? ama.data.title.slice(separator + 1).trim() : undefined;
  const courseName = course?.replace(/\s*\[[^\]]+\]\s*\([^)]*\)\s*$/, '').trim();

  return (
    <>
      <PageHeader title={title} description={courseName ? formatSubject(courseName) : undefined} />
      <AmaForm data={ama.data} />
    </>
  );
}
