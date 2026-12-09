import type { Metadata } from "next";
import { getSpeakingWorkspaceData } from "@/lib/speaking/queries";
import { VoiceBlueprintPanel } from "@/components/speaking/VoiceBlueprintPanel";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Voice Blueprint",
};

export default async function SpeakingBlueprintPage(): Promise<React.ReactElement> {
  const data = await getSpeakingWorkspaceData();
  return <VoiceBlueprintPanel initialBlueprint={data.voiceBlueprint} />;
}
