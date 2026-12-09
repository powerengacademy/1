// Registers the built 3A2 paper so the model and content tests can read it synchronously.
import raw from '../data/3A2/index.json';
import { registerPaper, type IndexFile } from '../paper-content';

export const paper3A2 = registerPaper(raw as unknown as IndexFile);
