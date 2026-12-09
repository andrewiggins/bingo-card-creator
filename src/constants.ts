/**
 * The most boards the app will generate at once. Rendering is synchronous, so
 * a huge count (for example a typo like 1e20) would freeze the page.
 */
export const MAX_BOARD_COUNT = 1000;
