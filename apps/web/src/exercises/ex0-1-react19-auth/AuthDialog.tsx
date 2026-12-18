import { useId, useState, type FormEvent } from 'react';
import {
  loginSchema,
  registerSchema,
  type LoginInput,
  type RegisterInput,
} from './credentialsSchema';

type FieldName = 'username' | 'email' | 'password';
type FieldErrors = Partial<Record<FieldName, string>>;

const MESSAGES: Record<FieldName, string> = {
  username: 'Tên người dùng từ 3 đến 20 ký tự',
  email: 'Email không hợp lệ',
  password: 'Mật khẩu tối thiểu 8 ký tự',
};

interface FieldProps {
  label: string;
  name: FieldName;
  type: 'text' | 'email' | 'password';
  autoComplete: string;
  error: string | undefined;
}

function Field({ label, name, type, autoComplete, error }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {error ? (
        <p id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface AuthDialogProps {
  mode: 'login' | 'register';
  onSubmit: (data: LoginInput | RegisterInput) => void;
}

export function AuthDialog({ mode, onSubmit }: AuthDialogProps) {
  const titleId = useId();
  const [errors, setErrors] = useState<FieldErrors>({});
  const isRegister = mode === 'register';
  const title = isRegister ? 'Đăng ký' : 'Đăng nhập';

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const raw = {
      email: form.get('email'),
      password: form.get('password'),
      ...(isRegister ? { username: form.get('username') } : {}),
    };
    const result = isRegister ? registerSchema.safeParse(raw) : loginSchema.safeParse(raw);

    if (!result.success) {
      const next: FieldErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0];
        if ((key === 'username' || key === 'email' || key === 'password') && !next[key]) {
          next[key] = MESSAGES[key];
        }
      }
      setErrors(next);
      return;
    }

    setErrors({});
    onSubmit(result.data);
  }

  return (
    <dialog open aria-labelledby={titleId}>
      <h2 id={titleId}>{title}</h2>
      <form onSubmit={handleSubmit} noValidate>
        {isRegister ? (
          <Field
            label="Tên người dùng"
            name="username"
            type="text"
            autoComplete="username"
            error={errors.username}
          />
        ) : null}
        <Field label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
        <Field
          label="Mật khẩu"
          name="password"
          type="password"
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          error={errors.password}
        />
        <button type="submit">{title}</button>
      </form>
    </dialog>
  );
}