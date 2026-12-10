export default function RetaLoading() {
  return (
    <div className="flex min-h-[70vh] flex-1 flex-col gap-4" aria-busy="true" aria-live="polite">
      <div className="skeleton h-4 w-28 rounded-full" />
      <div className="skeleton h-12 w-64 max-w-full rounded-2xl" />
      <div className="skeleton h-4 w-72 max-w-full rounded-full" />
      <div className="tile flex flex-col gap-3 p-5">
        <div className="skeleton h-4 w-40 rounded-full" />
        <div className="skeleton mx-auto h-14 w-32 rounded-2xl" />
      </div>
      <div className="tile flex flex-1 items-center justify-between gap-3 px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="skeleton size-10 rounded-full" />
          <div className="flex flex-col gap-2">
            <div className="skeleton h-4 w-24 rounded-full" />
            <div className="skeleton h-3 w-32 rounded-full" />
          </div>
        </div>
        <div className="skeleton h-8 w-24 rounded-full" />
      </div>
      <div className="tile flex flex-1 items-center justify-between gap-3 px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="skeleton size-10 rounded-full" />
          <div className="flex flex-col gap-2">
            <div className="skeleton h-4 w-20 rounded-full" />
            <div className="skeleton h-3 w-28 rounded-full" />
          </div>
        </div>
        <div className="skeleton h-8 w-24 rounded-full" />
      </div>
      <div className="tile flex flex-1 items-center justify-between gap-3 px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="skeleton size-10 rounded-full" />
          <div className="flex flex-col gap-2">
            <div className="skeleton h-4 w-16 rounded-full" />
            <div className="skeleton h-3 w-28 rounded-full" />
          </div>
        </div>
        <div className="skeleton h-8 w-24 rounded-full" />
      </div>
      <div className="mt-auto flex gap-3">
        <div className="skeleton h-12 w-36 rounded-full" />
        <div className="skeleton h-12 flex-1 rounded-full" />
      </div>
    </div>
  );
}
