import { Alert, Form, Input, Skeleton } from 'antd';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { useApi } from '../../hooks/useApi';
import userService from '../../services/users';
import { errorMessage, fmtDateTime } from '../../utils/format';

/**
 * Set your password (feedback #1): the one-time link from the Administrator's invite or reset.
 * Nobody else ever sees the password.
 */
export default function SetPasswordPage() {
  const token = useParams().token || '';
  const link = useApi(() => userService.describeLink(token), [token]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const finish = async (v: { password: string }) => {
    setSaving(true);
    setError(null);
    try {
      setDone((await userService.setPassword(token, v.password)).email);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-shell px-4">
      <Card className="w-full max-w-sm">
        <div className="mb-6 text-d-xs-sb text-neutral-900">
          Bima<span className="text-orange">Setu</span>
        </div>
        {link.loading && !link.data ? (
          <Skeleton active />
        ) : link.error ? (
          <Alert type="error" showIcon message={link.error.message} />
        ) : done ? (
          <>
            <Alert
              type="success"
              showIcon
              message="Your password is set"
              description={`Sign in as ${done}.`}
              className="mb-4"
            />
            <Link to="/login">
              <Button className="w-full">Go to sign in</Button>
            </Link>
          </>
        ) : (
          link.data && (
            <>
              <div className="mb-4 text-sm text-neutral-600">
                {link.data.purpose === 'INVITE'
                  ? 'Welcome'
                  : 'Reset your password'}
                , <b>{link.data.name}</b>. Choose a password for{' '}
                {link.data.email}. This link works once, until{' '}
                {fmtDateTime(link.data.expiresAt)}.
              </div>
              {error && (
                <Alert type="error" showIcon message={error} className="mb-4" />
              )}
              <Form layout="vertical" onFinish={finish}>
                <Form.Item
                  label="New password"
                  name="password"
                  extra="At least 10 characters, with letters and numbers."
                  rules={[
                    { required: true, message: 'Choose a password' },
                    { min: 10, message: 'At least 10 characters' },
                    {
                      pattern: /(?=.*[A-Za-z])(?=.*\d)/,
                      message: 'Use letters and numbers',
                    },
                  ]}
                >
                  <Input.Password autoComplete="new-password" />
                </Form.Item>
                <Form.Item
                  label="Confirm password"
                  name="confirm"
                  dependencies={['password']}
                  rules={[
                    { required: true, message: 'Type it again' },
                    ({ getFieldValue }) => ({
                      validator: (_, v) =>
                        !v || v === getFieldValue('password')
                          ? Promise.resolve()
                          : Promise.reject(
                              new Error('The passwords do not match'),
                            ),
                    }),
                  ]}
                >
                  <Input.Password autoComplete="new-password" />
                </Form.Item>
                <Button type="submit" className="w-full" loading={saving}>
                  Set password
                </Button>
              </Form>
            </>
          )
        )}
      </Card>
    </div>
  );
}
