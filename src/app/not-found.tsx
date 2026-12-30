import type { Metadata } from "next";
import { NotFoundPage } from "@/components/NotFoundPage";

export const metadata: Metadata = { title: "Page not found - Who Is This?" };

export default function NotFound() {
  return <NotFoundPage />;
}
