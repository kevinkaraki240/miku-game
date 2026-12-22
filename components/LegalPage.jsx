export default function LegalPage({ title, updated, children }) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold text-miku">{title}</h1>
      {updated && <p className="mt-2 text-sm text-muted">Cập nhật: {updated}</p>}
      <div className="mt-8 space-y-4 leading-relaxed [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6 [&_a]:text-miku [&_a]:underline">
        {children}
      </div>
    </main>
  );
}