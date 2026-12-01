import { Icon } from './Icon';

/** "https://www.instagram.com/p/CODE/..." -> official embed URL, or null if it is not a post/reel link. */
export function instagramEmbedSrc(url: string) {
  const m = url.match(/^https:\/\/(?:www\.)?instagram\.com\/(p|reel)\/([A-Za-z0-9_-]+)/);
  return m ? `https://www.instagram.com/${m[1]}/${m[2]}/embed/captioned/` : null;
}

/**
 * Shows a public Instagram post with Instagram's own embed (an iframe served by instagram.com),
 * which credits the original creator. Instagram does not allow its images to be hot-linked in <img>.
 */
export function InstagramEmbed({ url, title }: { url: string; title: string }) {
  const src = instagramEmbedSrc(url);
  if (!src) return null;
  return (
    <figure className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <iframe
        src={src}
        title={title}
        loading="lazy"
        className="block h-[620px] w-full max-w-[540px] border-0 sm:mx-auto"
        allow="encrypted-media"
        referrerPolicy="strict-origin-when-cross-origin"
      />
      <figcaption className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
        <span>Photo/video from Instagram, shown with Instagram’s embed.</span>
        <a href={url} target="_blank" rel="noreferrer" className="btn-ghost btn-sm text-teal-700">
          Open on Instagram <Icon name="arrow-right" className="h-3.5 w-3.5" />
        </a>
      </figcaption>
    </figure>
  );
}
