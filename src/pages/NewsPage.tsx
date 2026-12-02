import { ArrowLeft, CheckCircle2, Circle, TriangleAlert } from 'lucide-react';
import { useLocation } from '@/app/router';
import { useNewsPage } from '@/app/support-data';
import { PageError, PageHeader, PageSkeleton } from '@/components/page';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { NewsBlock, NewsListItem, RichNode } from '@/lib/parse/support';

function Rich({ nodes }: { nodes: RichNode[] }) {
  return (
    <>
      {nodes.map((node, index) => {
        if (node.kind === 'text') return <span key={index}>{node.text}</span>;
        if (node.kind === 'break') return <br key={index} />;
        if (node.kind === 'link') {
          return (
            <a
              key={index}
              href={node.href}
              target={node.external ? '_blank' : undefined}
              rel={node.external ? 'noopener noreferrer' : undefined}
              className="text-primary underline underline-offset-4 hover:text-primary/80"
            >
              <Rich nodes={node.children} />
            </a>
          );
        }
        const children = <Rich nodes={node.children} />;
        switch (node.kind) {
          case 'strong':
            return <strong key={index}>{children}</strong>;
          case 'em':
            return <em key={index}>{children}</em>;
          case 'underline':
            return (
              <span key={index} className="underline underline-offset-4">
                {children}
              </span>
            );
          case 'strike':
            return <s key={index}>{children}</s>;
          case 'code':
            return (
              <code key={index} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em]">
                {children}
              </code>
            );
          case 'mark':
            return (
              <mark key={index} className="rounded bg-brand/20 px-0.5 text-foreground">
                {children}
              </mark>
            );
          case 'sup':
            return <sup key={index}>{children}</sup>;
          case 'sub':
            return <sub key={index}>{children}</sub>;
          default:
            return <span key={index}>{children}</span>;
        }
      })}
    </>
  );
}

function ListItems({ items, ordered }: { items: NewsListItem[]; ordered: boolean }) {
  const List = ordered ? 'ol' : 'ul';
  return (
    <List className="flex list-none flex-col gap-1.5 p-0">
      {items.map((item, index) => (
        <li key={index} className="flex gap-2">
          <span className="mt-0.5 shrink-0 text-sm text-muted-foreground tabular-nums" aria-hidden>
            {ordered ? `${index + 1}.` : '•'}
          </span>
          <div className="min-w-0 flex-1">
            <Rich nodes={item.content} />
            {item.children.length > 0 && (
              <div className="mt-1.5 pl-4">
                <ListItems items={item.children} ordered={ordered} />
              </div>
            )}
          </div>
        </li>
      ))}
    </List>
  );
}

function Block({ block }: { block: NewsBlock }) {
  switch (block.type) {
    case 'paragraph':
      return (
        <p className="leading-relaxed">
          <Rich nodes={block.content} />
        </p>
      );
    case 'heading': {
      const className = 'mt-2 font-semibold tracking-tight';
      if (block.level === 2)
        return (
          <h2 className={`${className} text-xl`}>
            <Rich nodes={block.content} />
          </h2>
        );
      if (block.level === 3)
        return (
          <h3 className={`${className} text-lg`}>
            <Rich nodes={block.content} />
          </h3>
        );
      return (
        <h4 className={`${className} text-base`}>
          <Rich nodes={block.content} />
        </h4>
      );
    }
    case 'list':
      return (
        <div className="rounded-lg border bg-muted/30 p-4">
          <ListItems items={block.items} ordered={block.ordered} />
        </div>
      );
    case 'quote':
      return (
        <blockquote className="border-l-4 border-brand/60 pl-4 text-muted-foreground italic">
          <Rich nodes={block.content} />
          {block.caption && <footer className="mt-1 text-sm not-italic">— {block.caption}</footer>}
        </blockquote>
      );
    case 'image':
      return (
        <figure className="flex flex-col items-center gap-2">
          <img
            src={block.src}
            alt={block.alt}
            loading="lazy"
            className="max-h-[32rem] max-w-full rounded-lg border object-contain"
          />
          {block.caption && <figcaption className="text-center text-sm text-muted-foreground">{block.caption}</figcaption>}
        </figure>
      );
    case 'code':
      return (
        <pre className="overflow-x-auto rounded-lg border bg-muted p-4 text-sm">
          <code>{block.code}</code>
        </pre>
      );
    case 'table':
      return (
        <Table className="rounded-lg border">
          {block.withHeadings && block.rows[0] && (
            <TableHeader>
              <TableRow>
                {block.rows[0].map((cell, index) => (
                  <TableHead key={index}>
                    <Rich nodes={cell} />
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
          )}
          <TableBody>
            {block.rows.slice(block.withHeadings ? 1 : 0).map((row, rowIndex) => (
              <TableRow key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <TableCell key={cellIndex}>
                    <Rich nodes={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      );
    case 'checklist':
      return (
        <ul className="flex flex-col gap-2">
          {block.items.map((item, index) => (
            <li key={index} className="flex items-start gap-2">
              {item.checked ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
              ) : (
                <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              )}
              <span className={item.checked ? 'text-muted-foreground line-through' : undefined}>
                <Rich nodes={item.content} />
              </span>
              <span className="sr-only">{item.checked ? 'Fait' : 'À faire'}</span>
            </li>
          ))}
        </ul>
      );
    case 'warning':
      return (
        <Alert>
          <TriangleAlert />
          <AlertTitle>{block.title || 'Attention'}</AlertTitle>
          <AlertDescription>
            <Rich nodes={block.content} />
          </AlertDescription>
        </Alert>
      );
    case 'divider':
      return <hr className="border-border" />;
    default:
      return null;
  }
}

const NEWS_UUID = /^\/page-actualité\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/?$/i;

/** Route `/page-actualité/{uuid}`, encodée ou non : à brancher dans `nativePage`. */
export function isNewsPath(pathname: string): boolean {
  try {
    return NEWS_UUID.test(decodeURIComponent(pathname));
  } catch {
    return false;
  }
}

export function NewsPage() {
  const { href } = useLocation();
  const news = useNewsPage(href);

  if (news.isPending) return <PageSkeleton variant="cards" />;
  if (news.isError) return <PageError error={news.error} onRetry={() => news.refetch()} />;

  const data = news.data;
  return (
    <>
      <PageHeader
        title={data.title}
        description={
          <span className="inline-flex items-center gap-2">
            <Badge variant="outline">Actualité</Badge>
            <span>Publié par l’école</span>
          </span>
        }
        actions={
          <Button variant="outline" asChild>
            <a href="/">
              <ArrowLeft /> Accueil
            </a>
          </Button>
        }
      />

      <article className="mx-auto w-full max-w-3xl">
        <Card>
          <CardContent>
            {data.blocks.length === 0 ? (
              <Empty className="py-10">
                <EmptyHeader>
                  <EmptyTitle>Aucun contenu</EmptyTitle>
                  <EmptyDescription>Cet article ne contient pas de texte ni de média affichable.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="flex flex-col gap-4">
                {data.blocks.map((block, index) => (
                  <Block key={index} block={block} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </article>
    </>
  );
}
