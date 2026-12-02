import { GraduationCap } from 'lucide-react';
import type { ReactNode } from 'react';
import { useGrades } from '@/app/data';
import { PageError, PageHeader, PageSkeleton } from '@/components/page';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { GradeAccordionItem, GradeBlock, GradeTable } from '@/lib/parse/grades';
import { cn } from '@/lib/utils';

function GradesTable({ table }: { table: GradeTable }) {
  return (
    <div className="overflow-x-auto">
      <Table>
        {table.caption && <caption className="py-2 text-sm text-muted-foreground">{table.caption}</caption>}
        {table.head.length > 0 && (
          <TableHeader>
            {table.head.map((row, rowIndex) => (
              <TableRow key={rowIndex}>
                {row.cells.map((cell, cellIndex) => (
                  <TableHead key={cellIndex} colSpan={cell.colspan} rowSpan={cell.rowspan} className="whitespace-normal">
                    {cell.href ? (
                      <a href={cell.href} className="hover:underline">
                        {cell.text}
                      </a>
                    ) : (
                      cell.text
                    )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
        )}
        <TableBody>
          {table.body.map((row, rowIndex) => (
            <TableRow key={rowIndex}>
              {row.cells.map((cell, cellIndex) =>
                cell.header ? (
                  <TableHead key={cellIndex} colSpan={cell.colspan} rowSpan={cell.rowspan} className="whitespace-normal">
                    {cell.text}
                  </TableHead>
                ) : (
                  <TableCell key={cellIndex} colSpan={cell.colspan} rowSpan={cell.rowspan} className="whitespace-normal">
                    {cell.href ? (
                      <a href={cell.href} className="hover:underline">
                        {cell.text}
                      </a>
                    ) : (
                      cell.text
                    )}
                  </TableCell>
                ),
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function AccordionItem({ item }: { item: GradeAccordionItem }) {
  return (
    <details open={item.open} className="group rounded-lg border bg-card [&+&]:mt-3">
      <summary className="cursor-pointer list-none px-4 py-3 font-medium marker:content-none hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-90">
            ▸
          </span>
          {item.title}
        </span>
      </summary>
      <div className="border-t px-4 py-3">
        <GradeBlocks blocks={item.blocks} />
      </div>
    </details>
  );
}

function headingTag(level: 1 | 2 | 3 | 4 | 5 | 6): 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' {
  return `h${level}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
}

function GradeBlockView({ block }: { block: GradeBlock }) {
  switch (block.kind) {
    case 'heading': {
      const Tag = headingTag(block.level);
      return <Tag className={block.level <= 2 ? 'text-lg font-semibold' : 'font-medium'}>{block.text}</Tag>;
    }
    case 'paragraph':
      return <p className="text-sm whitespace-pre-line text-muted-foreground">{block.text}</p>;
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag className={cn('space-y-1 pl-5 text-sm', block.ordered ? 'list-decimal' : 'list-disc')}>
          {block.items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </Tag>
      );
    }
    case 'table':
      return (
        <Card className="overflow-hidden py-0">
          <GradesTable table={block.table} />
        </Card>
      );
    case 'accordion':
      return (
        <div>
          {block.items.map((item, index) => (
            <AccordionItem key={index} item={item} />
          ))}
        </div>
      );
    case 'callout':
      return (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
          {block.text}
        </div>
      );
  }
}

function GradeBlocks({ blocks }: { blocks: GradeBlock[] }) {
  if (blocks.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {blocks.map((block, index) => (
        <GradeBlockView key={index} block={block} />
      ))}
    </div>
  );
}

function SummaryCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle as="div" className="text-xl font-semibold tabular-nums sm:text-2xl">
          {children}
        </CardTitle>
      </CardHeader>
    </Card>
  );
}

export function GradesPage() {
  const grades = useGrades();
  if (grades.isPending) return <PageSkeleton variant="cards" />;
  if (grades.isError) return <PageError error={grades.error} onRetry={() => grades.refetch()} />;

  const { title, emptyMessage, averages, selectors, blocks } = grades.data;
  const session = title.split(':').pop()?.trim();

  if (emptyMessage) {
    return (
      <>
        <PageHeader title="Mes notes" description={session ? `Session ${session}` : undefined} />
        <Card>
          <Empty className="py-20">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <GraduationCap />
              </EmptyMedia>
              <EmptyTitle>Aucune note publiée</EmptyTitle>
              <EmptyDescription>{emptyMessage}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Mes notes" description={session ? `Session ${session}` : undefined} />

      {selectors.length > 0 && (
        <Card>
          <CardContent className="grid gap-4 py-4 sm:grid-cols-2">
            {selectors.map((selector, index) => (
              <div key={index} className="min-w-0">
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{selector.label}</p>
                <p className="truncate text-sm font-medium" title={selector.value || undefined}>
                  {selector.value || 'Aucune sélection'}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {averages.length > 0 && (
        <div className={cn('grid gap-4', averages.length > 1 ? 'sm:grid-cols-2 xl:grid-cols-4' : '')}>
          {averages.map((average, index) => (
            <SummaryCard key={index} label={average.label}>
              {average.value}
            </SummaryCard>
          ))}
        </div>
      )}

      <GradeBlocks blocks={blocks} />
    </>
  );
}
