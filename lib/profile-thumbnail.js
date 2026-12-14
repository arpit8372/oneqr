import sharp from 'sharp';

export async function profileThumbnail(bytes) {
  const image = await sharp(bytes, { limitInputPixels: 40000000 })
    .rotate().resize(160, 160, { fit: 'cover', withoutEnlargement: true })
    .webp({ quality: 79 }).toBuffer();
  return 'data:image/webp;base64,' + image.toString('base64');
}
