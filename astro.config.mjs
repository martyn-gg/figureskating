import { defineConfig } from 'astro/config';

/* Registered 30/08/2026. The guide lived under a project path on github.io until
   then, which is why `base` existed at all; on its own domain it is the root and
   the base-path trap goes away with it. Tools read `base` from here rather than
   carrying their own copy — see tools/_rig.mjs. */
export default defineConfig({
  site: 'https://figureskating.guide',
  base: '/',
  build: { format: 'directory' },
  /* Pages that became part of another (21/12/2026: the laid-back Ina Bauer is the Ina
     Bauer's own version). The host serves files only, so Astro writes a page that sends
     the visitor on. */
  redirects: Object.fromEntries(['', '/us', '/uk', '/au', '/nz'].map(cc =>
    [`${cc}/elements/layback-ina-bauer`, `${cc}/elements/ina-bauer`])),
});
