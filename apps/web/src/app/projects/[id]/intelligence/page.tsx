"use client";

import { use } from "react";
import { IntelligenceLayout } from "@/components/intelligence/intelligence-layout";

export default function IntelligencePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <IntelligenceLayout projectId={id} />;
}
