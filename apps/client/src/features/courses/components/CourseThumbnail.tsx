import type { CourseDto } from '@app/shared';
import { useState } from 'react';
import { CourseArt } from '@/features/landing/components/CourseArt';
import { cn } from '@/lib/cn';

interface CourseThumbnailProps {
  course: Pick<CourseDto, 'thumbnailUrl' | 'title' | 'slug'>;
  className?: string;
}

/** The course image, or a neutral placeholder when there is none or it fails to load. */
export function CourseThumbnail({ course, className }: CourseThumbnailProps) {
  const [failed, setFailed] = useState(false);
  const showImage = course.thumbnailUrl && !failed;

  return (
    <div className={cn('relative overflow-hidden bg-brand-50', className)}>
      {showImage ? (
        <img
          src={course.thumbnailUrl ?? undefined}
          alt=""
          loading="lazy"
          onError={() => {
            setFailed(true);
          }}
          className="size-full object-cover"
        />
      ) : (
        <div className="grid size-full place-items-center bg-linear-to-br from-sky-wash to-sky-soft p-4">
          <CourseArt course={course} className="h-full max-h-56 w-auto max-w-[70%]" />
        </div>
      )}
    </div>
  );
}
