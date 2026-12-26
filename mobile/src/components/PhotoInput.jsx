// Takes a photo and shrinks it before upload.
async function shrink(file) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = image.width * scale;
  canvas.height = image.height * scale;
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.75);
}

export default function PhotoInput({ value, onChange }) {
  return (
    <div>
      <label className="photo">
        {value ? "Change photo" : "Add photo (optional)"}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={async (e) => e.target.files[0] && onChange(await shrink(e.target.files[0]))}
        />
      </label>
      {value && (
        <>
          <img src={value} alt="Proof" />
          <button onClick={() => onChange("")}>Remove photo</button>
        </>
      )}
    </div>
  );
}
