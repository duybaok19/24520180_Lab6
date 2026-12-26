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
              // Tên trợ năng phải chứa mọi chữ đang hiển thị (WCAG 2.5.3), kể cả nhãn "Đã xác minh".
              aria-label={`Xem diễn biến: ${story.title}${story.verified ? ' Đã xác minh' : ''}`}
              // Vùng chạm tối thiểu 24px theo WCAG 2.5.8; dùng 32px cho thoải mái.
              style={{ minHeight: '32px' }}
              onClick={() => {
                onSelect(story);
              }}
            >
              <img src={story.imageUrl} alt="" loading="lazy" />
              <span>{story.title}</span>
              {story.verified ? (
                <>
                  {' '}
                  <span>Đã xác minh</span>
                </>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
