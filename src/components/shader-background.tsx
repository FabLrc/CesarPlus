import { GradFlow } from 'gradflow';
import { useSkin } from '@/app/skin';
import { useTheme } from '@/app/theme';
import { cn } from '@/lib/utils';

/** Fond « fold » (GradFlow) aux couleurs de la marque, à placer dans un parent `relative isolate overflow-hidden`. GradFlow s'immobilise si l'utilisateur réduit les animations. */
export function ShaderBackground({ className, interactive = false }: { className?: string; interactive?: boolean }) {
  const { resolvedTheme } = useTheme();
  const { skin } = useSkin();
  const dark = resolvedTheme === 'dark';
  // La peau « Douce » n'a ni dégradé ni WebGL.
  if (skin === 'douce') return null;
  return (
    <div className={cn('absolute inset-0 -z-10', !interactive && 'pointer-events-none', className)} aria-hidden>
      <GradFlow
        className="size-full"
        config={{
          type: 'fold',
          color1: dark ? '#031d1e' : '#e6f7f6',
          color2: dark ? '#0e7f86' : '#7fd6d4',
          color3: dark ? '#0a0a0a' : '#ffffff',
          speed: 0.4,
          scale: 1,
          noise: 0.08,
        }}
        transition={600}
        interactive={interactive}
      />
    </div>
  );
}
