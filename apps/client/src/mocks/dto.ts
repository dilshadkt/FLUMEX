import {
  isRecordedType,
  type AdminBookingDto,
  type AdminCourseDto,
  type CourseVideoDto,
  type AdminPaymentDto,
  type BookingDto,
  type CourseDto,
  type PaymentDto,
  type UserDto,
} from '@app/shared';
import { db, type MockBooking, type MockCourse, type MockPayment, type MockUser } from './db';

/* Map internal records to the API's DTOs: same shape the real server serialises. */

export function toUserDto(user: MockUser): UserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

/** The public shape: the video link stays private (buyers fetch it from /video). */
export function toCourseDto(course: MockCourse): CourseDto {
  const { createdBy: _createdBy, videoUrl: _videoUrl, ...dto } = course;
  return dto;
}

export function toAdminCourseDto(course: MockCourse): AdminCourseDto {
  return { ...toCourseDto(course), videoUrl: isRecordedType(course.type) ? course.videoUrl : null };
}

export function toCourseVideoDto(course: MockCourse): CourseVideoDto {
  return {
    id: course.id,
    title: course.title,
    slug: course.slug,
    description: course.description,
    instructor: course.instructor,
    thumbnailUrl: course.thumbnailUrl,
    videoUrl: course.videoUrl,
  };
}

function courseOf(courseId: string): MockCourse {
  const course = db.courses.find((candidate) => candidate.id === courseId);
  if (!course) throw new Error(`Mock db is inconsistent: course ${courseId} is missing`);
  return course;
}

function userOf(userId: string): MockUser {
  const user = db.users.find((candidate) => candidate.id === userId);
  if (!user) throw new Error(`Mock db is inconsistent: user ${userId} is missing`);
  return user;
}

export function toBookingDto(booking: MockBooking): BookingDto {
  const course = courseOf(booking.courseId);
  const { userId: _userId, courseId: _courseId, ...rest } = booking;
  return {
    ...rest,
    course: {
      id: course.id,
      title: course.title,
      slug: course.slug,
      type: course.type,
      startDate: course.startDate,
      endDate: course.endDate,
      location: course.location,
      instructor: course.instructor,
      thumbnailUrl: course.thumbnailUrl,
    },
  };
}

export function toAdminBookingDto(booking: MockBooking): AdminBookingDto {
  const user = userOf(booking.userId);
  return { ...toBookingDto(booking), user: { id: user.id, name: user.name, email: user.email } };
}

export function toPaymentDto(payment: MockPayment): PaymentDto {
  const booking = db.bookings.find((candidate) => candidate.id === payment.bookingId);
  const course = courseOf(booking?.courseId ?? '');
  const { userId: _userId, ...rest } = payment;
  return { ...rest, course: { id: course.id, title: course.title, slug: course.slug } };
}

export function toAdminPaymentDto(payment: MockPayment): AdminPaymentDto {
  const user = userOf(payment.userId);
  return { ...toPaymentDto(payment), user: { id: user.id, name: user.name, email: user.email } };
}
