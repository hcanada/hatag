/** The red number on an icon in the NavBar. Shows nothing for zero. */
export default function CountBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-destructive text-white text-[11px] font-bold flex items-center justify-center">
      {count > 99 ? "99+" : count}
    </span>
  );
}
