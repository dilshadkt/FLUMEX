/**
 * Videos for the recorded demo courses, by slug. They are open sample films (Blender
 * Foundation, via Google's public test bucket) standing in for real lessons.
 */
const SAMPLE_BUCKET = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample';

export const DEMO_VIDEOS: Record<string, string> = {
  'react-19-in-practice': `${SAMPLE_BUCKET}/BigBuckBunny.mp4`,
  'data-visualization-with-d3': `${SAMPLE_BUCKET}/ElephantsDream.mp4`,
  'intro-to-machine-learning': `${SAMPLE_BUCKET}/ForBiggerBlazes.mp4`,
  'advanced-typescript-patterns': `${SAMPLE_BUCKET}/Sintel.mp4`,
};
