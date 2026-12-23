"use client";
import "./globals.css";

/**
 * Shown when even the layout crashed. It replaces the whole page, so it has no
 * NavBar and depends on as little as possible.
 */
export default function GlobalError() {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
        <title>Something went wrong · Hatag</title>
        <h1 className="text-3xl">Something went wrong</h1>
        <p className="max-w-sm text-muted-foreground">
          Hatag could not load. Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Try again
        </button>
      </body>
    </html>
  );
}
