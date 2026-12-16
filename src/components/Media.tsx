import type { MediaItem } from '../data/types';
import { asset } from '../lib/hooks';

/** One image or video with an optional caption. Videos are muted and loop. */
export default function Media({ item, eager = false, className = '' }: { item: MediaItem; eager?: boolean; className?: string }) {
  return (
    <figure className={`media ${className}`}>
      <div className="media__frame">
        {item.type === 'video' ? (
          <video
            src={asset(item.src)}
            poster={item.poster ? asset(item.poster) : undefined}
            controls
            muted
            playsInline
            preload="metadata"
            aria-label={item.alt}
          />
        ) : (
          <img src={asset(item.src)} alt={item.alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />
        )}
      </div>
      {item.caption && <figcaption className="media__caption label">{item.caption}</figcaption>}
    </figure>
  );
}
