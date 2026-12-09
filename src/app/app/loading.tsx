import { Emoji } from "@/components/emoji";

export default function AppLoading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-3">
        <Emoji name="soccer" alt="" size={40} />
        <div className="skeleton h-8 w-40 rounded-full" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="skeleton h-12 rounded-full" />
        <div className="skeleton h-12 rounded-full" />
        <div className="skeleton h-12 rounded-full" />
      </div>
      <div className="tile skeleton h-28" />
      <div className="tile skeleton hidden h-28 min-[900px]:block" />
    </div>
  );
}
