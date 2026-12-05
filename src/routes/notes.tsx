import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/notes")({
  component: NotesLayout,
});

function NotesLayout() {
  return <Outlet />;
}
  return (
    <section className="container-page py-10 md:py-14">
      <div className="gold-card mb-8 flex items-center gap-5 rounded-3xl p-6 sm:p-8">
        <span className="logo-shine size-20 shrink-0 sm:size-28">
          <LogoBadge className="size-full" />
        </span>
        <div>
          <h1 className="text-3xl font-extrabold sm:text-5xl">Horticulture Master Notes</h1>
          <p className="mt-2 text-sm font-medium opacity-80">ICAR JRF · SRF · Competitive exams</p>
        </div>
      </div>
      <BranchList />
    </section>
  );
}
