/**
 * Public API of the family / house visualisation.
 *
 * The graph construction (`build*Graph`) and the layout (`layout*Graph`) are
 * completely independent of React - the React components only translate the
 * result into React Flow nodes / edges.
 */

export * from './types';
export * from './age';
export * from './relationship';
export * from './graph';
export * from './layout';

export { calculateAge as ageFromDob } from './age';
