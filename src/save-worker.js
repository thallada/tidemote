// Writes one saved world's file off the page's thread (worlds.js encodeStateAway, which starts it for each save and ends
// it after). Bundled as a string by build.mjs and loaded via a Blob URL.
import { encodeState } from './worlds.js';

self.onmessage = async ({ data }) => {
  try {
    const bytes = await encodeState(data);
    self.postMessage({ bytes }, [bytes.buffer]);
  } catch (error) { self.postMessage({ error }); }
};
self.onmessageerror = () => self.postMessage({ error: new Error('The world could not be passed to the save worker.') });
self.postMessage('ready');
