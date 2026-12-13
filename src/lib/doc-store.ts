import { useSyncExternalStore } from "react";
export type Doc = { name: string; text: string };
let doc: Doc | null = null;
const subs = new Set<() => void>();
export function setPendingDocument(d: Doc) { doc = d; subs.forEach((f) => f()); }
export function useUploadedDocument() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => doc, () => null);
}
