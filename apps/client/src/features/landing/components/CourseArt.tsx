import type { CourseDto } from '@app/shared';
import { cn } from '@/lib/cn';
import { imageForCourse } from '../courseArt';
import { Art } from './Art';
import { Photo } from './Photo';

/** A topic illustration for a course with no photo of its own: supplied artwork, else built-in art. */
export function CourseArt({
  course,
  className,
}: {
  course: Pick<CourseDto, 'title' | 'slug'>;
  className?: string;
}) {
  const image = imageForCourse(course);
  return (
    <Photo
      slot={image.slot}
      className={cn('object-contain', className)}
      fallback={<Art name={image.art} className={cn('drop-shadow-lg', className)} />}
    />
  );
}
