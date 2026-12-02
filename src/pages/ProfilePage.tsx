import {
  Check,
  ClipboardList,
  Copy,
  Eye,
  EyeOff,
  LoaderCircle,
  Mail,
  Phone,
  RotateCcw,
  RotateCw,
  Save,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import { useLocation } from '@/app/router';
import { useShell } from '@/app/shell-context';
import {
  refreshProfilePage,
  submitProfileForm,
  uploadProfilePicture,
  useProfilePage,
  type ProfileFormValue,
} from '@/app/profile-data';
import { PageError, PageHeader, PageSkeleton } from '@/components/page';
import { StatusBadge } from '@/components/status-badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatPhone, initials, plural } from '@/lib/format';
import {
  formFields,
  type ProfileFieldKind,
  type ProfileForm,
  type ProfileFormField,
  type ProfileFormNode,
  type ProfileIdentity,
  type ProfilePageKind,
  type ProfileTab,
  type WifiSecret,
} from '@/lib/parse/profile';
import { cn } from '@/lib/utils';

const DESCRIPTIONS: Record<ProfilePageKind, string> = {
  profil: 'Vos coordonnées et la personne à prévenir en cas d’urgence',
  preferences: 'Barre latérale et notifications',
  outils: 'Votre accès WiFi et les services mis à votre disposition',
  'mot-de-passe': 'Choisissez un nouveau mot de passe',
  demandes: 'Suivi des changements demandés sur votre profil',
};

/** Largeur d'origine (Bootstrap, 12 colonnes) → grille de formulaire responsive. */
const FIELD_SPAN: Record<number, string> = {
  12: 'sm:col-span-12',
  6: 'sm:col-span-12 lg:col-span-6',
  4: 'sm:col-span-6 lg:col-span-4',
  3: 'sm:col-span-6 lg:col-span-3',
};

const SELECT_CLASS =
  'h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30';

const TEXTAREA_CLASS =
  'min-h-20 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30';

function ProfileTabs({ tabs }: { tabs: ProfileTab[] }) {
  if (tabs.length === 0) return null;
  return (
    <nav
      aria-label="Sections du profil"
      className="inline-flex h-9 w-fit max-w-full items-center overflow-x-auto rounded-lg bg-muted p-[3px] text-muted-foreground"
    >
      {tabs.map((tab) => (
        <a
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? 'page' : undefined}
          className={cn(
            'inline-flex h-[calc(100%-1px)] items-center rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors hover:text-foreground',
            tab.active && 'bg-background text-foreground shadow-sm dark:border dark:border-input dark:bg-input/30',
          )}
        >
          {tab.label}
        </a>
      ))}
    </nav>
  );
}

function initialValues(form: ProfileForm): Record<string, ProfileFormValue> {
  const values: Record<string, ProfileFormValue> = {};
  for (const field of formFields(form)) {
    if (field.kind === 'checkbox') values[field.name] = field.checked;
    else if (field.kind === 'radio') {
      if (field.checked) values[field.name] = field.value;
    } else if (field.kind === 'file') values[field.name] = undefined;
    else if (field.kind === 'select' && field.multiple) {
      values[field.name] = (field.options ?? []).filter((option) => option.selected).map((option) => option.value);
    } else values[field.name] = field.value;
  }
  return values;
}

function RequiredMark({ required }: { required: boolean }) {
  return required ? (
    <>
      {' '}
      <span aria-hidden className="text-destructive">
        *
      </span>
      <span className="sr-only">(obligatoire)</span>
    </>
  ) : null;
}

function FieldLabel({ field }: { field: ProfileFormField }) {
  return (
    <label htmlFor={field.id} className="mb-1.5 block text-sm font-medium">
      {field.label}
      <RequiredMark required={field.required} />
    </label>
  );
}

function FieldControl({
  field,
  value,
  revealed,
  onReveal,
  onChange,
}: {
  field: ProfileFormField;
  value: ProfileFormValue;
  revealed: boolean;
  onReveal: () => void;
  onChange: (value: ProfileFormValue) => void;
}) {
  if (field.kind === 'checkbox' || field.kind === 'radio') {
    return (
      <label className="flex min-w-0 items-start gap-2 text-sm">
        <input
          id={field.id}
          name={field.name}
          type={field.kind}
          value={field.kind === 'radio' ? field.value : undefined}
          checked={field.kind === 'checkbox' ? value === true : value === field.value}
          disabled={field.disabled}
          required={field.required}
          onChange={(event) =>
            onChange(
              field.kind === 'checkbox'
                ? event.currentTarget.checked
                : event.currentTarget.checked
                  ? field.value
                  : undefined,
            )
          }
          className="mt-0.5 size-4 shrink-0 rounded border-input accent-primary disabled:cursor-not-allowed disabled:opacity-50"
        />
        <span className="min-w-0 break-words">
          {field.label}
          <RequiredMark required={field.required} />
        </span>
      </label>
    );
  }

  if (field.kind === 'select') {
    return (
      <>
        <FieldLabel field={field} />
        <select
          id={field.id}
          name={field.name}
          multiple={field.multiple}
          required={field.required}
          disabled={field.disabled}
          value={
            field.multiple
              ? Array.isArray(value)
                ? value
                : []
              : typeof value === 'string'
                ? value
                : ''
          }
          onChange={(event) =>
            onChange(
              field.multiple
                ? Array.from(event.currentTarget.selectedOptions, (option) => option.value)
                : event.currentTarget.value,
            )
          }
          className={cn(SELECT_CLASS, field.multiple && 'h-auto py-1')}
        >
          {(field.options ?? []).map((option, index) => (
            <option
              key={`${option.value}-${index}`}
              value={option.value}
              disabled={option.disabled}
            >
              {option.label || option.value || '—'}
            </option>
          ))}
        </select>
      </>
    );
  }

  if (field.kind === 'textarea') {
    return (
      <>
        <FieldLabel field={field} />
        <textarea
          id={field.id}
          name={field.name}
          value={typeof value === 'string' ? value : ''}
          placeholder={field.placeholder}
          required={field.required}
          readOnly={field.readonly}
          disabled={field.disabled}
          maxLength={field.maxLength}
          rows={field.rows ?? 4}
          onChange={(event) => onChange(event.currentTarget.value)}
          className={TEXTAREA_CLASS}
        />
      </>
    );
  }

  if (field.kind === 'file') {
    return (
      <>
        <FieldLabel field={field} />
        <Input
          id={field.id}
          name={field.name}
          type="file"
          accept={field.accept}
          disabled={field.disabled}
          required={field.required}
          onChange={(event) => onChange(event.currentTarget.files?.[0])}
        />
      </>
    );
  }

  const isPassword = field.kind === 'password';
  return (
    <>
      <FieldLabel field={field} />
      <div className="relative">
        <Input
          id={field.id}
          name={field.name}
          type={isPassword && revealed ? 'text' : (field.kind as Extract<ProfileFieldKind, 'text' | 'email' | 'tel' | 'url' | 'password' | 'number' | 'date' | 'time'>)}
          value={typeof value === 'string' ? value : ''}
          placeholder={field.placeholder}
          pattern={field.pattern}
          required={field.required}
          readOnly={field.readonly}
          disabled={field.disabled}
          minLength={field.minLength}
          maxLength={field.maxLength}
          min={field.min}
          max={field.max}
          step={field.step}
          autoComplete={field.autocomplete}
          className={cn(isPassword && 'pr-10')}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
        {isPassword && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute top-1/2 right-1 -translate-y-1/2"
            aria-label={revealed ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            aria-pressed={revealed}
            onClick={onReveal}
          >
            {revealed ? <EyeOff /> : <Eye />}
          </Button>
        )}
      </div>
    </>
  );
}

function FormNodes({
  nodes,
  values,
  revealed,
  onChange,
  onReveal,
}: {
  nodes: ProfileFormNode[];
  values: Record<string, ProfileFormValue>;
  revealed: Record<string, boolean>;
  onChange: (name: string, value: ProfileFormValue) => void;
  onReveal: (name: string) => void;
}) {
  return (
    <>
      {nodes.map((node, index) =>
        node.kind === 'group' ? (
          <fieldset key={`group-${index}`} className="col-span-full min-w-0 space-y-3">
            {node.legend && <legend className="mb-1 text-sm font-semibold">{node.legend}</legend>}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <FormNodes
                nodes={node.nodes}
                values={values}
                revealed={revealed}
                onChange={onChange}
                onReveal={onReveal}
              />
            </div>
          </fieldset>
        ) : (
          <div
            key={`${node.field.name}-${index}`}
            className={cn(
              'min-w-0',
              FIELD_SPAN[
                node.field.width >= 10 ? 12 : node.field.width >= 6 ? 6 : node.field.width >= 4 ? 4 : 3
              ],
            )}
          >
            <FieldControl
              field={node.field}
              value={values[node.field.name]}
              revealed={Boolean(revealed[node.field.id])}
              onReveal={() => onReveal(node.field.id)}
              onChange={(value) => onChange(node.field.name, value)}
            />
          </div>
        ),
      )}
    </>
  );
}

function ProfileFormBody({ form, pathname }: { form: ProfileForm; pathname: string }) {
  const [values, setValues] = useState(() => initialValues(form));
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    setSuccess(undefined);
    try {
      const message = await submitProfileForm(form, values);
      setSuccess(message);
      toast.success(message);
      if (formFields(form).some((field) => field.kind === 'password')) {
        setValues((previous) => {
          const next = { ...previous };
          for (const field of formFields(form)) if (field.kind === 'password') next[field.name] = '';
          return next;
        });
      }
      await refreshProfilePage(pathname);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      setError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit} aria-busy={pending}>
      {form.hidden.map((field, index) => (
        <input key={`${field.name}-${index}`} type="hidden" name={field.name} value={field.value} />
      ))}
      {form.notes.length > 0 && (
        <div className="space-y-1 rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">
          {form.notes.map((note, index) => (
            <p key={`${index}-${note}`}>{note}</p>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <FormNodes
          nodes={form.nodes}
          values={values}
          revealed={revealed}
          onChange={(name, value) => setValues((previous) => ({ ...previous, [name]: value }))}
          onReveal={(id) => setRevealed((previous) => ({ ...previous, [id]: !previous[id] }))}
        />
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertTitle>Modification refusée</AlertTitle>
          <AlertDescription>
            <p className="whitespace-pre-line">{error}</p>
          </AlertDescription>
        </Alert>
      )}
      {success && (
        <Alert>
          <AlertTitle>Modifications enregistrées</AlertTitle>
          <AlertDescription>
            <p>{success}</p>
          </AlertDescription>
        </Alert>
      )}
      <div className="flex justify-center pt-1">
        <Button type="submit" disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" /> : <Save />}
          {form.submitLabel}
        </Button>
      </div>
    </form>
  );
}

function SecretRow({ secret }: { secret: WifiSecret }) {
  const [revealed, setRevealed] = useState(false);
  const display = secret.masked && !revealed ? '••••••••' : secret.value;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(secret.value);
      toast.success(`${secret.label} copié.`);
    } catch {
      toast.error('Copie impossible dans ce navigateur.');
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-1.5 text-sm">
      <strong>{secret.label} :</strong>
      <code className="min-w-0 break-all">{display}</code>
      {secret.masked && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          title={revealed ? 'Masquer' : 'Afficher'}
          aria-label={revealed ? `Masquer ${secret.label}` : `Afficher ${secret.label}`}
          aria-pressed={revealed}
          onClick={() => setRevealed((value) => !value)}
        >
          {revealed ? <EyeOff /> : <Eye />}
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        title="Copier"
        aria-label={`Copier ${secret.label}`}
        onClick={copy}
      >
        <Copy />
      </Button>
    </li>
  );
}

const CROP_SIZE = 512;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

interface CropTransform {
  /** Rotation par pas de 90°. */
  angle: number;
  zoom: number;
  /** Décalage du centre de l'image dans le carré de recadrage, en pixels de sortie. */
  x: number;
  y: number;
}

function rotatedExtent(image: HTMLImageElement, angle: number): { width: number; height: number } {
  const normalized = ((angle % 360) + 360) % 360;
  return normalized % 180 !== 0
    ? { width: image.naturalHeight, height: image.naturalWidth }
    : { width: image.naturalWidth, height: image.naturalHeight };
}

function cropScale(image: HTMLImageElement, angle: number, zoom: number): number {
  const extent = rotatedExtent(image, angle);
  return (CROP_SIZE / Math.min(extent.width, extent.height)) * zoom;
}

/** Empêche de laisser un bord blanc dans le carré recadré. */
function clampCropOffset(image: HTMLImageElement, angle: number, zoom: number, x: number, y: number): { x: number; y: number } {
  const extent = rotatedExtent(image, angle);
  const scale = cropScale(image, angle, zoom);
  const maxX = Math.max(0, (extent.width * scale - CROP_SIZE) / 2);
  const maxY = Math.max(0, (extent.height * scale - CROP_SIZE) / 2);
  return { x: Math.min(maxX, Math.max(-maxX, x)), y: Math.min(maxY, Math.max(-maxY, y)) };
}

function drawCrop(canvas: HTMLCanvasElement, image: HTMLImageElement, transform: CropTransform): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  const scale = cropScale(image, transform.angle, transform.zoom);
  context.clearRect(0, 0, CROP_SIZE, CROP_SIZE);
  context.save();
  context.translate(CROP_SIZE / 2 + transform.x, CROP_SIZE / 2 + transform.y);
  context.rotate((transform.angle * Math.PI) / 180);
  context.imageSmoothingQuality = 'high';
  context.drawImage(
    image,
    (-image.naturalWidth * scale) / 2,
    (-image.naturalHeight * scale) / 2,
    image.naturalWidth * scale,
    image.naturalHeight * scale,
  );
  context.restore();
}

/** Produit exactement le carré 512 px affiché dans l'aperçu. */
async function cropJpeg(image: HTMLImageElement, transform: CropTransform): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = CROP_SIZE;
  canvas.height = CROP_SIZE;
  drawCrop(canvas, image, transform);
  const encoded = Promise.withResolvers<Blob | null>();
  canvas.toBlob(encoded.resolve, 'image/jpeg', 0.9);
  const blob = await encoded.promise;
  if (!blob) throw new Error('Retouche de la photo impossible.');
  return new File([blob], 'profile-picture.jpeg', { type: 'image/jpeg' });
}

function CropDialog({
  file,
  onCancel,
  onConfirm,
}: {
  file: File;
  onCancel: () => void;
  onConfirm: (cropped: File) => void;
}) {
  const [image, setImage] = useState<HTMLImageElement>();
  const [transform, setTransform] = useState<CropTransform>({ angle: 0, zoom: 1, x: 0, y: 0 });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ pointerId: number; x: number; y: number; offsetX: number; offsetY: number } | null>(null);

  // Chargement de l'image choisie ; l'URL temporaire est libérée à la fermeture.
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const loaded = Promise.withResolvers<HTMLImageElement>();
    const element = new Image();
    element.onload = () => loaded.resolve(element);
    element.onerror = () => loaded.reject(new Error('Image illisible.'));
    element.src = url;
    let active = true;
    loaded.promise
      .then((loadedImage) => {
        if (!active) return;
        setImage(loadedImage);
        setTransform({ angle: 0, zoom: 1, x: 0, y: 0 });
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : String(cause));
      });
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    if (canvas.current && image) drawCrop(canvas.current, image, transform);
  }, [image, transform]);

  // Un zoom ou une rotation peut sortir du cadre : on ramène l'image dans ses limites.
  useEffect(() => {
    if (!image) return;
    setTransform((previous) => {
      const offset = clampCropOffset(image, previous.angle, previous.zoom, previous.x, previous.y);
      return offset.x === previous.x && offset.y === previous.y ? previous : { ...previous, ...offset };
    });
  }, [image, transform.angle, transform.zoom]);

  const rotate = (delta: number) => {
    if (!image) return;
    setTransform((previous) => {
      const angle = (((previous.angle + delta) % 360) + 360) % 360;
      const offset = clampCropOffset(image, angle, previous.zoom, previous.x, previous.y);
      return { ...previous, angle, ...offset };
    });
  };

  const startDrag = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!image) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      offsetX: transform.x,
      offsetY: transform.y,
    };
  };

  const moveDrag = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId || !image) return;
    const scale = CROP_SIZE / event.currentTarget.getBoundingClientRect().width;
    const offset = clampCropOffset(
      image,
      transform.angle,
      transform.zoom,
      active.offsetX + (event.clientX - active.x) * scale,
      active.offsetY + (event.clientY - active.y) * scale,
    );
    setTransform((previous) => ({ ...previous, ...offset }));
  };

  const endDrag = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const confirm = async () => {
    if (!image) return;
    setPending(true);
    setError(undefined);
    try {
      onConfirm(await cropJpeg(image, transform));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Recadrer la photo</DialogTitle>
          <DialogDescription>
            Glissez l’image pour la positionner, zoomez et tournez-la. Le carré de l’aperçu devient votre photo de
            profil.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4">
          <div className="relative aspect-square w-full max-w-64 overflow-hidden rounded-full border bg-muted">
            <canvas
              ref={canvas}
              width={CROP_SIZE}
              height={CROP_SIZE}
              role="img"
              tabIndex={image ? 0 : -1}
              aria-label="Aperçu de la photo recadrée. Utilisez les flèches pour déplacer l’image."
              className="size-full cursor-grab touch-none active:cursor-grabbing"
              onPointerDown={startDrag}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onKeyDown={(event) => {
                if (!image || !['ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp'].includes(event.key)) return;
                event.preventDefault();
                const step = event.shiftKey ? 40 : 16;
                const delta =
                  event.key === 'ArrowLeft'
                    ? { x: -step, y: 0 }
                    : event.key === 'ArrowRight'
                      ? { x: step, y: 0 }
                      : event.key === 'ArrowUp'
                        ? { x: 0, y: -step }
                        : { x: 0, y: step };
                setTransform((previous) => ({
                  ...previous,
                  ...clampCropOffset(image, previous.angle, previous.zoom, previous.x + delta.x, previous.y + delta.y),
                }));
              }}
            />
            {!image && !error && (
              <span className="absolute inset-0 grid place-items-center">
                <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-hidden />
              </span>
            )}
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertTitle>Photo inutilisable</AlertTitle>
              <AlertDescription>
                <p>{error}</p>
              </AlertDescription>
            </Alert>
          )}

          <div className="w-full space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="profile-crop-zoom" className="text-sm font-medium">
                Zoom
              </label>
              <output htmlFor="profile-crop-zoom" className="text-sm tabular-nums text-muted-foreground">
                {Math.round(transform.zoom * 100)} %
              </output>
            </div>
            <div className="flex items-center gap-2">
              <ZoomOut className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <input
                id="profile-crop-zoom"
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.01}
                value={transform.zoom}
                disabled={!image}
                aria-valuetext={`${Math.round(transform.zoom * 100)} %`}
                onChange={(event) => {
                  const zoom = Number(event.currentTarget.value);
                  setTransform((previous) => ({ ...previous, zoom }));
                }}
                className="w-full accent-primary"
              />
              <ZoomIn className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={!image} onClick={() => rotate(-90)}>
              <RotateCcw /> Pivoter à gauche
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={!image} onClick={() => rotate(90)}>
              <RotateCw /> Pivoter à droite
            </Button>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>
            Annuler
          </Button>
          <Button type="button" disabled={!image || pending} onClick={() => void confirm()}>
            {pending ? <LoaderCircle className="animate-spin" /> : <Check />}
            Valider
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function IdentityCard({ identity, onUploaded }: { identity: ProfileIdentity; onUploaded: () => void }) {
  const shell = useShell();
  const avatar = identity.avatar ?? shell.avatar;
  const [uploading, setUploading] = useState(false);
  const [cropFile, setCropFile] = useState<File>();
  const input = useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const message = await uploadProfilePicture(file, identity.fileUserId);
      toast.success(message);
      onUploaded();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <Card className="h-fit">
        <CardContent className="flex flex-col items-center gap-3 pt-6 text-center">
          <button
            type="button"
            title="Changer la photo de profil"
            aria-label="Changer la photo de profil"
            disabled={uploading}
            onClick={() => input.current?.click()}
            className="relative rounded-full transition-opacity focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none disabled:opacity-70"
          >
            <Avatar className="size-28">
              <AvatarImage src={avatar} alt="" className="object-cover" />
              <AvatarFallback className="text-2xl font-medium">{initials(identity.name)}</AvatarFallback>
            </Avatar>
            {uploading && (
              <span className="absolute inset-0 grid place-items-center rounded-full bg-background/70">
                <LoaderCircle className="size-6 animate-spin" aria-hidden />
              </span>
            )}
          </button>
          <input
            ref={input}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) setCropFile(file);
            }}
          />
          <p className="max-w-full text-lg font-semibold break-words">{identity.name}</p>
          <div className="flex w-full min-w-0 flex-col items-center gap-1.5 text-sm text-muted-foreground">
            {identity.email && (
              <a
                href={`mailto:${identity.email}`}
                className="inline-flex max-w-full items-center gap-2 hover:text-foreground"
              >
                <Mail className="size-4 shrink-0" aria-hidden />
                <span className="truncate">{identity.email}</span>
              </a>
            )}
            {identity.phone && (
              <a
                href={`tel:${identity.phone.replace(/[^\d+]/g, '')}`}
                className="inline-flex items-center gap-2 hover:text-foreground"
              >
                <Phone className="size-4 shrink-0" aria-hidden />
                {formatPhone(identity.phone)}
              </a>
            )}
          </div>
        </CardContent>
      </Card>
      {cropFile && (
        <CropDialog
          file={cropFile}
          onCancel={() => setCropFile(undefined)}
          onConfirm={(cropped) => {
            setCropFile(undefined);
            void upload(cropped);
          }}
        />
      )}
    </>
  );
}

export function ProfilePage() {
  const { href } = useLocation();
  const pathname = href.split('?')[0] ?? href;
  const page = useProfilePage(pathname);
  if (page.isPending) return <PageSkeleton variant="cards" />;
  if (page.isError) return <PageError error={page.error} onRetry={() => page.refetch()} />;
  const data = page.data;

  return (
    <>
      <PageHeader title={data.title} description={DESCRIPTIONS[data.kind]} />
      <ProfileTabs tabs={data.tabs} />

      {data.kind === 'profil' && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
          <IdentityCard identity={data.identity} onUploaded={() => void page.refetch()} />
          <Card className="min-w-0">
            <CardContent className="pt-6">
              <ProfileFormBody key={`profil-${pathname}`} form={data.form} pathname={pathname} />
            </CardContent>
          </Card>
        </div>
      )}

      {data.kind === 'preferences' && (
        <Card className="min-w-0">
          <CardContent className="pt-6">
            <ProfileFormBody key={`preferences-${pathname}`} form={data.form} pathname={pathname} />
          </CardContent>
        </Card>
      )}

      {data.kind === 'mot-de-passe' && (
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Modification du mot de passe</CardTitle>
          </CardHeader>
          <CardContent>
            <ProfileFormBody key={`mot-de-passe-${pathname}`} form={data.form} pathname={pathname} />
          </CardContent>
        </Card>
      )}

      {data.kind === 'outils' && (
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Mon accès WiFi</CardTitle>
            </CardHeader>
            <CardContent>
              {data.wifi.length > 0 ? (
                <ul className="flex flex-col gap-2">
                  {data.wifi.map((secret) => (
                    <SecretRow key={secret.label} secret={secret} />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Aucun accès WiFi renseigné.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Mes outils</CardTitle>
            </CardHeader>
            <CardContent>
              {data.tools.length > 0 ? (
                <ul className="flex flex-col gap-2 text-sm">
                  {data.tools.map((tool) => (
                    <li key={`${tool.label}-${tool.href ?? tool.value ?? ''}`} className="min-w-0 break-words">
                      {tool.label}{' '}
                      {tool.href ? (
                        <a
                          href={tool.href}
                          className="underline underline-offset-4 hover:text-primary"
                          {...(tool.href.startsWith('http')
                            ? { target: '_blank', rel: 'noopener noreferrer' }
                            : {})}
                        >
                          {tool.value ?? tool.href}
                        </a>
                      ) : (
                        tool.value && <strong>{tool.value}</strong>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Aucun outil renseigné.</p>
              )}
            </CardContent>
          </Card>

          {data.assistance && (
            <Card>
              <CardHeader>
                <CardTitle>Besoin d’assistance ?</CardTitle>
              </CardHeader>
              <CardContent className="text-sm">
                <p className="break-words">
                  {data.assistance.text}{' '}
                  <a
                    href={data.assistance.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4 hover:text-primary"
                  >
                    {data.assistance.href}
                  </a>
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {data.kind === 'demandes' && (
        <Card>
          <CardHeader>
            <CardTitle>Demandes de changement de profil</CardTitle>
            <CardDescription>
              {data.count !== undefined ? `${plural(data.count, 'résultat')}` : 'Historique de vos demandes'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.rows.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ClipboardList aria-hidden />
                  </EmptyMedia>
                  <EmptyTitle>Aucune demande</EmptyTitle>
                  <EmptyDescription>{data.emptyMessage ?? 'Aucune demande de changement de profil.'}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    {data.headers.map((header) => (
                      <TableHead key={header}>{header}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.rows.map((row, rowIndex) => (
                    <TableRow key={rowIndex}>
                      {row.cells.map((cell, cellIndex) => (
                        <TableCell key={`${rowIndex}-${cellIndex}`} className="align-middle">
                          {cell.tone ? (
                            <StatusBadge tone={cell.tone}>{cell.value}</StatusBadge>
                          ) : cell.href ? (
                            <a
                              href={cell.href}
                              className="font-medium underline underline-offset-4 hover:text-primary"
                            >
                              {cell.linkLabel ?? cell.value}
                            </a>
                          ) : (
                            cell.value
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
