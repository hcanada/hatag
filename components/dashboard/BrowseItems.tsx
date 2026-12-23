import LatestItems from "@/components/dashboard/latest-items";
import SeeEverything from "@/components/dashboard/see-everything";
import Wrapper from "@/components/layout/Wrapper";

/** The newest Items on the home page of a visitor. */
export default function Browse() {
  return (
    <section className="border-t border-border/60 py-10 md:py-16">
      <Wrapper>
        <div className="flex items-end justify-between gap-4 mb-8">
          <div className="space-y-3 max-w-xl">
            <div className="flex items-center gap-3">
              <span className="hidden sm:block h-px w-8 bg-primary" />
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
                Fresh on the shelf
              </p>
            </div>
            <h2 className="font-serif text-[1.75rem] sm:text-4xl md:text-5xl leading-tight whitespace-nowrap">
              Recently shared
            </h2>
          </div>
          <SeeEverything />
        </div>
        <LatestItems count={6} />
      </Wrapper>
    </section>
  );
}
