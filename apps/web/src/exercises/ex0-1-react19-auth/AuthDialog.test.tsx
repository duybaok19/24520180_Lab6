import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AuthDialog } from './AuthDialog';

function setup(mode: 'login' | 'register' = 'login') {
  const onSubmit = vi.fn();
  const user = userEvent.setup();
  render(<AuthDialog mode={mode} onSubmit={onSubmit} />);
  return { onSubmit, user };
}

describe('AuthDialog structure', () => {
  it('renders an open native dialog named after its title', () => {
    setup('login');
    const dialog = screen.getByRole('dialog', { name: 'Đăng nhập' });
    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog).toHaveAttribute('open');
  });

  it('gives every login field an accessible label', () => {
    setup('login');
    expect(screen.getByLabelText('Email')).toBeInstanceOf(HTMLInputElement);
    expect(screen.getByLabelText('Mật khẩu')).toBeInstanceOf(HTMLInputElement);
  });

  it('uses unique ids so labels point to the right inputs', () => {
    setup('register');
    const ids = ['Email', 'Mật khẩu', 'Tên người dùng'].map((label) => screen.getByLabelText(label).id);
    expect(ids.every((id) => id.length > 0)).toBe(true);
    expect(new Set(ids).size).toBe(3);
  });

  it('hides the password characters', () => {
    setup('login');
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('type', 'password');
  });

  it('shows the username field only in register mode', () => {
    const login = setup('login');
    expect(screen.queryByLabelText('Tên người dùng')).toBeNull();
    expect(login.onSubmit).not.toHaveBeenCalled();
  });

  it('shows the username field in register mode', () => {
    setup('register');
    expect(screen.getByLabelText('Tên người dùng')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng ký' })).toBeInTheDocument();
  });
});

describe('AuthDialog submit', () => {
  it('submits valid login data once', async () => {
    const { onSubmit, user } = setup('login');
    await user.type(screen.getByLabelText('Email'), 'an@example.com');
    await user.type(screen.getByLabelText('Mật khẩu'), '12345678');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({ email: 'an@example.com', password: '12345678' });
  });

  it('submits when the user presses Enter in a field (form onSubmit)', async () => {
    const { onSubmit, user } = setup('login');
    await user.type(screen.getByLabelText('Email'), 'an@example.com');
    await user.type(screen.getByLabelText('Mật khẩu'), '12345678{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('submits trimmed register data', async () => {
    const { onSubmit, user } = setup('register');
    await user.type(screen.getByLabelText('Tên người dùng'), '  binh  ');
    await user.type(screen.getByLabelText('Email'), 'binh@example.com');
    await user.type(screen.getByLabelText('Mật khẩu'), '12345678');
    await user.click(screen.getByRole('button', { name: 'Đăng ký' }));
    expect(onSubmit).toHaveBeenCalledWith({
      username: 'binh',
      email: 'binh@example.com',
      password: '12345678',
    });
  });

  it('blocks invalid data and shows errors in alerts', async () => {
    const { onSubmit, user } = setup('login');
    await user.type(screen.getByLabelText('Email'), 'sai');
    await user.type(screen.getByLabelText('Mật khẩu'), '123');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
  });

  it('marks invalid fields with aria-invalid', async () => {
    const { user } = setup('login');
    await user.type(screen.getByLabelText('Email'), 'sai');
    await user.type(screen.getByLabelText('Mật khẩu'), '12345678');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Mật khẩu')).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('shows no alert before anything is submitted', () => {
    setup('login');
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
  });
});