import { BrainCircuit, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface AIGenerationPanelProps {
  title: string;
  description: string;
  steps?: string[];
  className?: string;
}

export function AIGenerationPanel({ title, description, steps = [], className }: AIGenerationPanelProps) {
  return (
    <div className={cn("ai-generation-panel motion-enter-soft", className)} role="status" aria-live="polite">
      <div className="ai-orb-stage" aria-hidden="true">
        <svg className="ai-orb-vector" viewBox="0 0 220 220" fill="none">
          <defs>
            <linearGradient id="ai-core-gradient" x1="42" y1="32" x2="178" y2="188" gradientUnits="userSpaceOnUse">
              <stop stopColor="hsl(24 100% 62%)" />
              <stop offset="0.55" stopColor="hsl(178 62% 48%)" />
              <stop offset="1" stopColor="hsl(255 72% 62%)" />
            </linearGradient>
            <radialGradient id="ai-glow-gradient" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(110 110) rotate(90) scale(86)">
              <stop stopColor="hsl(24 100% 72% / 0.65)" />
              <stop offset="1" stopColor="hsl(24 100% 62% / 0)" />
            </radialGradient>
          </defs>
          <circle cx="110" cy="110" r="96" fill="url(#ai-glow-gradient)" />
          <circle className="ai-orbit ai-orbit-one" cx="110" cy="110" r="72" stroke="hsl(178 62% 48% / 0.55)" strokeWidth="2" strokeDasharray="18 16" />
          <circle className="ai-orbit ai-orbit-two" cx="110" cy="110" r="48" stroke="hsl(24 100% 62% / 0.7)" strokeWidth="2" strokeDasharray="10 12" />
          <path className="ai-neural-line" d="M68 121L94 78L124 112L154 72" stroke="url(#ai-core-gradient)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path className="ai-neural-line ai-neural-line-late" d="M70 144L103 128L132 149L160 126" stroke="hsl(255 72% 62% / 0.8)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          {[68, 94, 124, 154, 70, 103, 132, 160].map((cx, index) => {
            const cy = [121, 78, 112, 72, 144, 128, 149, 126][index];
            return <circle key={`${cx}-${cy}`} className="ai-node" cx={cx} cy={cy} r="7" fill="url(#ai-core-gradient)" />;
          })}
          <circle cx="110" cy="110" r="28" fill="hsl(var(--card))" stroke="url(#ai-core-gradient)" strokeWidth="4" />
        </svg>
        <div className="ai-core-icon">
          <BrainCircuit className="h-7 w-7" />
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <p className="font-bold">{title}</p>
        </div>
        <p className="text-sm leading-6 text-muted-foreground">{description}</p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-primary/15">
          <div className="ai-progress-bar h-full rounded-full" />
        </div>
        {steps.length > 0 ? (
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {steps.map((step, index) => (
              <span key={step} className="ai-work-step" style={{ animationDelay: `${index * 90}ms` }}>
                {step}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
