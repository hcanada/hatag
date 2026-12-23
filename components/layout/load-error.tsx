import { CloudOff } from "lucide-react";

/** Shown instead of a page's content when loading it failed. */
export default function LoadError() {
  return (
    <div className="col-span-full flex flex-col items-center justify-center py-20 text-center">
      <div className="h-14 w-14 rounded-full bg-secondary/60 flex items-center justify-center mb-5">
        <CloudOff className="text-muted-foreground" size={26} />
      </div>
      <h2 className="font-serif text-xl">Something went wrong</h2>
      <p className="text-sm text-muted-foreground mt-1 max-w-sm">
        We could not load this page. Please try again in a moment.
      </p>
    </div>
  );
}
