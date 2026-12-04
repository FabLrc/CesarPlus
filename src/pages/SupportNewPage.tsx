import { CircleAlert, Info, LoaderCircle, Paperclip, Plus, Send, X } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { SessionExpiredError } from '@/app/data';
import { navigate } from '@/app/router';
import { submitSupportRequest, useSupportForm, validateSupportFiles } from '@/app/support-data';
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes';
import { capitalizeWords } from '@/lib/format';
import { PageError, PageHeader, PageSkeleton } from '@/components/page';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { SupportField, SupportFormData } from '@/lib/parse/support';
import { cn } from '@/lib/utils';

const SELECT_CLASS =
  'h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring dark:bg-input/30';
const TEXTAREA_CLASS =
  'min-h-28 w-full min-w-0 resize-y rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring md:text-sm dark:bg-input/30';

function FieldControl({
  field,
  value,
  onChange,
}: {
  field: SupportField;
  value: string;
  onChange: (value: string) => void;
}) {
  const common = {
    id: field.id,
    name: field.name,
    required: field.required,
    disabled: field.disabled,
    'aria-required': field.required || undefined,
  };
  if (field.type === 'select') {
    return (
      <select
        {...common}
        className={SELECT_CLASS}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {field.options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === 'textarea') {
    return (
      <textarea
        {...common}
        className={TEXTAREA_CLASS}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={field.placeholder}
        maxLength={field.maxLength}
        rows={5}
      />
    );
  }
  return (
    <Input
      {...common}
      type={field.type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={field.placeholder}
      maxLength={field.maxLength}
    />
  );
}

function SupportRequestForm({ form }: { form: SupportFormData }) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(form.fields.map((field) => [field.name, field.value] as const)),
  );
  const [files, setFiles] = useState<File[]>([]);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [serverError, setServerError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  useUnsavedChanges(dirty);

  const identity = form.fields.filter((field) => field.disabled);
  const hidden = form.fields.filter((field) => field.type === 'hidden' && !field.disabled);
  const visible = form.fields.filter((field) => field.type !== 'hidden' && !field.disabled);

  const setValue = (name: string, value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
    setDirty(true);
  };

  const addFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    const errors: string[] = [];
    const accepted: File[] = [];
    for (const file of selected) {
      const invalid = validateSupportFiles([file], form);
      if (invalid.length) errors.push(...invalid);
      else accepted.push(file);
    }
    setFileErrors(errors);
    if (accepted.length > 0) setDirty(true);
    setFiles((current) => {
      const seen = new Set(current.map((file) => `${file.name}:${file.size}:${file.lastModified}`));
      return [
        ...current,
        ...accepted.filter((file) => {
          const key = `${file.name}:${file.size}:${file.lastModified}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }),
      ];
    });
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const missing = visible
      .filter((field) => field.required && !(values[field.name] ?? '').trim())
      .map((field) => `Le champ « ${field.label} » est obligatoire.`);
    if (missing.length > 0) {
      setValidationErrors(missing);
      const first = visible.find((field) => field.required && !(values[field.name] ?? '').trim());
      if (first?.id) document.getElementById(first.id)?.focus();
      return;
    }
    const sizeErrors = validateSupportFiles(files, form);
    if (sizeErrors.length > 0) {
      setFileErrors(sizeErrors);
      return;
    }

    setValidationErrors([]);
    setServerError(undefined);
    setSubmitting(true);
    try {
      const result = await submitSupportRequest(form, { values, files });
      await queryClient.invalidateQueries({ queryKey: ['page', '/demandes-de-support'] });
      setDirty(false);
      toast.success(result.message);
      navigate(result.href || '/demandes-de-support', { force: true });
    } catch (error) {
      if (error instanceof SessionExpiredError) return;
      const message = error instanceof Error ? error.message : String(error);
      setServerError(message);
      toast.error('La demande n’a pas pu être envoyée.');
    } finally {
      setSubmitting(false);
    }
  };

  const requirements = [
    form.files.extensions.length > 0 && `Formats : ${form.files.extensions.map((extension) => `.${extension}`).join(', ')}`,
    form.files.maxSizeMb !== undefined && `${form.files.maxSizeMb} Mo maximum par fichier`,
  ].filter(Boolean) as string[];

  return (
    <>
      <PageHeader
        title="Nouvelle demande"
        description="Décrivez votre besoin ; l’identité est reprise depuis votre compte César."
        actions={
          <Button variant="outline" asChild>
            <a href={form.cancelHref}>Annuler</a>
          </Button>
        }
      />

      {form.intro && (
        <Alert>
          <Info />
          <AlertTitle>Avant d’envoyer votre demande</AlertTitle>
          <AlertDescription className="whitespace-pre-line">{form.intro}</AlertDescription>
        </Alert>
      )}

      {serverError && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertTitle>La demande n’a pas pu être envoyée</AlertTitle>
          <AlertDescription className="whitespace-pre-line">{serverError}</AlertDescription>
        </Alert>
      )}

      {validationErrors.length > 0 && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertTitle>Formulaire incomplet</AlertTitle>
          <AlertDescription>
            <ul className="list-inside list-disc">
              {validationErrors.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <form onSubmit={submit} noValidate className="flex flex-col gap-6">
        {hidden.map((field) => (
          <input key={field.name} type="hidden" name={field.name} value={values[field.name] ?? field.value} readOnly />
        ))}

        {identity.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Identité</CardTitle>
              <CardDescription>Reprise automatiquement depuis votre compte, non modifiable.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {identity.map((field) => (
                  <div key={field.name} className="flex flex-col gap-1.5">
                    <label htmlFor={field.id} className="text-sm font-medium">
                      {field.label}
                    </label>
                    <Input
                      id={field.id}
                      value={/nom|prénom/i.test(field.label) ? capitalizeWords(field.value) : field.value}
                      disabled
                      readOnly
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Votre demande</CardTitle>
            <CardDescription>Les champs marqués comme obligatoires doivent être renseignés.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {visible.map((field) => (
              <div key={field.name} className={cn('flex flex-col gap-1.5', field.type === 'textarea' && 'sm:col-span-2')}>
                <label htmlFor={field.id} className="text-sm font-medium">
                  {field.label}
                  {field.required && (
                    <span className="ml-1 text-destructive" aria-hidden>
                      *
                    </span>
                  )}
                </label>
                <FieldControl field={field} value={values[field.name] ?? ''} onChange={(value) => setValue(field.name, value)} />
                {field.required && <span className="sr-only">Champ obligatoire</span>}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{form.files.label}</CardTitle>
            {form.files.help && <CardDescription>{form.files.help}</CardDescription>}
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <fieldset className="flex flex-col gap-3">
              <legend className="sr-only">{form.files.label}</legend>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}>
                  <Plus /> Ajouter des fichiers
                </Button>
                <input
                  ref={fileInput}
                  type="file"
                  multiple
                  tabIndex={-1}
                  className="sr-only"
                  aria-label="Ajouter des fichiers à la demande"
                  accept={form.files.extensions.map((extension) => `.${extension}`).join(',')}
                  onChange={addFiles}
                />
                {requirements.length > 0 && <span className="text-xs text-muted-foreground">{requirements.join(' · ')}</span>}
              </div>

              {fileErrors.length > 0 && (
                <Alert variant="destructive">
                  <CircleAlert />
                  <AlertTitle>Fichier refusé</AlertTitle>
                  <AlertDescription>
                    <ul className="list-inside list-disc">
                      {fileErrors.map((message) => (
                        <li key={message}>{message}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              {files.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aucun fichier sélectionné.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {files.map((file, index) => (
                    <li key={`${file.name}:${file.size}:${file.lastModified}`} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                      <Paperclip className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="min-w-0 flex-1 truncate">{file.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {file.size >= 1024 * 1024 ? `${(file.size / (1024 * 1024)).toFixed(1)} Mo` : `${Math.max(1, Math.round(file.size / 1024))} Ko`}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Retirer ${file.name}`}
                        onClick={() => {
                          setFiles((current) => current.filter((_, position) => position !== index));
                          setDirty(true);
                        }}
                      >
                        <X />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </fieldset>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="outline" asChild>
            <a href={form.cancelHref}>Annuler</a>
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? <LoaderCircle className="motion-safe:animate-spin" /> : <Send />}
            {submitting ? 'Envoi…' : form.submitLabel}
          </Button>
        </div>
      </form>
    </>
  );
}

export function SupportNewPage() {
  const form = useSupportForm();
  if (form.isPending) return <PageSkeleton variant="cards" />;
  if (form.isError) return <PageError error={form.error} onRetry={() => form.refetch()} />;
  return <SupportRequestForm form={form.data} />;
}
