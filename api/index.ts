// The build script bundles the complete Express API into this explicit ESM module.
// Vercel includes dist/api.mjs in the function bundle via vercel.json.
export { default } from '../dist/api.mjs';
