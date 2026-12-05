import { createFileRoute } from "@tanstack/react-router";
import { AppleNotesReader } from "@/components/notes/AppleNotesReader";

export const Route = createFileRoute("/notes/$slug_")({
  head: ({ params }) => {
    const crop = params.slug === "apple" ? "Apple" : "Fruit Crop";
    const title = `${crop} Notes — ICAR JRF Quick Revision | Horticulture Master`;
    const description = `${crop} quick-revision facts, one-liners and on-site ICAR JRF notes for horticulture competitive exams.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: CropNotesRoute,
});

function CropNotesRoute() {
  const { slug } = Route.useParams();
  return <AppleNotesReader slug={slug} />;
}