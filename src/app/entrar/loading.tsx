export default function EntrarLoading() {
  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-1 flex-col gap-4 px-4 py-10" aria-busy="true">
      <div className="skeleton mx-auto h-12 w-28 rounded-full" />
      <div className="skeleton mx-auto h-10 w-40 rounded-2xl" />
      <div className="skeleton mx-auto h-4 w-64 max-w-full rounded-full" />
      <div className="tile flex flex-1 flex-col gap-4 p-6">
        <div className="skeleton h-4 w-24 rounded-full" />
        <div className="skeleton h-14 rounded-2xl" />
        <div className="skeleton h-4 w-28 rounded-full" />
        <div className="skeleton h-14 rounded-2xl" />
        <div className="skeleton mt-auto h-14 rounded-full" />
      </div>
    </div>
  );
}
