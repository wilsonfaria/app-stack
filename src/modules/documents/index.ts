// Public server API of the documents module.
// Other code imports from "@/modules/documents" (server), "@/modules/documents/actions",
// "@/modules/documents/validation", "@/modules/documents/components" or, in the worker only,
// "@/modules/documents/jobs" (no Next.js/React imports there). Deep imports are blocked by ESLint.
export { getDocumentStats, listDocuments, searchDocuments } from "./queries";
export type { DocumentListItem, SearchHit } from "./queries";
