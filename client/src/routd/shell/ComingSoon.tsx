import PageShell from '../../components/Layout/PageShell';
import { CARD } from '../bureau/ui';

/** A destination the navigation already names, for a part of ROUTD that is still to come. */
export default function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <PageShell background="var(--bg-secondary)">
      <div className="mx-auto max-w-2xl px-4 pb-[calc(var(--bottom-nav-h)+1.5rem)] pt-6 max-md:pt-[calc(env(safe-area-inset-top,0px)+12px)]">
        <div className={`${CARD} text-center`}>
          <p className="m-0 text-caption font-semibold uppercase text-content-faint">Binnenkort</p>
          <h1 className="m-0 mt-1 text-subtitle font-semibold text-content">{title}</h1>
          <p className="m-0 mt-2 text-content-muted">{text}</p>
        </div>
      </div>
    </PageShell>
  );
}
