import { handleMovieSeo } from '../../shared/seoMeta.js';

export async function onRequestGet(context) {
  return handleMovieSeo(context, 'detail');
}
