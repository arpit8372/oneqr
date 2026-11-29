'use client';

import { useState } from 'react';

async function optimizeProfileImage(file) {
  const image = await createImageBitmap(file);
  try {
    const side = Math.min(image.width, image.height);
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 384;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas image processing is unavailable.');

    context.drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      384,
      384,
    );

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.76));
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return file;

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'profile-photo';
    return new File([blob], `${baseName}.webp`, { type: 'image/webp', lastModified: Date.now() });
  } finally {
    image.close();
  }
}

export default function ProfileImageInput() {
  const [message, setMessage] = useState('');

  const handleChange = async (event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) {
      setMessage('');
      return;
    }

    try {
      const optimizedFile = await optimizeProfileImage(file);
      if (optimizedFile !== file) {
        const transfer = new DataTransfer();
        transfer.items.add(optimizedFile);
        input.files = transfer.files;
        setMessage('Photo optimized to a small square image for faster loading.');
      } else {
        setMessage('Original photo will be uploaded.');
      }
    } catch (error) {
      console.error('Profile photo optimization failed:', error);
      setMessage('Could not optimize this photo; the original will be uploaded.');
    }
  };

  return (
    <>
      <input
        type="file"
        name="profile_image"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleChange}
      />
      {message && <span className="field-help" role="status">{message}</span>}
    </>
  );
}
