export default function EntrarLoading() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-10" aria-busy="true">
      <div className="skeleton mx-auto h-10 w-40 rounded-full" />
      <div className="tile flex flex-col gap-3 p-6">
        <div className="skeleton h-14 rounded-2xl" />
        <div className="skeleton h-14 rounded-2xl" />
        <div className="skeleton h-14 rounded-full" />
      </div>
    </div>
  );
}
