export interface Base64Parts {
  mimeType: string;
  data: string;
}

export const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });

export const parseBase64 = (base64String: string): Base64Parts | null => {
  const match = base64String.match(/^data:(image\/[a-z]+);base64,(.*)$/);
  if (match && match.length === 3) {
    return {
      mimeType: match[1],
      data: match[2],
    };
  }
  return null;
};

export const resizeAndCropImage = (
  base64Str: string,
  targetWidth: number,
  targetHeight: number
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        return reject(new Error('Could not get canvas context'));
      }

      const sourceWidth = img.width;
      const sourceHeight = img.height;
      const targetAspectRatio = targetWidth / targetHeight;
      const sourceAspectRatio = sourceWidth / sourceHeight;

      let sx, sy, sWidth, sHeight;

      if (sourceAspectRatio > targetAspectRatio) {
        // Source is wider than target, crop width
        sHeight = sourceHeight;
        sWidth = sHeight * targetAspectRatio;
        sx = (sourceWidth - sWidth) / 2;
        sy = 0;
      } else {
        // Source is taller than target, crop height
        sWidth = sourceWidth;
        sHeight = sWidth / targetAspectRatio;
        sx = 0;
        sy = (sourceHeight - sHeight) / 2;
      }
      
      ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, targetWidth, targetHeight);
      resolve(canvas.toDataURL('image/jpeg'));
    };
    img.onerror = (error) => reject(error);
  });
};
