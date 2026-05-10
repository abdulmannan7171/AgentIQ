import { Link } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Tag,
  CalendarDays,
  ChevronRight,
} from "lucide-react";
import { findNexusDoc, findNexusCategory, allNexusDocs } from "./nexus-data";

interface NexusDocPageProps {
  slug: string;
}

export function NexusDocPage({ slug }: NexusDocPageProps) {
  const doc = findNexusDoc(slug);

  if (!doc) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Document Not Found</h1>
        <p className="text-gray-500 mb-6">The page "{slug}" doesn't exist in Nexus.</p>
        <Link
          href="/nexus"
          className="inline-flex items-center gap-2 text-sm font-medium text-violet-600 hover:text-violet-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Nexus
        </Link>
      </div>
    );
  }

  const category = findNexusCategory(doc.category);

  // Prev/next navigation within the same category
  const categoryDocs = category?.docs || [];
  const currentIndex = categoryDocs.findIndex((d) => d.slug === slug);
  const prevDoc = currentIndex > 0 ? categoryDocs[currentIndex - 1] : null;
  const nextDoc = currentIndex < categoryDocs.length - 1 ? categoryDocs[currentIndex + 1] : null;

  // Related docs (same tags, different doc)
  const related = allNexusDocs
    .filter((d) => d.slug !== slug && d.tags.some((t) => doc.tags.includes(t)))
    .slice(0, 3);

  return (
    <div className="max-w-4xl mx-auto px-6 py-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-gray-400 mb-6">
        <Link href="/nexus" className="hover:text-gray-600 transition-colors">
          Nexus
        </Link>
        <ChevronRight className="w-3 h-3" />
        {category && (
          <>
            <span className="hover:text-gray-600 transition-colors">{category.label}</span>
            <ChevronRight className="w-3 h-3" />
          </>
        )}
        <span className="text-gray-700 font-medium">{doc.title}</span>
      </nav>

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
          {doc.title}
        </h1>
        <p className="text-base text-gray-500 mb-4">{doc.description}</p>
        <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400">
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            {doc.readTime} read
          </span>
          <span className="flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5" />
            Updated {doc.lastUpdated}
          </span>
          <span className="flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5" />
            {doc.tags.join(", ")}
          </span>
        </div>
      </div>

      {/* Content */}
      <article
        className="prose prose-sm prose-gray max-w-none
          prose-headings:text-gray-900 prose-headings:font-bold
          prose-h2:text-xl prose-h2:mt-8 prose-h2:mb-3 prose-h2:border-b prose-h2:border-gray-100 prose-h2:pb-2
          prose-h3:text-base prose-h3:mt-6 prose-h3:mb-2
          prose-p:text-gray-600 prose-p:leading-relaxed
          prose-li:text-gray-600
          prose-code:text-violet-700 prose-code:bg-violet-50 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-[13px] prose-code:font-medium prose-code:before:content-none prose-code:after:content-none
          prose-pre:bg-gray-900 prose-pre:text-gray-100 prose-pre:rounded-xl prose-pre:shadow-sm
          prose-table:border prose-table:border-gray-200 prose-table:rounded-lg
          prose-th:bg-gray-50 prose-th:text-gray-700 prose-th:text-xs prose-th:uppercase prose-th:tracking-wider prose-th:px-4 prose-th:py-2.5
          prose-td:px-4 prose-td:py-2.5 prose-td:text-sm prose-td:border-t prose-td:border-gray-100
          prose-strong:text-gray-800
          prose-a:text-violet-600 prose-a:no-underline hover:prose-a:underline
          prose-ul:my-3 prose-ol:my-3
        "
        dangerouslySetInnerHTML={{ __html: doc.content }}
      />

      {/* Prev / Next */}
      <div className="flex items-center justify-between gap-4 mt-12 pt-8 border-t border-gray-200">
        {prevDoc ? (
          <Link
            href={`/nexus/${prevDoc.slug}`}
            className="group flex items-center gap-2 text-sm text-gray-500 hover:text-violet-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <div>
              <p className="text-[10px] text-gray-400 uppercase tracking-wider">Previous</p>
              <p className="font-medium">{prevDoc.title}</p>
            </div>
          </Link>
        ) : (
          <div />
        )}
        {nextDoc ? (
          <Link
            href={`/nexus/${nextDoc.slug}`}
            className="group flex items-center gap-2 text-sm text-gray-500 hover:text-violet-600 transition-colors text-right"
          >
            <div>
              <p className="text-[10px] text-gray-400 uppercase tracking-wider">Next</p>
              <p className="font-medium">{nextDoc.title}</p>
            </div>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        ) : (
          <div />
        )}
      </div>

      {/* Related docs */}
      {related.length > 0 && (
        <div className="mt-10">
          <h3 className="text-sm font-bold text-gray-700 mb-3">Related Documentation</h3>
          <div className="grid gap-2 md:grid-cols-3">
            {related.map((rd) => (
              <Link
                key={rd.slug}
                href={`/nexus/${rd.slug}`}
                className="group p-3 bg-white rounded-lg border border-gray-200 hover:border-violet-300 hover:shadow-sm transition-all"
              >
                <p className="text-sm font-medium text-gray-900 group-hover:text-violet-700 transition-colors">
                  {rd.title}
                </p>
                <p className="text-xs text-gray-500 mt-1 line-clamp-2">{rd.description}</p>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="text-center py-8 mt-8 border-t border-gray-100">
        <p className="text-xs text-gray-400">Nexus — AgentIQ Open Documentation Portal</p>
      </div>
    </div>
  );
}
