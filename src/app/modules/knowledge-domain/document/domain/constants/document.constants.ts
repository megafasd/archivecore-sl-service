export const DOCUMENT_MODALITIES = ['text', 'audio', 'video'];

export const DOCUMENT_SCOPES = ['library', 'conversation'];

export const DOCUMENT_STATUSES = [
  'queued',
  'extracting',
  'transcribing',
  'captioning',
  'analyzing',
  'embedding',
  'ready',
  'failed',
];

/** A note is a few facts (artist, speaker, a correction), not a document. */
export const MAX_NOTE_LENGTH = 500;
