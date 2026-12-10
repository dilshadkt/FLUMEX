import { PageHeader } from '@/components/feedback/PageHeader';
import { useAuth } from '@/features/auth/hooks';
import { MostEnrolledCourses } from '@/features/courses/components/MostEnrolledCourses';
import { PopularCourses } from '@/features/courses/components/PopularCourses';
import { EnrolledOverview } from '../components/EnrolledOverview';

/** The profile home: the user's own courses, then what to take next. */
export function DashboardPage() {
  const { user } = useAuth();
  const firstName = user?.name.trim().split(/\s+/)[0];

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`Welcome back${firstName ? `, ${firstName}` : ''}. Here is where your learning stands.`}
      />
      <div className="space-y-10">
        <EnrolledOverview />
        <PopularCourses link={{ to: '/courses', label: 'Browse all courses' }} />
        <MostEnrolledCourses />
      </div>
    </>
  );
}
