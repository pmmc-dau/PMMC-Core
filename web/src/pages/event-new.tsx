import { useState } from "react";
import { useSearchParams } from "react-router";
import { EventForm } from "@/components/event-form";

export default function NewEvent() {
  const fest = useSearchParams()[0].get("fest") ?? ""; // from the fest's page
  const [start, setStart] = useState({ count: 0, fest, day: "" });
  // A new key empties the form, and loads the fests again.
  return <EventForm key={start.count} start={start} again={(fest, day) => setStart({ count: start.count + 1, fest, day })} />;
}
