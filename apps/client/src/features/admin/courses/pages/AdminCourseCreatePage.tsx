import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { PageHeader } from '@/components/feedback/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { CourseForm } from '../components/CourseForm';
import { useCreateCourse } from '../hooks';

export function AdminCourseCreatePage() {
  const createCourse = useCreateCourse();
  const navigate = useNavigate();
  const toast = useToast();

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="New course"
        description="New courses are saved as drafts. Publish them from the course list."
        eyebrow={<BackToCourses />}
      />
      <CourseForm
        submitLabel="Create course"
        onSubmit={async (payload) => {
          const course = await createCourse.mutateAsync(payload);
          toast.success('Course created', `"${course.title}" is saved as a draft.`);
          await navigate('/admin/courses');
        }}
      />
    </div>
  );
}

export function BackToCourses() {
  return (
    <Link
      to="/admin/courses"
      className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Courses
    </Link>
  );
}
