import { stepsFor } from '@/lib/content/progress';
import type { PortfolioContent } from '@/lib/content/schema';

/** What is still missing, each opening the tab where it is added. Gone once everything is done. */
export default function NextSteps({
  content,
  onOpen,
}: {
  content: PortfolioContent;
  onOpen: (tab: string) => void;
}) {
  const steps = stepsFor(content);
  const left = steps.filter((step) => !step.done);
  if (left.length === 0) return null;
  const done = steps.length - left.length;

  return (
    <section
      aria-labelledby="next-steps"
      className="mb-6 rounded-xl border border-white/10 bg-surface/60 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 id="next-steps" className="font-semibold text-slate-100">
          Finish your portfolio
        </h2>
        <p className="text-sm text-slate-300">
          {done} of {steps.length} done
        </p>
      </div>
      <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-amber-500 transition-[width] duration-500"
          style={{ width: `${(done / steps.length) * 100}%` }}
        />
      </div>
      <ul className="mt-4 flex flex-wrap gap-2">
        {left.map((step) => (
          <li key={step.id}>
            <button
              type="button"
              onClick={() => onOpen(step.tab)}
              className="rounded-full border border-slate-600 px-4 py-1.5 text-left text-sm text-slate-200 transition hover:border-amber-400 hover:text-amber-300"
            >
              {step.label}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
