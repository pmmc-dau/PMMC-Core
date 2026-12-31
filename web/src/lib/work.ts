import { createContext, useContext } from "react";
import { type CardOrDrive, holds } from "./cards";
import { type Fest, isPast, type Member, needsCover, type TeamEvent } from "./events";

export type Status = "pending" | "in_progress" | "uploaded";
export type Part = { id: number; number: number | null; description: string; assignee: Member | null; status: Status };
export type Folder = { id: number; camera: string | null; label: string; parts: Part[] }; // without a camera: the videos

/** An event with its folders. For a member: only their own parts. */
export type EventWork = Pick<TeamEvent, "id" | "name" | "venue" | "starts_on" | "ends_on" | "mailed_at"> & {
  fest: Fest | null;
  folders: Folder[];
};

/** Every camera there is. The layout fills it in. */
export const CamerasContext = createContext<{ name: string }[]>([]);

/** What the club calls cameras and folders. */
export function useNames() {
  const cameras = useContext(CamerasContext);
  const line = (camera: string) => camera.replace(/^Canon | Mark \w+$/g, "");

  /** "R6", not "Canon R6 Mark II". But "R6 Mark II" when there is a Mark III too. */
  const shortName = (camera: string) => (cameras.some(({ name }) => name !== camera && line(name) === line(camera)) ? camera.replace(/^Canon /, "") : line(camera));
  /** "R10 stage" */
  const folderName = ({ camera, label }: Folder) => [camera ? shortName(camera) : "Videos", label].filter(Boolean).join(" ");
  /** "R10 photos", "R10 stage" or "R10, photos 1 to 400" */
  const fullName = (folder: Folder, part: Part) =>
    partName(part) ? `${folderName(folder)}, ${partName(part)}` : folder.camera && !folder.label ? `${folderName(folder)} photos` : folderName(folder);

  return { shortName, folderName, fullName };
}

/** "photos 1 to 400", or "part 2" without a text. Empty when the folder is not split. */
export const partName = ({ description, number }: Part) => description || (number ? `part ${number}` : "");

export const statusNames = ({ camera }: Folder): Record<Status, string> =>
  camera ? { pending: "Not started", in_progress: "Editing", uploaded: "Uploaded" } : { pending: "Not sorted", in_progress: "Sorted", uploaded: "Uploaded" };

export const partsOf = (folders: Folder[]) => folders.flatMap(({ parts }) => parts);

/** Every part with its event and folder. Once an event is mailed, only what was added later and is not uploaded yet. */
export const openParts = (events: EventWork[]) =>
  events.flatMap((event) => event.folders.flatMap((folder) => folder.parts.filter(({ status }) => !event.mailed_at || status !== "uploaded").map((part) => ({ event, folder, part }))));

/** "1 of 4 uploaded" */
export function progress(folders: Folder[]) {
  const parts = partsOf(folders);
  const uploaded = parts.filter(({ status }) => status === "uploaded").length;
  const finished = parts.length > 0 && uploaded === parts.length;
  return { finished, share: uploaded / (parts.length || 1), text: finished ? "All uploaded" : `${uploaded} of ${parts.length} uploaded` };
}

/** What an event is waiting for, and how its pill looks. Without the work, only whether it is covered. */
export function stateOf(event: TeamEvent, work?: EventWork[], items: CardOrDrive[] = []): ["need" | "part" | "full" | "plain", string] {
  if (needsCover(event)) return ["need", "Needs cover"];
  const folders = work?.find(({ id }) => id === event.id)?.folders;
  const { finished, text } = progress(folders ?? []);
  if (event.mailed_at) return ["plain", folders?.length && !finished ? text : "Mailed"];
  if (finished) return ["full", "Ready to mail"];
  if (items.some((item) => item.type === "SD card" && holds(item, event))) return ["part", "Still on cards"];
  if (folders) return ["plain", text];
  if (work && isPast(event)) return ["plain", "No folders yet"];
  return ["plain", event.covering.length ? "Covered" : "Not covered"];
}

export const readyToMail = ({ folders, mailed_at }: EventWork) => !mailed_at && progress(folders).finished;
