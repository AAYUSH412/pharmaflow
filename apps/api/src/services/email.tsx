import { Resend } from 'resend';
import { render } from '@react-email/components';
import { PasswordResetEmail } from '../emails/PasswordResetEmail';
import logger from '../utils/logger';

function getResend(): Resend {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    throw new Error('RESEND_API_KEY environment variable is not set');
  }
  return new Resend(key);
}

interface SendPasswordResetParams {
  email: string;
  token: string;
}

export async function sendPasswordResetEmail({ email, token }: SendPasswordResetParams): Promise<{ success: boolean; error?: string }> {
  try {
    const resend = getResend();
    const resetUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/reset-password?token=${token}`;

    const html = await render(<PasswordResetEmail resetUrl={resetUrl} />);
    const text = await render(<PasswordResetEmail resetUrl={resetUrl} />, { plainText: true });

    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || 'PharmaFlow <onboarding@resend.dev>',
      to: [email],
      subject: 'Reset your PharmaFlow password',
      html,
      text,
    });

    if (error) {
      logger.error({ err: error }, 'Resend email failed');
      return { success: false, error: error.message };
    }

    logger.info({ messageId: data?.id }, 'Resend email sent');
    return { success: true };
  } catch (error) {
    logger.error({ err: error }, 'Resend email error');
    return { success: false, error: 'Failed to send email' };
  }
}