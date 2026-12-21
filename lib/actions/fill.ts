// What "Extend to 16:9" asks for (prompts/09-headline-resize-download.md): the whole ad stays in the
// middle, and Cloudinary's AI draws both sides.

/** Saved with the job and used unchanged. It is all Cloudinary needs, so the same ad gives the same image. */
export const FILL_STEP = "b_gen_fill,c_pad,g_center,w_1920,h_1080";

/** Generations recorded per fill, once per ad. Nothing is charged until billing is built. */
export const FILL_COST = 1;
