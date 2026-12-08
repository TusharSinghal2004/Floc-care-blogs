import Link from "next/link";

interface WizardStepNavProps {
  currentStep: 1 | 2 | 3;
}

const STEPS = [
  { step: 1 as const, label: "1. Brand Identity", href: "/" },
  { step: 2 as const, label: "2. Use Case & Settings", href: "/create/settings" },
  { step: 3 as const, label: "3. Blog Topics", href: "/create/topics" },
];

export function WizardStepNav({ currentStep }: WizardStepNavProps) {
  return (
    <nav
      aria-label="Creation steps"
      className="mb-6 flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-4 sm:mb-8 sm:gap-2"
    >
      {STEPS.map((item, idx) => {
        const active = item.step === currentStep;
        const done = item.step < currentStep;
        return (
          <div key={item.step} className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href={item.href}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition sm:px-3 ${
                active
                  ? "bg-slate-900 text-white"
                  : done
                    ? "bg-slate-100 text-slate-800 hover:bg-slate-200"
                    : "text-slate-500 hover:text-slate-900"
              }`}
            >
              {item.label}
            </Link>
            {idx < STEPS.length - 1 && (
              <span className="hidden text-xs text-slate-300 sm:inline">/</span>
            )}
          </div>
        );
      })}
    </nav>
  );
}
