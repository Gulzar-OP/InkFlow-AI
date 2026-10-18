
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const allowed = [
      "image/png",
      "image/jpeg",
      "image/webp",
    ];

    if (!allowed.includes(file?.type)) {
      reject(new Error("Only PNG, JPG and WebP supported"));
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      reject(new Error("Maximum image size: 5 MB"));
      return;
    }

    const reader = new FileReader();

    reader.onerror = () => {
      reject(new Error("Failed to read image"));
    };

    reader.onload = () => {
      const src = reader.result;
      const image = new window.Image();

      image.onload = () => {
        const ratio = Math.min(
          1,
          450 / image.naturalWidth,
          450 / image.naturalHeight
        );

        resolve({
          id: crypto.randomUUID(),
          type: "image",
          src,
          x: 100,
          y: 120,
          width: image.naturalWidth * ratio,
          height: image.naturalHeight * ratio,
          rotation: 0,
          opacity: 1,
          flipX: false,
          flipY: false,
          locked: false,
        });
      };

      image.onerror = () => {
        reject(new Error("Invalid image"));
      };

      image.src = src;
    };

    reader.readAsDataURL(file);
  });
}
