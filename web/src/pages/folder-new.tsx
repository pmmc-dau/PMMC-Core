import { useState } from "react";
import { useSearchParams } from "react-router";
import { FolderForm } from "@/components/folder-form";

export default function NewFolder() {
  const from = useSearchParams()[0].get("event") ?? ""; // from the event's page
  const [start, setStart] = useState({ count: 0, event: from });
  // A new key empties the form. The event stays.
  return <FolderForm key={start.count} event={start.event} back={from ? `/events/${from}` : "/work"} again={(event) => setStart({ count: start.count + 1, event })} />;
}
