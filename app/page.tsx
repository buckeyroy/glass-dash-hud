import { ControlPanel } from "@/components/dashboard/control-panel";
import { WidgetCountsProvider } from "@/components/widget-counts";

export default function Home() {
  return (
    <WidgetCountsProvider>
      <ControlPanel />
    </WidgetCountsProvider>
  );
}
