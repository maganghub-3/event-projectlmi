/**
 * Data Terpusat Cerita & Kilas Event Kerjasama LMI Event.
 * Contoh bawaan dikosongkan; konten aktif dikelola melalui menu Cerita Event (news-store.js).
 */

export const COLLABORATION_STORIES = [];

export function getStoryBySlug(slug) {
  return (
    COLLABORATION_STORIES.find(
      (story) => story.slug === slug || story.id === slug
    ) || null
  );
}
