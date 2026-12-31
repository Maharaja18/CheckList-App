import { Capacitor, registerPlugin } from "@capacitor/core";

const FileSaver = registerPlugin("FileSaver");

function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Could not read the file for saving."));
        return;
      }
      resolve(reader.result.split(",")[1]);
    };
    reader.onerror = () => reject(reader.error || new Error("Could not read the file for saving."));
    reader.readAsDataURL(blob);
  });
}

export async function saveBlob(blob, name) {
  if (Capacitor.isNativePlatform()) {
    const result = await FileSaver.save({
      name,
      type: blob.type.split(";")[0] || "application/octet-stream",
      data: await toBase64(blob),
    });
    return result.saved;
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
