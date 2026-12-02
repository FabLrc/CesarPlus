import { ArrowDownUp, CircleHelp, LifeBuoy, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { navigate } from '@/app/router';
import { useSupportRequests } from '@/app/support-data';
import { PageError, PageHeader, PageSkeleton } from '@/components/page';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { plural } from '@/lib/format';
import type { SupportColumn, SupportRequestRow } from '@/lib/parse/support';
import { cn } from '@/lib/utils';

const SELECT_CLASS =
  'h-9 min-w-0 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30';

type SortOrder = 'default' | 'recent' | 'oldest' | 'az' | 'za';

function RowCell({ column, row, typeLabels }: { column: SupportColumn; row: SupportRequestRow; typeLabels: Map<string, string> }) {
  const value = row.cells[Number(column.key.slice(4))] ?? '';
  if (column.kind === 'subject') {
    return row.href ? (
      // Le clic sur la ligne est géré par la délégation ; le lien explicite garde le clavier et le menu contextuel.
      <a href={row.href} className="font-medium hover:underline">
        {value || row.subject}
      </a>
    ) : (
      <span className="font-medium">{value || row.subject}</span>
    );
  }
  if (column.kind === 'type') {
    return <span className="text-muted-foreground">{row.type ? (typeLabels.get(row.type) ?? row.type) : value}</span>;
  }
  if (column.kind === 'status') {
    return value ? (
      <Badge variant="secondary" className="whitespace-normal">
        {value}
      </Badge>
    ) : null;
  }
  return <span className={cn(column.kind === 'date' && 'tabular-nums text-muted-foreground')}>{value}</span>;
}

function SupportEmpty({
  note,
  filtered,
  hasRows,
}: {
  note?: string;
  filtered: boolean;
  hasRows: boolean;
}) {
  return (
    <Card className="py-0">
      <Empty className="py-12">
        <EmptyMedia variant="icon">
          <CircleHelp />
        </EmptyMedia>
        <EmptyHeader>
          <EmptyTitle>{filtered ? 'Aucune demande correspondante' : 'Aucune demande affichée'}</EmptyTitle>
          <EmptyDescription>
            {filtered
              ? 'Aucune demande ne correspond à la recherche ou au type sélectionné.'
              : note ??
                (hasRows
                  ? 'César a renvoyé des demandes dans une structure non reconnue.'
                  : 'Vous n’avez encore envoyé aucune demande de support.')}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <a href="/demandes-de-support/nouveau">
                <Plus /> Nouvelle demande
              </a>
            </Button>
          </div>
        </EmptyContent>
      </Empty>
    </Card>
  );
}

export function SupportPage() {
  const requests = useSupportRequests();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [sort, setSort] = useState<SortOrder>('default');

  const typeLabels = useMemo(
    () => new Map((requests.data?.types ?? []).map((option) => [option.value, option.label] as const)),
    [requests.data?.types],
  );

  const rows = useMemo(() => {
    if (!requests.data) return [];
    const needle = query.trim().toLowerCase();
    const selectedLabel = typeLabels.get(type)?.toLowerCase();
    const visible = requests.data.rows.filter((row) => {
      if (type && row.type !== type && !row.cells.some((cell) => cell.toLowerCase() === selectedLabel)) return false;
      if (!needle) return true;
      return row.cells.join(' ').toLowerCase().includes(needle) || (row.href ?? '').toLowerCase().includes(needle);
    });
    if (sort === 'recent' || sort === 'oldest') {
      const missing = sort === 'recent' ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY;
      visible.sort((a, b) => {
        const left = a.createdAt ?? missing;
        const right = b.createdAt ?? missing;
        return sort === 'recent' ? right - left : left - right;
      });
    } else if (sort === 'az' || sort === 'za') {
      visible.sort((a, b) => (sort === 'az' ? 1 : -1) * a.subject.localeCompare(b.subject, 'fr'));
    }
    return visible;
  }, [requests.data, query, type, sort, typeLabels]);

  if (requests.isPending) return <PageSkeleton variant="table" />;
  if (requests.isError) return <PageError error={requests.error} onRetry={() => requests.refetch()} />;

  const data = requests.data;
  const hasDate = data.rows.some((row) => row.createdAt !== undefined);
  const filtered = query.trim() !== '' || type !== '';
  const hasColumns = data.columns.length > 0;

  return (
    <>
      <PageHeader
        title={data.title}
        description={data.rows.length > 0 ? plural(data.rows.length, 'demande') : 'Suivez vos demandes et échangez avec le support'}
        actions={
          <Button asChild>
            <a href="/demandes-de-support/nouveau">
              <LifeBuoy /> Nouvelle demande
            </a>
          </Button>
        }
      />

      {data.rows.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative sm:max-w-sm sm:flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              aria-label="Rechercher une demande"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={data.searchPlaceholder || 'Rechercher…'}
              className="pl-8"
              pattern="^[^<>&]*$"
            />
          </div>
          {data.types.length > 0 && (
            <select
              aria-label="Filtrer par type de demande"
              className={SELECT_CLASS}
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              <option value="">Tous les types</option>
              {data.types.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
          {data.rows.length > 0 && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <ArrowDownUp className="size-4" aria-hidden />
              <span className="sr-only">Trier les demandes</span>
              <select
                aria-label="Trier les demandes"
                className={SELECT_CLASS}
                value={sort}
                onChange={(event) => setSort(event.target.value as SortOrder)}
              >
                <option value="default">Ordre d’origine</option>
                {hasDate && <option value="recent">Plus récentes</option>}
                {hasDate && <option value="oldest">Plus anciennes</option>}
                <option value="az">Objet A → Z</option>
                <option value="za">Objet Z → A</option>
              </select>
            </label>
          )}
          {filtered && data.rows.length > 0 && (
            <span className="text-xs text-muted-foreground sm:ml-auto">
              {rows.length} sur {data.rows.length} affichées
            </span>
          )}
        </div>
      )}

      {hasColumns && data.rows.length > 0 ? (
        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                {data.columns.map((column) => (
                  <TableHead key={column.key} className={cn(column.kind === 'subject' && 'min-w-56')}>
                    {column.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody className="reveal-list">
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={data.columns.length}>
                    <Empty className="py-10">
                      <EmptyHeader>
                        <EmptyTitle>Aucune demande correspondante</EmptyTitle>
                        <EmptyDescription>Aucune demande ne correspond à la recherche ou au type sélectionné.</EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className={cn(row.href && 'cursor-pointer')}
                    onClick={(event) => {
                      if (row.href && !(event.target as Element).closest('a')) navigate(row.href);
                    }}
                  >
                    {data.columns.map((column) => (
                      <TableCell key={column.key} className={cn(column.kind === 'subject' && 'max-w-md whitespace-normal')}>
                        <RowCell column={column} row={row} typeLabels={typeLabels} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <SupportEmpty note={data.note} filtered={filtered} hasRows={data.rows.length > 0} />
      )}
    </>
  );
}
