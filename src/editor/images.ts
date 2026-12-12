// Click a photo to replace it or change its description (alt text), in both languages.
// Photos over 2 MB are scaled down to 2400 px on the long side before upload; smaller ones go as they are.
import { api } from "./api";
import type { Editor } from "./editor";
import { LANG_NAMES } from "./model";
import { closePanel, field, h, isEditorUi, panel, toast } from "./ui";

const SHRINK_OVER = 2_000_000;
const MAX_SIDE = 2400;
const MAX_UPLOAD = 4_000_000;

let ed: Editor;

export function startImages(editor: Editor) {
  ed = editor;
  document.addEventListener("click", (e) => {
    if (isEditorUi(e.target)) return;
    const img = (e.target as Element | null)?.closest?.<HTMLImageElement>("img[data-edit-image]");
    if (!img) return;
    e.preventDefault();
    e.stopPropagation();
    openPhoto(img.dataset.editImage!);
  }, true);
}

export function openPhoto(key: string) {
  const data = () => ed.current.images[key];
  const group = `image:${key}:${Date.now()}`;
  const preview = h("img", { class: "rr-photo__preview", alt: "" });
  const info = h("p", { class: "rr-photo__info" });
  const showPhoto = () => {
    preview.src = ed.imageUrl(data().src);
    info.textContent = `${data().width} × ${data().height} px`;
  };
  showPhoto();

  const fileInput = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/gif,image/avif", hidden: true });
  const status = h("p", { class: "rr-photo__status", role: "status" });
  const chooseBtn = h("button", { class: "rr-btn rr-btn--primary", type: "button", onclick: () => fileInput.click() }, "Replace photo…");

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    chooseBtn.disabled = true;
    try {
      status.textContent = "Preparing the photo…";
      const { blob, width, height } = await prepare(file);
      status.textContent = "Uploading…";
      const src = await api.upload(blob, file.name);
      ed.previews.set(src, URL.createObjectURL(blob));
      ed.change((c) => {
        const img = c.images[key];
        img.src = src;
        img.width = width;
        img.height = height;
        delete img.position; // the old crop was chosen for the old photo
      }, group);
      ed.render();
      showPhoto();
      status.textContent = "";
      toast("Photo replaced. Save draft to keep it, then Publish to put it live.");
    } catch (err) {
      status.textContent = "";
      ed.handleError(err);
    } finally {
      chooseBtn.disabled = false;
    }
  });

  const altFields = (["en", "es"] as const).map((l) =>
    field({
      label: `Description (${LANG_NAMES[l]})`,
      value: data().alt[l],
      multiline: true,
      rows: 2,
      hint: l === "en" ? "Describes the photo for Google and for people using screen readers." : undefined,
      oninput: (v) => {
        ed.change((c) => { c.images[key].alt[l] = v.replace(/\s+/g, " ").trim(); }, `${group}:alt:${l}`);
        ed.render();
      },
    }).el,
  );

  panel("Photo", [
    h("div", { class: "rr-photo" }, preview, info),
    h("div", { class: "rr-photo__actions" }, chooseBtn, fileInput),
    status,
    h("p", { class: "rr-field__hint" }, "JPG, PNG, WebP, GIF or AVIF. Large photos are made smaller automatically. The photo fills the same frame as before, so a similar shape (portrait or landscape) looks best."),
    ...altFields,
    h("div", { class: "rr-card__actions" }, h("button", { class: "rr-btn rr-btn--primary", type: "button", onclick: () => closePanel() }, "Done")),
  ]);
}

/** Read the photo's size, and shrink it if it's over 2 MB. */
async function prepare(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type))
    throw new Error("Please choose a JPG, PNG, WebP, GIF or AVIF photo. (iPhone HEIC photos: export or share them as JPG first.)");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This photo can't be opened. Please try a JPG or PNG.");
  }
  const { width, height } = bitmap;
  if (file.size <= SHRINK_OVER) {
    bitmap.close();
    return { blob: file, width, height };
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const w = Math.round(width * scale);
  const hgt = Math.round(height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = hgt;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, hgt);
  bitmap.close();
  // Photos become high-quality JPG; PNGs keep their transparency as WebP.
  const type = file.type === "image/png" ? "image/webp" : "image/jpeg";
  for (const quality of [0.88, 0.8, 0.7]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    if (blob && blob.size <= MAX_UPLOAD) return { blob, width: w, height: hgt };
  }
  throw new Error("This photo is too large even after shrinking it. Please choose a smaller one.");
}
