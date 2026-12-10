import { ERROR_CODE, VIDEO_LINK_MESSAGE } from '@app/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '@/lib/apiError';
import { renderWithProviders, TEST_ADMIN } from '@/test/render';
import { CourseForm } from './CourseForm';

function renderForm(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  renderWithProviders(<CourseForm submitLabel="Create course" onSubmit={onSubmit} />, {
    user: TEST_ADMIN,
  });
  return { onSubmit, user: userEvent.setup() };
}

async function fillBasics(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/^Title/), 'Advanced TypeScript');
  await user.type(
    screen.getByLabelText(/^Description/),
    'A hands-on course about the type system and how to use it well.',
  );
  await user.type(screen.getByLabelText(/^Instructor/), 'Grace Hopper');
  await user.type(screen.getByLabelText(/^Price/), '499.5');
}

/** A complete live workshop: the type, then its schedule, place and seats. */
async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByLabelText(/^Live workshop/));
  await fillBasics(user);
  fireEvent.change(screen.getByLabelText(/^Starts/), { target: { value: '2031-07-01T10:00' } });
  await user.type(screen.getByLabelText(/^Location or mode/), 'Online (Zoom)');
  await user.type(screen.getByLabelText(/^Capacity/), '25');
}

describe('CourseForm', () => {
  it('starts as a recorded course and asks for its video, not a schedule', async () => {
    const { onSubmit, user } = renderForm();
    expect(screen.getByLabelText(/^Recorded course/)).toBeChecked();
    expect(screen.queryByLabelText(/^Starts/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Capacity/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Create course' }));

    expect(await screen.findByText(/Title must be at least/)).toBeInTheDocument();
    expect(screen.getByText(/Description must be at least/)).toBeInTheDocument();
    expect(screen.getByText('Enter a price')).toBeInTheDocument();
    expect(screen.getByText('Add the video link')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Video link/)).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('accepts only YouTube, Vimeo or direct video file links', async () => {
    const { onSubmit, user } = renderForm();
    await fillBasics(user);
    await user.type(screen.getByLabelText(/^Video link/), 'https://example.com/lesson');

    await user.click(screen.getByRole('button', { name: 'Create course' }));

    expect(await screen.findByText(VIDEO_LINK_MESSAGE)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('previews the video and submits a recorded course without schedule or seats', async () => {
    const { onSubmit, user } = renderForm();
    await fillBasics(user);
    await user.type(
      screen.getByLabelText(/^Video link/),
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    );

    expect(screen.getByTitle('Video preview')).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    await user.click(screen.getByRole('button', { name: 'Create course' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Advanced TypeScript',
      description: 'A hands-on course about the type system and how to use it well.',
      type: 'course',
      price: 49_950,
      videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      startDate: null,
      endDate: null,
      capacity: null,
      location: null,
      instructor: 'Grace Hopper',
      thumbnailUrl: null,
    });
  });

  it('asks a live workshop for its schedule, place and seats', async () => {
    const { onSubmit, user } = renderForm();
    await user.click(screen.getByLabelText(/^Live workshop/));
    expect(screen.queryByLabelText(/^Video link/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Create course' }));

    expect(await screen.findByText('Choose a start date and time')).toBeInTheDocument();
    expect(screen.getByText('Enter a price')).toBeInTheDocument();
    expect(screen.getByText('Enter a capacity')).toBeInTheDocument();
    expect(screen.getByText('Enter a location or mode')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Title/)).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a price with more than two decimals, a negative price and a zero capacity', async () => {
    const { onSubmit, user } = renderForm();
    await fillValidForm(user);
    await user.clear(screen.getByLabelText(/^Price/));
    await user.type(screen.getByLabelText(/^Price/), '10.999');
    await user.clear(screen.getByLabelText(/^Capacity/));
    await user.type(screen.getByLabelText(/^Capacity/), '0');

    await user.click(screen.getByRole('button', { name: 'Create course' }));

    expect(await screen.findByText('Use at most two decimal places')).toBeInTheDocument();
    expect(screen.getByText(/Capacity must be at least 1/)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/^Price/));
    await user.type(screen.getByLabelText(/^Price/), '-5');
    await user.click(screen.getByRole('button', { name: 'Create course' }));
    expect(await screen.findByText('Price cannot be negative')).toBeInTheDocument();
  });

  it('requires the end to be after the start', async () => {
    const { onSubmit, user } = renderForm();
    await fillValidForm(user);
    fireEvent.change(screen.getByLabelText(/^Ends/), { target: { value: '2031-07-01T09:00' } });

    await user.click(screen.getByRole('button', { name: 'Create course' }));

    expect(await screen.findByText('End date must be after the start date')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a thumbnail that is not an http(s) URL', async () => {
    const { onSubmit, user } = renderForm();
    await fillValidForm(user);
    await user.type(screen.getByLabelText(/^Thumbnail URL/), 'javascript:alert(1)');

    await user.click(screen.getByRole('button', { name: 'Create course' }));

    expect(await screen.findByText('Enter a valid http(s) URL')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits a workshop: price in paise, UTC dates, optional fields as null', async () => {
    const { onSubmit, user } = renderForm();
    await fillValidForm(user);

    await user.click(screen.getByRole('button', { name: 'Create course' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Advanced TypeScript',
      description: 'A hands-on course about the type system and how to use it well.',
      type: 'workshop',
      price: 49_950,
      videoUrl: null,
      startDate: new Date('2031-07-01T10:00').toISOString(),
      endDate: null,
      capacity: 25,
      location: 'Online (Zoom)',
      instructor: 'Grace Hopper',
      thumbnailUrl: null,
    });
  });

  it('puts a server validation error on its field', async () => {
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiClientError({
        code: ERROR_CODE.VALIDATION_ERROR,
        message: 'Some fields are invalid',
        status: 400,
        details: [{ path: 'instructor', message: 'Instructor is not allowed' }],
      }),
    );
    const { user } = renderForm(onSubmit);
    await fillValidForm(user);

    await user.click(screen.getByRole('button', { name: 'Create course' }));

    expect(await screen.findByText('Instructor is not allowed')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Instructor/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('explains a capacity below the booked seats on the capacity field', async () => {
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiClientError({
        code: ERROR_CODE.CONFLICT,
        message: 'Capacity cannot be lower than the seats already booked (3)',
        status: 409,
        meta: { bookedSeats: 3 },
      }),
    );
    const { user } = renderForm(onSubmit);
    await fillValidForm(user);

    await user.click(screen.getByRole('button', { name: 'Create course' }));

    expect(await screen.findByText(/already booked \(3\)/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Capacity/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows other server errors in an alert at the top', async () => {
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiClientError({
        code: ERROR_CODE.INTERNAL_ERROR,
        message: 'Server exploded',
        status: 500,
      }),
    );
    const { user } = renderForm(onSubmit);
    await fillValidForm(user);

    await user.click(screen.getByRole('button', { name: 'Create course' }));

    expect(await screen.findByText('Could not save the course')).toBeInTheDocument();
    expect(screen.getByText('Server exploded')).toBeInTheDocument();
  });
});
