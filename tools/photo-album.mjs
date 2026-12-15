/* Render only the editions explicitly listed for the site. Originals, drafts
   and their EXIF data never get copied into docs/. */
import path from 'node:path';
import { readFile, mkdir, writeFile, lstat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const text = s => String(s).replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[c]));
const read = async file => JSON.parse(await readFile(file, 'utf8'));

async function readImage(input) {
  const meta = await lstat(input);
  if (!meta.isFile() || meta.size > 32 * 1024 * 1024) throw new Error('Invalid image: ' + input);
  return readFile(input);
}

// An existing web edition can be rebuilt from the published pixels alone.
// Allow only a single VP8 chunk, with no EXIF, XMP or other side data.
async function preparedWebp(data, limit) {
  if (data.length < 20 || data.toString('ascii', 0, 4) !== 'RIFF' ||
      data.toString('ascii', 8, 16) !== 'WEBPVP8 ' || data.readUInt32LE(4) + 8 !== data.length ||
      data.readUInt32LE(16) + 20 !== data.length) {
    throw new Error('Expected a metadata-free single-image WebP');
  }
  const info = await sharp(data, {limitInputPixels:limit*limit}).metadata();
  if (info.format !== 'webp' || Math.max(info.width, info.height) > limit) {
    throw new Error('Invalid web image dimensions');
  }
  return {data, info};
}

export async function buildCollection(root, dist) {
  const folder = path.join(root, 'gallery');
  const editions = await read(path.join(folder, 'collection.json'));
  const seen = new Set();
  const figures = [];
  if (!Array.isArray(editions)) throw new Error('Invalid collection.json: expected an array of edition names.');
  for (const name of editions) {
    if (typeof name !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/i.test(name)) throw new Error('Invalid edition name');
    const dir = path.join(folder,name);
    const manifest = path.join(dir,'album.json');
    if (!(await lstat(dir)).isDirectory() || !(await lstat(manifest)).isFile()) throw new Error('Missing edition: ' + name);
    const photos = await read(manifest);
    if (!Array.isArray(photos) || photos.length === 0) throw new Error('Invalid album: ' + name);
    for (const photo of photos) {
      const {file,caption = '',alt = ''} = photo;
      if (typeof file !== 'string' || !/^[a-z0-9][a-z0-9_-]*\.(?:jpe?g|webp|png)$/i.test(file)) {
        throw new Error('Only local JPG, PNG or WebP filenames are accepted in ' + name);
      }
      if (typeof caption !== 'string' || typeof alt !== 'string' || !(alt.trim() || caption.trim())) {
        throw new Error('Add a descriptive alt or caption: ' + name + '/' + file);
      }
      const source = await readImage(path.join(dir,file));
      const prepared = photo.prepared === true;
      if (prepared && !/^[a-f0-9]{20}\.webp$/.test(file)) throw new Error('Invalid web edition filename');
      const photoId = prepared ? file.slice(0,20) : createHash('sha256').update(source).digest('hex').slice(0,20);
      if (seen.has(photoId)) throw new Error('Duplicate image: ' + name + '/' + file);
      seen.add(photoId);
      const image = sharp(source, {limitInputPixels:64000000});
      if (!['jpeg','png','webp'].includes((await image.metadata()).format)) throw new Error('Invalid format: ' + file);
      const base = 'assets/photos/' + photoId;
      const asset = (size, quality) => image.clone().rotate().resize(size,size,{
        fit:'inside',withoutEnlargement:true
      }).webp({quality}).toBuffer({resolveWithObject:true});
      const big = prepared ? await preparedWebp(source,2400) : await asset(2400,92);
      const {width,height} = big.info;
      let small = null;
      if (Math.max(width,height) > 900) {
        small = prepared ? await preparedWebp(await readImage(path.join(dir,photoId+'-sm.webp')),900) : await asset(900,85);
        if (prepared && Math.abs(small.info.width*height - small.info.height*width) > Math.max(width,height)) {
          throw new Error('Web image and preview have different aspect ratios');
        }
      }
      await mkdir(path.join(dist, 'assets/photos'), {recursive:true});
      const full = base + '.webp', thumb = small ? base + '-sm.webp' : full;
      await writeFile(path.join(dist,full),big.data);
      if (small) await writeFile(path.join(dist,thumb),small.data);
      const loading = figures.length ? 'loading="lazy"' : 'fetchpriority="high"';
      const sizes = !figures.length ? '90vw' : '(max-width:700px) 90vw, 60vw';
      const variants = small ? ' srcset="' + thumb + ' ' + small.info.width + 'w, ' + full + ' ' + width + 'w" sizes="' + sizes + '"' : '';
      figures.push(
        '<figure style="--ratio:' + (width/height).toFixed(5) + '">' +
        '<a href="' + full + '"><img ' + loading + ' decoding="async" src="' + thumb + '"' + variants +
        ' width="' + width + '" height="' + height + '" alt="' + text(alt.trim() || caption.trim()) + '"></a></figure>'
      );
    }
  }
  if (!figures.length) return '';
  // Give the leading image a whole spread. Following prints share a
  // baseline by contributing their own aspect ratio to the row.
  const spreads = [figures[0]];
  for (let i=1;i<figures.length;i+=2) {
    spreads.push('<div class="spread">' + figures.slice(i,i+2).join('\n') + '</div>');
  }
  return spreads.join('\n');
}
