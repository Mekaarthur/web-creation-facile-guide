import type { ReactNode } from "react";

interface EditorialPageHeroProps {
  eyebrow: string;
  title: string;
  accent?: string;
  description: string;
  children?: ReactNode;
}

/** Shared public editorial header; no entrance animations or global CSS changes. */
export default function EditorialPageHero({eyebrow,title,accent,description,children}:EditorialPageHeroProps){
  return <div className="bg-[#fbf8f3] dark:bg-card">
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
      <p className="mb-3 text-sm font-semibold text-primary">{eyebrow}</p>
      <h1 className="max-w-4xl text-4xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
        {title}{accent&&<> <span className="text-primary">{accent}</span></>}
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">{description}</p>
      {children&&<div className="mt-6">{children}</div>}
    </div>
  </div>;
}
