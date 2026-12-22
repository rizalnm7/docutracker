import { listDocTypes, listDocuments, listPeople } from "@/lib/queries";
import { requireSession } from "@/lib/session";
import { DocumentTracker } from "@/components/document-tracker";

export default async function Home({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const { open } = await searchParams;
  const { user } = await requireSession();
  const [docs, types, people] = await Promise.all([
    listDocuments(),
    listDocTypes(),
    listPeople(),
  ]);

  return (
    <DocumentTracker
      user={{ name: user.name, role: user.role ?? "user" }}
      docs={docs}
      types={types}
      people={people}
      initialModal={open === "people" || open === "types" ? open : undefined}
    />
  );
}
