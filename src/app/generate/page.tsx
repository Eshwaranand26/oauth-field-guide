import type { Metadata } from "next";
import { Suspense } from "react";
import { GenerateClient } from "./GenerateClient";

export const metadata: Metadata = { title: "Generate a guide" };

export default function GeneratePage() {
  return (
    <Suspense>
      <GenerateClient />
    </Suspense>
  );
}
