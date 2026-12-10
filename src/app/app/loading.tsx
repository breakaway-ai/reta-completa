export default function AppLoading() {
  return (
    <div className="flex min-h-[70vh] flex-1 flex-col gap-4" aria-busy="true" aria-live="polite">
      <div className="skeleton h-10 w-48 rounded-2xl" />
      <div className="grid grid-cols-3 gap-2">
        <div className="skeleton h-16 rounded-3xl" />
        <div className="skeleton h-16 rounded-3xl" />
        <div className="skeleton h-16 rounded-3xl" />
      </div>
      <div className="tile flex flex-1 flex-col gap-4 p-4">
        <div className="flex items-center gap-3">
          <div className="skeleton size-14 shrink-0 rounded-2xl" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="skeleton h-6 w-2/3 rounded-full" />
            <div className="skeleton h-4 w-full rounded-full" />
          </div>
        </div>
        <div className="flex gap-2">
          <div className="skeleton h-8 w-20 rounded-full" />
          <div className="skeleton h-8 w-20 rounded-full" />
          <div className="skeleton h-8 w-20 rounded-full" />
        </div>
      </div>
      <div className="tile flex flex-1 flex-col gap-4 p-4">
        <div className="flex items-center gap-3">
          <div className="skeleton size-14 shrink-0 rounded-2xl" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="skeleton h-6 w-1/2 rounded-full" />
            <div className="skeleton h-4 w-4/5 rounded-full" />
          </div>
        </div>
        <div className="flex gap-2">
          <div className="skeleton h-8 w-20 rounded-full" />
          <div className="skeleton h-8 w-20 rounded-full" />
        </div>
      </div>
      <div className="tile skeleton min-h-28 flex-1" />
    </div>
  );
}
