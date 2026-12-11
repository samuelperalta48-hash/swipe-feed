// Build-time check that the Wikimedia Commons service returns playable items.
import { fetchImages, fetchVideos } from '../src/api/commons.js';

const v = await fetchVideos({ query: 'ocean' });
const i = await fetchImages({ query: 'mountains' });
const tall = (list) => list.filter((x) => x.height > x.width).length;
console.log(`videos: ${v.items.length} (${tall(v.items)} vertical), next offset ${v.nextOffset}`);
console.log(`images: ${i.items.length} (${tall(i.items)} portrait), next offset ${i.nextOffset}`);
for (const x of [...v.items.slice(0, 3), ...i.items.slice(0, 3)]) {
  console.log(`- ${x.type} ${x.width}x${x.height} ${x.duration ? x.duration + 's ' : ''}| ${x.authorName} | ${x.license} | ${x.uri.slice(0, 110)}`);
}
if (!v.items.length || !i.items.length) {
  console.error('Commons returned no items');
  process.exit(1);
}
