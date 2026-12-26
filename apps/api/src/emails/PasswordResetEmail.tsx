import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Heading,
  Text,
  Button,
  Tailwind,
  Hr,
  pixelBasedPreset,
} from '@react-email/components';

interface PasswordResetEmailProps {
  resetUrl: string;
}

export function PasswordResetEmail({ resetUrl }: PasswordResetEmailProps) {
  return (
    <Html lang="en">
      <Tailwind
        config={{
          presets: [pixelBasedPreset],
          theme: {
            extend: {
              colors: {
                brand: '#2563eb',
              },
            },
          },
        }}
      >
        <Head />
        <Body className="bg-gray-50 font-sans">
          <Preview>Reset your PharmaFlow password</Preview>
          <Container className="max-w-[560px] mx-auto p-8">
            <Heading className="text-2xl text-gray-900 text-center mb-6">
              PharmaFlow
            </Heading>
            <Section className="bg-white rounded-lg p-8 border border-solid border-gray-200">
              <Heading className="text-xl text-gray-800 mb-4">
                Password Reset Request
              </Heading>
              <Text className="text-base text-gray-600 leading-6 mb-4">
                You requested a password reset for your PharmaFlow account.
                Click the button below to reset your password. This link expires in 1 hour.
              </Text>
              <Section className="text-center mb-6">
                <Button
                  href={resetUrl}
                  className="bg-brand text-white px-6 py-3 rounded-lg text-base no-underline box-border inline-block"
                >
                  Reset Password
                </Button>
              </Section>
              <Text className="text-sm text-gray-500 mb-4">
                If the button doesn't work, copy and paste this URL into your browser:
              </Text>
              <Text className="text-sm text-blue-600 break-all mb-6">
                {resetUrl}
              </Text>
              <Hr className="border-gray-200 border-solid my-6" />
              <Text className="text-sm text-gray-400">
                If you didn't request this password reset, you can safely ignore this email.
                Your password will remain unchanged.
              </Text>
            </Section>
            <Text className="text-xs text-gray-400 text-center mt-6">
              PharmaFlow
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

PasswordResetEmail.PreviewProps = {
  resetUrl: 'http://localhost:3000/reset-password?token=abc123...',
} satisfies PasswordResetEmailProps;

export default PasswordResetEmail;