import type { CourseDto } from '@app/shared';
import { GraduationCap } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/cn';

interface CourseThumbnailProps {
  course: Pick<CourseDto, 'thumbnailUrl' | 'title'>;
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
        <div className="grid size-full place-items-center bg-gradient-to-br from-brand-50 to-brand-100">
          <GraduationCap className="size-10 text-brand-300" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
