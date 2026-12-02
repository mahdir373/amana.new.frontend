import React, { useState } from 'react';
import { Form, Button, Card, Alert, InputGroup } from 'react-bootstrap';
import { Formik } from 'formik';
import * as Yup from 'yup';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';

const Login = () => {
  const { login } = useAuth();
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const validationSchema = Yup.object({
    email: Yup.string().required('יש להזין אימייל'),
    password: Yup.string().required('יש להזין סיסמה'),
  });

  const handleSubmit = async (values, { setSubmitting }) => {
    setError('');
    try {
      const result = await login({ ...values, email: values.email.trim() });
      if (!result.success) {
        setError(
          result.message === 'Login failed. Please try again.'
            ? 'ההתחברות נכשלה. בדוק את הפרטים ונסה שוב.'
            : result.message
        );
      }
    } catch (err) {
      setError('אירעה שגיאה, נסה שוב.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <Card className="auth-card shadow-sm">
        <Card.Body className="p-4 p-md-5">
          <div className="text-center mb-4">
            <img src="/amana.png" alt="אמאנה מערכות" width="130" height="130" style={{ objectFit: 'contain' }} />
            <h1 className="h3 fw-bold mt-3 mb-1">מערכת ניהול דוחות יומיים</h1>
            <p className="text-muted mb-0">התחבר לחשבון שלך</p>
          </div>

          {error && (
            <Alert variant="danger" role="alert">
              {error}
            </Alert>
          )}

          <Formik initialValues={{ email: '', password: '' }} validationSchema={validationSchema} onSubmit={handleSubmit}>
            {({ values, errors, touched, handleChange, handleBlur, handleSubmit, isSubmitting }) => (
              <Form noValidate onSubmit={handleSubmit}>
                <Form.Group className="mb-3" controlId="login-email">
                  <Form.Label>אימייל</Form.Label>
                  <Form.Control
                    type="email"
                    name="email"
                    dir="ltr"
                    autoComplete="username"
                    inputMode="email"
                    autoFocus
                    value={values.email}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    isInvalid={Boolean(touched.email && errors.email)}
                  />
                  <Form.Control.Feedback type="invalid">{errors.email}</Form.Control.Feedback>
                </Form.Group>

                <Form.Group className="mb-4" controlId="login-password">
                  <Form.Label>סיסמה</Form.Label>
                  <InputGroup hasValidation>
                    <Form.Control
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      dir="ltr"
                      autoComplete="current-password"
                      value={values.password}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      isInvalid={Boolean(touched.password && errors.password)}
                    />
                    <Button
                      variant="outline-secondary"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'הסתרת הסיסמה' : 'הצגת הסיסמה'}
                      aria-pressed={showPassword}
                    >
                      {showPassword ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
                    </Button>
                    <Form.Control.Feedback type="invalid">{errors.password}</Form.Control.Feedback>
                  </InputGroup>
                </Form.Group>

                <Button variant="primary" type="submit" disabled={isSubmitting} className="w-100 py-2">
                  {isSubmitting ? 'מתחבר...' : 'התחבר'}
                </Button>
              </Form>
            )}
          </Formik>
        </Card.Body>
      </Card>
    </main>
  );
};

export default Login;
