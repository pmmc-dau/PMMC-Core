import { useContext, useRef, useState } from "react";
import { Face } from "@/components/face";
import { Popup, Problem } from "@/components/ui";
import { type Person, pictureId, PicturesContext } from "@/lib/person";
import { useChange } from "@/lib/use-load";

const SIDE = 192; // sharp on a phone at the largest size shown here
const LONGEST = 30000; // what the server takes

/** Most browsers can't open an iPhone's HEIC photo. The converter is big, so it loads only for one of those. */
async function read(file: File) {
  try {
    return await createImageBitmap(file);
  } catch (error) {
    if (!/\.hei[cf]$/i.test(file.name)) throw error;
    const { heicTo } = await import("heic-to/csp"); // the one that runs under the Content-Security-Policy
    return heicTo({ blob: file, type: "bitmap" });
  }
}

/** The middle of a picture, as a small square JPEG. */
async function shrink(file: File) {
  const picture = await read(file);
  const side = Math.min(picture.width, picture.height);
  const canvas = Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE });
  const context = canvas.getContext("2d")!;
  context.fillStyle = "white"; // a JPEG can't be see-through
  context.fillRect(0, 0, SIDE, SIDE);
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, SIDE, SIDE);
  return [0.85, 0.6, 0.3].map((quality) => canvas.toDataURL("image/jpeg", quality)).find(({ length }) => length <= LONGEST)!;
}

/** Where someone adds, changes or removes their own picture. */
export function MyPicture({ person, again, close }: { person: Person; again: () => unknown; close: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const { saving, problem, setProblem, change } = useChange(again);
  const [opening, setOpening] = useState(false); // an iPhone's photo takes some seconds
  const has = useContext(PicturesContext)[pictureId(person)];

  async function choose(chosen?: File) {
    if (!chosen) return;
    setProblem("");
    setOpening(true);
    const small = await shrink(chosen).catch(() => undefined);
    setOpening(false);
    if (small) await change("PUT", "/me/picture", small);
    else setProblem("Can't open this file. Choose another picture");
  }

  return (
    <Popup title="Profile picture" close={close}>
      <Face id={pictureId(person)} name={person.name} look="size-32 self-center text-4xl" />
      {problem && <Problem>{problem}</Problem>}
      <input ref={file} type="file" accept="image/*,.heic,.heif" aria-label="Picture" onChange={({ target }) => (choose(target.files?.[0]), (target.value = ""))} hidden />
      <div className="flex flex-wrap justify-end gap-2">
        <button onClick={close} className="press-small">Close</button>
        {has && <button onClick={() => change("DELETE", "/me/picture")} disabled={saving || opening} className="press-small">Remove</button>}
        <button onClick={() => file.current!.click()} disabled={saving || opening} className="press-blue">{opening ? "Opening picture" : has ? "Change picture" : "Choose picture"}</button>
      </div>
    </Popup>
  );
}
