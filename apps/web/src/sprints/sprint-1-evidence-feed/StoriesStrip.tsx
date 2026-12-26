import type { StoryProps } from './types';

interface StoriesStripProps {
  stories: StoryProps[];
  onSelect: (story: StoryProps) => void;
}

export function StoriesStrip({ stories, onSelect }: StoriesStripProps) {
  return (
    <section aria-label="Dòng sự việc">
      <ul>
        {stories.map((story) => (
          <li key={story.id}>
            <button
              type="button"
              aria-label={`Xem diễn biến: ${story.title}`}
              onClick={() => {
                onSelect(story);
              }}
            >
              <img src={story.imageUrl} alt="" loading="lazy" />
              <span>{story.title}</span>
              {story.verified ? <span>Đã xác minh</span> : null}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
